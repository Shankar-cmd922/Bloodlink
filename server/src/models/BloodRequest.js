const mongoose = require('mongoose');
const { BLOOD_GROUPS } = require('../utils/geoUtils');

const donorResponseSchema = new mongoose.Schema(
  {
    donorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['accepted', 'declined'],
      required: true,
    },
    message: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300,
    },
    consentShared: {
      type: Boolean,
      default: false,
    },
    respondedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const bloodRequestSchema = new mongoose.Schema(
  {
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: [true, 'Blood group is required'],
      index: true,
    },
    units: {
      type: Number,
      required: [true, 'Required units is required'],
      min: [1, 'Minimum 1 unit required'],
      max: [10, 'Maximum 10 units per request'],
    },
    hospitalName: {
      type: String,
      required: [true, 'Hospital or blood bank name is required'],
      trim: true,
      maxlength: [120, 'Hospital name is too long'],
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
          type: [Number], // [longitude, latitude]
        },
      },
    },
    urgency: {
      type: String,
      enum: ['normal', 'urgent', 'critical'],
      default: 'urgent',
      index: true,
    },
    status: {
      type: String,
      enum: ['open', 'accepted', 'completed', 'cancelled'],
      default: 'open',
      index: true,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
    },
    acceptedDonorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    responses: [donorResponseSchema],
  },
  { timestamps: true }
);

bloodRequestSchema.index({ 'location.geo': '2dsphere' }, { sparse: true });

module.exports = mongoose.model('BloodRequest', bloodRequestSchema);
