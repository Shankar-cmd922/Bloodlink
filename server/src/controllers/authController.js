const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Donor = require('../models/Donor');
const { isValidLatLng, roundApproxCoord } = require('../utils/geoUtils');
const { sendVerificationForUser, syncDonorVerification, EMAIL_VERIFIED_NOTE } = require('./verificationController');
const { normalizePhone } = require('../services/channels/smsChannel');

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

const buildOtpChannelStatus = (entry) => {
  if (!entry?.sentAt || !entry?.expiresAt) {
    return { pending: false };
  }
  const expiresAtMs = new Date(entry.expiresAt).getTime();
  if (Number.isNaN(expiresAtMs) || expiresAtMs <= Date.now()) {
    return { pending: false };
  }
  return {
    pending: true,
    sentAt: entry.sentAt,
    expiresAt: entry.expiresAt,
  };
};

const formatUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  emailVerified: Boolean(user.emailVerified),
  phoneVerified: Boolean(user.phoneVerified),
  otpStatus: {
    email: buildOtpChannelStatus(user.otp?.email),
    phone: buildOtpChannelStatus(user.otp?.phone),
  },
  isBlocked: user.isBlocked,
  createdAt: user.createdAt,
});

const register = async (req, res) => {
  const { name, email, password, phone, role, bloodGroup, city, area, lat, lng, contactPreference } =
    req.body;

  const safeRole = role === 'donor' ? 'donor' : 'recipient';
  const normalizedEmail = email.toLowerCase().trim();
  const normalizedPhone = normalizePhone(phone);

  if (!normalizedPhone) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a valid phone number with country code (e.g. +91 98450 00000).',
    });
  }

  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    return res.status(409).json({
      success: false,
      message: 'An account with this email already exists.',
    });
  }

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(password, salt);

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    phone: normalizedPhone,
    role: safeRole,
  });

  let donorProfile = null;
  if (safeRole === 'donor' && bloodGroup && city) {
    const location = {
      city: city.trim(),
      area: area ? area.trim() : '',
    };
    if (isValidLatLng(lat, lng)) {
      location.geo = {
        type: 'Point',
        coordinates: [roundApproxCoord(lng), roundApproxCoord(lat)],
      };
    }

    donorProfile = await Donor.create({
      userId: user._id,
      bloodGroup,
      contactPreference: contactPreference || 'phone',
      location,
      availability: true,
      verificationStatus: 'pending',
      lastUpdated: new Date(),
    });
  }

  // Automatically send verification code to the registered real email
  const emailOutcome = await sendVerificationForUser(user, 'email');

  const refreshedUser = await User.findById(user._id).select('+otp');
  const token = signToken(user);

  return res.status(201).json({
    success: true,
    message: 'Account registered successfully.',
    token,
    user: formatUser(refreshedUser || user),
    donorProfile,
    verification: {
      email: {
        sent: emailOutcome.ok,
        message: emailOutcome.message,
        ...(emailOutcome.devCode ? { devCode: emailOutcome.devCode } : {}),
      },
    },
  });
};

const login = async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash +otp');
  if (!user) {
    return res.status(401).json({
      success: false,
      message: 'Invalid email or password.',
    });
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    return res.status(401).json({
      success: false,
      message: 'Invalid email or password.',
    });
  }

  if (user.isBlocked) {
    return res.status(403).json({
      success: false,
      message: user.blockedReason
        ? `Account suspended: ${user.blockedReason}`
        : 'Account suspended by administrator.',
    });
  }

  let donorProfile = null;
  if (user.role === 'donor') {
    donorProfile = (await syncDonorVerification(user)) || (await Donor.findOne({ userId: user._id }));
  }

  const token = signToken(user);

  return res.status(200).json({
    success: true,
    message: 'Logged in successfully.',
    token,
    user: formatUser(user),
    donorProfile,
  });
};

const getMe = async (req, res) => {
  const freshUser = (await User.findById(req.user._id).select('+otp')) || req.user;
  let donorProfile = null;
  if (freshUser.role === 'donor') {
    donorProfile =
      (await syncDonorVerification(freshUser)) || (await Donor.findOne({ userId: freshUser._id }));
  }

  return res.status(200).json({
    success: true,
    user: formatUser(freshUser),
    donorProfile,
  });
};

const updateAccountProfile = async (req, res) => {
  const { name, email, phone } = req.body;
  const setUpdates = {};
  const unsetUpdates = {};

  if (name) {
    setUpdates.name = name.trim();
  }

  if (email !== undefined) {
    const nextEmail = email.toLowerCase().trim();
    if (nextEmail !== req.user.email) {
      const conflict = await User.findOne({
        email: nextEmail,
        _id: { $ne: req.user._id },
      }).lean();
      if (conflict) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email already exists.',
        });
      }
      setUpdates.email = nextEmail;
      setUpdates.emailVerified = false;
      unsetUpdates['otp.email'] = '';
    }
  }

  if (phone !== undefined) {
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid phone number with country code (e.g. +91 98450 00000).',
      });
    }
    const currentNormalized = normalizePhone(req.user.phone) || req.user.phone;
    if (normalizedPhone !== currentNormalized || normalizedPhone !== req.user.phone) {
      setUpdates.phone = normalizedPhone;
    }
  }

  const updateDoc = {};
  if (Object.keys(setUpdates).length > 0) updateDoc.$set = setUpdates;
  if (Object.keys(unsetUpdates).length > 0) updateDoc.$unset = unsetUpdates;

  const updated =
    Object.keys(updateDoc).length > 0
      ? await User.findByIdAndUpdate(req.user._id, updateDoc, {
          new: true,
          runValidators: true,
        }).select('+otp')
      : await User.findById(req.user._id).select('+otp');

  if (setUpdates.email && req.user.role === 'donor') {
    await Donor.findOneAndUpdate(
      {
        userId: req.user._id,
        verificationStatus: 'verified',
        verificationNotes: EMAIL_VERIFIED_NOTE,
      },
      {
        $set: {
          verificationStatus: 'pending',
          verificationNotes: 'Email updated; pending email verification.',
          lastUpdated: new Date(),
        },
      }
    );
  }

  return res.status(200).json({
    success: true,
    message: 'Account profile updated.',
    user: formatUser(updated),
  });
};

module.exports = {
  register,
  login,
  getMe,
  updateAccountProfile,
};
