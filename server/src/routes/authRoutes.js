const express = require('express');
const { body } = require('express-validator');
const {
  register,
  login,
  getMe,
  updateAccountProfile,
} = require('../controllers/authController');
const {
  sendVerificationCode,
  confirmVerificationCode,
} = require('../controllers/verificationController');
const { protect } = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const { BLOOD_GROUPS } = require('../utils/geoUtils');
const { normalizePhone } = require('../services/channels/smsChannel');

const router = express.Router();

router.post(
  '/register',
  [
    body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2–80 characters'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password')
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters'),
    body('phone')
      .trim()
      .custom((value) => {
        if (!normalizePhone(value)) {
          throw new Error('Valid phone number with country code is required (e.g. +91 98450 00000)');
        }
        return true;
      }),
    body('role')
      .optional()
      .isIn(['donor', 'recipient'])
      .withMessage('Role must be donor or recipient'),
    body('bloodGroup')
      .optional({ values: 'falsy' })
      .isIn(BLOOD_GROUPS)
      .withMessage('Invalid blood group'),
    validateRequest,
  ],
  register
);

router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
    validateRequest,
  ],
  login
);

router.get('/me', protect, getMe);

router.patch(
  '/profile',
  protect,
  [
    body('name')
      .optional()
      .trim()
      .isLength({ min: 2, max: 80 })
      .withMessage('Name must be 2–80 characters'),
    body('email')
      .optional()
      .isEmail()
      .normalizeEmail()
      .withMessage('Valid email address is required'),
    body('phone')
      .optional()
      .trim()
      .custom((value) => {
        if (!normalizePhone(value)) {
          throw new Error('Valid phone number with country code is required (e.g. +91 98450 00000)');
        }
        return true;
      }),
    validateRequest,
  ],
  updateAccountProfile
);

router.post(
  '/verify/send',
  protect,
  [
    body('channel')
      .optional()
      .isIn(['email'])
      .withMessage('Only email verification is supported.'),
    validateRequest,
  ],
  sendVerificationCode
);

router.post(
  '/verify/confirm',
  protect,
  [
    body('channel')
      .optional()
      .isIn(['email'])
      .withMessage('Only email verification is supported.'),
    body('code').trim().matches(/^\d{6}$/).withMessage('Enter the 6-digit code'),
    validateRequest,
  ],
  confirmVerificationCode
);

module.exports = router;
