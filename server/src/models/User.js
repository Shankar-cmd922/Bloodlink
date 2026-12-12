const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      minlength: [7, 'Phone number is too short'],
      maxlength: [20, 'Phone number is too long'],
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    phoneVerified: {
      type: Boolean,
      default: false,
    },
    // Pending one-time codes: { email: {codeHash, expiresAt, attempts, sentAt}, phone: {...} }
    otp: {
      type: mongoose.Schema.Types.Mixed,
      select: false,
      default: {},
    },
    role: {
      type: String,
      enum: ['donor', 'recipient', 'admin'],
      default: 'recipient',
    },
    isBlocked: {
      type: Boolean,
      default: false,
    },
    blockedReason: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { timestamps: true, minimize: false }
);

module.exports = mongoose.model('User', userSchema);
