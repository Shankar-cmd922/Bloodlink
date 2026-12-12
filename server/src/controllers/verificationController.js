const crypto = require('crypto');
const User = require('../models/User');
const Donor = require('../models/Donor');
const { sendEmail } = require('../services/channels/emailChannel');
const {
  sendSms,
  sendVerifyOtp,
  checkVerifyOtp,
  normalizePhone,
  isVerifyConfigured,
} = require('../services/channels/smsChannel');

const OTP_TTL_MS = 10 * 60 * 1000; // code valid for 10 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 1 minute between codes
const MAX_ATTEMPTS = 5;

const hashCode = (userId, channel, code) =>
  crypto
    .createHmac('sha256', process.env.JWT_SECRET)
    .update(`${userId}:${channel}:${code}`)
    .digest('hex');

const safeEqual = (a, b) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

const FLAG = { email: 'emailVerified', phone: 'phoneVerified' };

const formatProviderFailure = (channel, result) => {
  if (result.status === 'skipped' && /not configured/i.test(result.detail || '')) {
    return {
      statusCode: 503,
      message:
        channel === 'email'
          ? 'Email service is not configured on the server. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in server/.env.'
          : 'SMS service is not configured on the server. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER (or TWILIO_VERIFY_SERVICE_SID) in server/.env.',
    };
  }

  if (channel === 'phone' && result.code === 21608) {
    return {
      statusCode: 502,
      message:
        'Twilio trial accounts can only send SMS to verified caller IDs. Verify this phone number in Twilio or upgrade your Twilio account.',
    };
  }

  if (channel === 'phone' && result.code === 21211) {
    return {
      statusCode: 400,
      message: 'Your phone number is invalid for SMS delivery. Update it with a valid country code (e.g. +91...).',
    };
  }

  return {
    statusCode: 502,
    message: `Could not send the verification code via ${channel === 'email' ? 'email' : 'SMS'}. Check server provider settings and try again.`,
  };
};

/**
 * Generates and dispatches a verification code to the user's real email or phone number.
 * Returns { ok, statusCode, message, expiresInSeconds?, devCode? }.
 */
const sendVerificationForUser = async (user, channel) => {
  if (!user) {
    return { ok: false, statusCode: 404, message: 'User account not found.' };
  }

  if (user[FLAG[channel]]) {
    return { ok: false, statusCode: 400, message: `Your ${channel} is already verified.` };
  }

  const pending = user.otp?.[channel];
  if (pending?.sentAt && Date.now() - new Date(pending.sentAt).getTime() < RESEND_COOLDOWN_MS) {
    const wait = Math.ceil(
      (RESEND_COOLDOWN_MS - (Date.now() - new Date(pending.sentAt).getTime())) / 1000
    );
    return {
      ok: false,
      statusCode: 429,
      message: `Please wait ${wait}s before requesting another code.`,
    };
  }

  if (channel === 'email' && (!user.email || !/^\S+@\S+\.\S+$/.test(user.email))) {
    return {
      ok: false,
      statusCode: 400,
      message: 'Your email address looks invalid. Update it and try again.',
    };
  }

  const normalizedPhone = channel === 'phone' ? normalizePhone(user.phone) : null;
  if (channel === 'phone' && !normalizedPhone) {
    return {
      ok: false,
      statusCode: 400,
      message: 'Your phone number looks invalid. Update it (with country code, e.g. +91...) and try again.',
    };
  }

  const useTwilioVerify = channel === 'phone' && isVerifyConfigured();
  const code = useTwilioVerify ? null : String(crypto.randomInt(100000, 1000000));
  const text = code
    ? `Your BloodLink verification code is ${code}. It expires in 10 minutes. Do not share it with anyone.`
    : '';

  let result;
  if (channel === 'email') {
    result = await sendEmail({
      to: user.email,
      name: user.name,
      subject: 'BloodLink: verify your email',
      message: text,
      code,
    });
  } else if (useTwilioVerify) {
    result = await sendVerifyOtp({ to: normalizedPhone });
  } else {
    result = await sendSms({ to: normalizedPhone, message: text });
  }

  const notConfigured = result.status === 'skipped' && /not configured/i.test(result.detail || '');
  const allowDevOtp = process.env.ALLOW_DEV_OTP === 'true' && process.env.NODE_ENV !== 'production';

  if (result.status === 'failed' || (result.status === 'skipped' && !(notConfigured && allowDevOtp))) {
    const errInfo = formatProviderFailure(channel, result);
    return { ok: false, ...errInfo };
  }

  const sentAt = new Date();
  const expiresAt = new Date(sentAt.getTime() + OTP_TTL_MS);
  const otpRecord = useTwilioVerify
    ? {
        provider: 'twilio_verify',
        expiresAt,
        attempts: 0,
        sentAt,
      }
    : {
        provider: 'local',
        codeHash: hashCode(user._id, channel, code),
        expiresAt,
        attempts: 0,
        sentAt,
      };

  await User.updateOne({ _id: user._id }, { $set: { [`otp.${channel}`]: otpRecord } });

  return {
    ok: true,
    statusCode: 200,
    message:
      channel === 'email'
        ? `Verification code sent to ${user.email}.`
        : `Verification code sent to ${normalizedPhone}.`,
    expiresInSeconds: OTP_TTL_MS / 1000,
    ...(notConfigured && allowDevOtp && code ? { devCode: code } : {}),
  };
};

