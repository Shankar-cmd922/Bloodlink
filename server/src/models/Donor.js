const mongoose = require('mongoose');
const { BLOOD_GROUPS } = require('../utils/geoUtils');

const donorSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: [true, 'Blood group is required'],
      index: true,
    },
    contactPreference: {
      type: String,
      enum: ['phone', 'email', 'both'],
      default: 'phone',
    },
    location: {
      city: {
        type: String,
        required: [true, 'City is required'],
        trim: true,
        index: true,
      },
      area: {
        type: String,
        default: '',
        trim: true,
      },
      geo: {
        type: {
          type: String,
          enum: ['Point'],
        },
        coordinates: {
          type: [Number], // [longitude, latitude] (approximate)
        },
      },
    },
    availability: {
      type: Boolean,
      default: true,
      index: true,
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
      index: true,
    },
    verificationNotes: {
      type: String,
      default: '',
      trim: true,
    },
    lastUpdated: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

donorSchema.index({ 'location.geo': '2dsphere' }, { sparse: true });

module.exports = mongoose.model('Donor', donorSchema);
