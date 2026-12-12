const mongoose = require('mongoose');
const { BLOOD_GROUPS } = require('../utils/geoUtils');

const donationHistorySchema = new mongoose.Schema(
  {
    donorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodRequest',
      required: true,
      index: true,
    },
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: true,
    },
    hospitalName: {
      type: String,
      default: '',
      trim: true,
    },
    eventDate: {
      type: Date,
      default: Date.now,
    },
    outcome: {
      type: String,
      enum: ['scheduled', 'completed', 'cancelled'],
      default: 'scheduled',
    },
    confirmedByDonor: {
      type: Boolean,
      default: false,
    },
    confirmedByRecipient: {
      type: Boolean,
      default: false,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DonationHistory', donationHistorySchema);