/** POST /api/auth/verify/send  { channel?: 'email' } */
const sendVerificationCode = async (req, res) => {
  const channel = req.body.channel || 'email';
  if (channel !== 'email') {
    return res.status(400).json({
      success: false,
      message: 'Mobile number verification is disabled. Only email verification is required.',
    });
  }
  const user = await User.findById(req.user._id).select('+otp');
  const outcome = await sendVerificationForUser(user, 'email');

  if (!outcome.ok) {
    return res.status(outcome.statusCode).json({
      success: false,
      message: outcome.message,
    });
  }

  return res.status(200).json({
    success: true,
    message: outcome.message,
    expiresInSeconds: outcome.expiresInSeconds,
    ...(outcome.devCode ? { devCode: outcome.devCode } : {}),
  });
};

const EMAIL_VERIFIED_NOTE = 'Verified via email confirmation.';

const syncDonorVerification = async (user) => {
  if (!user || user.role !== 'donor' || !user.emailVerified) return null;
  return Donor.findOneAndUpdate(
    { userId: user._id, verificationStatus: 'pending' },
    {
      $set: {
        verificationStatus: 'verified',
        verificationNotes: EMAIL_VERIFIED_NOTE,
        lastUpdated: new Date(),
      },
    },
    { new: true }
  );
};

/** POST /api/auth/verify/confirm  { channel?: 'email', code } */
const confirmVerificationCode = async (req, res) => {
  const channel = req.body.channel || 'email';
  if (channel !== 'email') {
    return res.status(400).json({
      success: false,
      message: 'Mobile number verification is disabled. Only email verification is required.',
    });
  }
  const { code } = req.body;
  const user = await User.findById(req.user._id).select('+otp');

  if (user[FLAG[channel]]) {
    const donorProfile = await syncDonorVerification(user);
    return res.status(200).json({
      success: true,
      message: `Your ${channel} is already verified.`,
      user: formatVerified(user),
      ...(donorProfile ? { donorProfile } : {}),
    });
  }

  const pending = user.otp?.[channel];
  if (!pending?.sentAt || (!pending.codeHash && pending.provider !== 'twilio_verify')) {
    return res.status(400).json({ success: false, message: 'No code requested. Please request a new code.' });
  }
  if (new Date(pending.expiresAt).getTime() < Date.now()) {
    return res.status(400).json({ success: false, message: 'This code has expired. Please request a new one.' });
  }
  if (pending.attempts >= MAX_ATTEMPTS) {
    return res.status(429).json({ success: false, message: 'Too many wrong attempts. Please request a new code.' });
  }

  let matched = false;
  if (channel === 'phone' && pending.provider === 'twilio_verify') {
    const verifyRes = await checkVerifyOtp({ to: user.phone, code });
    matched = verifyRes.approved;
  } else {
    matched = safeEqual(hashCode(user._id, channel, String(code).trim()), pending.codeHash);
  }

  if (!matched) {
    const attemptsBefore = pending.attempts || 0;
    await User.updateOne({ _id: user._id }, { $inc: { [`otp.${channel}.attempts`]: 1 } });
    const left = MAX_ATTEMPTS - attemptsBefore - 1;
    return res.status(400).json({
      success: false,
      message: left > 0 ? `Incorrect code. ${left} attempt(s) left.` : 'Incorrect code. Please request a new code.',
    });
  }

  const updated = await User.findByIdAndUpdate(
    user._id,
    { $set: { [FLAG[channel]]: true }, $unset: { [`otp.${channel}`]: '' } },
    { new: true }
  );

  const donorProfile = await syncDonorVerification(updated);

  return res.status(200).json({
    success: true,
    message: `Your ${channel === 'email' ? 'email address' : 'phone number'} is now verified.`,
    user: formatVerified(updated),
    ...(donorProfile ? { donorProfile } : {}),
  });
};

const formatVerified = (u) => ({
  emailVerified: Boolean(u.emailVerified),
  phoneVerified: Boolean(u.phoneVerified),
});

module.exports = {
  sendVerificationCode,
  confirmVerificationCode,
  sendVerificationForUser,
  syncDonorVerification,
  EMAIL_VERIFIED_NOTE,
};
