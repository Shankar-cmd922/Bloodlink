const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodRequest',
      default: null,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: [
        'request_match',
        'donor_accepted',
        'donor_declined',
        'status_update',
        'verification',
        'report_update',
        'system',
      ],
      default: 'system',
    },
    readStatus: {
      type: Boolean,
      default: false,
      index: true,
    },
    // Delivery log for external channels (email / sms). In-app + socket is always on.
    delivery: [
      {
        _id: false,
        channel: { type: String, enum: ['email', 'sms'] },
        status: { type: String, enum: ['sent', 'failed', 'skipped'] },
        detail: { type: String, default: '' },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Notification', notificationSchema);
