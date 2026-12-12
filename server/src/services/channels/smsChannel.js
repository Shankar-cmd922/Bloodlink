/**
 * SMS channel via Twilio REST API (uses Node's built-in fetch - no extra dependency).
 * Supports both:
 *  1) Twilio Programmable SMS (TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN + TWILIO_FROM_NUMBER or TWILIO_MESSAGING_SERVICE_SID)
 *  2) Twilio Verify OTP (TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN + TWILIO_VERIFY_SERVICE_SID)
 */
const cleanEnv = (val) => (val ? String(val).trim() : '');

const isPlaceholderNumber = (val) => /\+1x{5,}/i.test(cleanEnv(val));

const hasTwilioAuth = () =>
  Boolean(cleanEnv(process.env.TWILIO_ACCOUNT_SID) && cleanEnv(process.env.TWILIO_AUTH_TOKEN));

const isVerifyConfigured = () =>
  Boolean(hasTwilioAuth() && cleanEnv(process.env.TWILIO_VERIFY_SERVICE_SID));

const isSmsConfigured = () => {
  const fromNumber = cleanEnv(process.env.TWILIO_FROM_NUMBER);
  const messagingSid = cleanEnv(process.env.TWILIO_MESSAGING_SERVICE_SID);
  return Boolean(
    hasTwilioAuth() && ((fromNumber && !isPlaceholderNumber(fromNumber)) || messagingSid)
  );
};

const isConfigured = () => isSmsConfigured() || isVerifyConfigured();

const twilioAuthHeader = () => {
  const sid = cleanEnv(process.env.TWILIO_ACCOUNT_SID);
  const token = cleanEnv(process.env.TWILIO_AUTH_TOKEN);
  return `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`;
};

/**
 * Normalises a phone number to E.164 (+<country><number>).
 * Numbers without a "+" get DEFAULT_COUNTRY_CODE (default 91 = India) prepended.
 */
const normalizePhone = (raw) => {
  if (!raw) return null;
  let p = String(raw).trim().replace(/[\s\-().]/g, '');
  if (p.startsWith('00')) p = `+${p.slice(2)}`;
  if (!p.startsWith('+')) {
    const cc = (cleanEnv(process.env.DEFAULT_COUNTRY_CODE) || '91').replace(/\D/g, '');
    p = p.replace(/^0+/, '');
    p = `+${cc}${p}`;
  }
  return /^\+[1-9]\d{7,14}$/.test(p) ? p : null;
};

const sendSms = async ({ to, message }) => {
  const phone = normalizePhone(to);
  if (!phone) return { channel: 'sms', status: 'skipped', detail: 'invalid or missing phone number' };

  const body = `BloodLink: ${message}`.slice(0, 600);

  if (!isSmsConfigured()) {
    console.warn(`[sms] Twilio SMS not configured. Could not send to=${phone}`);
    return { channel: 'sms', status: 'skipped', detail: 'Twilio not configured' };
  }

  try {
    const sid = cleanEnv(process.env.TWILIO_ACCOUNT_SID);
    const params = new URLSearchParams({ To: phone, Body: body });
    const messagingSid = cleanEnv(process.env.TWILIO_MESSAGING_SERVICE_SID);
    if (messagingSid) {
      params.set('MessagingServiceSid', messagingSid);
    } else {
      params.set('From', cleanEnv(process.env.TWILIO_FROM_NUMBER));
    }

    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: twilioAuthHeader(),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.message || `Twilio HTTP ${res.status}`);
      err.code = data.code;
      throw err;
    }
    return { channel: 'sms', status: 'sent', detail: data.sid };
  } catch (err) {
    console.error('[sms] send failed:', err.message);
    return { channel: 'sms', status: 'failed', detail: err.message, code: err.code };
  }
};

const sendVerifyOtp = async ({ to }) => {
  const phone = normalizePhone(to);
  if (!phone) return { channel: 'sms', status: 'skipped', detail: 'invalid or missing phone number' };

  if (!isVerifyConfigured()) {
    return { channel: 'sms', status: 'skipped', detail: 'Twilio Verify not configured' };
  }

  try {
    const serviceSid = cleanEnv(process.env.TWILIO_VERIFY_SERVICE_SID);
    const params = new URLSearchParams({ To: phone, Channel: 'sms' });
    const res = await fetch(`https://verify.twilio.com/v2/Services/${serviceSid}/Verifications`, {
      method: 'POST',
      headers: {
        Authorization: twilioAuthHeader(),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.message || `Twilio Verify HTTP ${res.status}`);
      err.code = data.code;
      throw err;
    }
    return { channel: 'sms', status: 'sent', provider: 'twilio_verify', detail: data.sid };
  } catch (err) {
    console.error('[sms:verify] send failed:', err.message);
    return { channel: 'sms', status: 'failed', detail: err.message, code: err.code };
  }
};

const checkVerifyOtp = async ({ to, code }) => {
  const phone = normalizePhone(to);
  if (!phone) return { approved: false, message: 'Invalid phone number.' };
  if (!isVerifyConfigured()) {
    return { approved: false, message: 'Twilio Verify is not configured on the server.' };
  }

  try {
    const serviceSid = cleanEnv(process.env.TWILIO_VERIFY_SERVICE_SID);
    const params = new URLSearchParams({ To: phone, Code: String(code).trim() });
    const res = await fetch(`https://verify.twilio.com/v2/Services/${serviceSid}/VerificationCheck`, {
      method: 'POST',
      headers: {
        Authorization: twilioAuthHeader(),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { approved: false, message: data.message || `Twilio Verify HTTP ${res.status}` };
    }
    if (data.status === 'approved') {
      return { approved: true };
    }
    return { approved: false, message: 'Incorrect or expired verification code.' };
  } catch (err) {
    console.error('[sms:verify] check failed:', err.message);
    return { approved: false, message: 'Could not verify code with SMS provider.' };
  }
};

module.exports = {
  sendSms,
  sendVerifyOtp,
  checkVerifyOtp,
  normalizePhone,
  isConfigured,
  isSmsConfigured,
  isVerifyConfigured,
};
