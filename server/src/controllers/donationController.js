const DonationHistory = require('../models/DonationHistory');
const BloodRequest = require('../models/BloodRequest');
const { createNotification } = require('../services/notificationService');

const getDonationHistory = async (req, res) => {
  const query = {};
  if (req.user.role === 'donor') {
    query.donorId = req.user._id;
  } else if (req.user.role === 'recipient') {
    query.recipientId = req.user._id;
  }

  const records = await DonationHistory.find(query)
    .populate('donorId', 'name')
    .populate('recipientId', 'name')
    .populate('requestId', 'bloodGroup hospitalName urgency status location')
    .sort({ eventDate: -1 })
    .lean();

  return res.status(200).json({
    success: true,
    count: records.length,
    donations: records,
  });
};

const confirmDonationRecord = async (req, res) => {
  const { outcome, notes } = req.body;
  const record = await DonationHistory.findById(req.params.id);

  if (!record) {
    return res.status(404).json({
      success: false,
      message: 'Donation history record not found.',
    });
  }

  const isDonor = record.donorId.toString() === req.user._id.toString();
  const isRecipient = record.recipientId.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isDonor && !isRecipient && !isAdmin) {
    return res.status(403).json({
      success: false,
      message: 'Not authorized to confirm this donation record.',
    });
  }

  if (isDonor) record.confirmedByDonor = true;
  if (isRecipient) record.confirmedByRecipient = true;
  if (outcome && ['scheduled', 'completed', 'cancelled'].includes(outcome)) {
    record.outcome = outcome;
  } else if (record.confirmedByDonor || record.confirmedByRecipient) {
    record.outcome = 'completed';
  }
  if (notes !== undefined) record.notes = notes.trim();

  await record.save();

  // Keep linked BloodRequest in sync if confirmed completed
  if (record.outcome === 'completed') {
    await BloodRequest.findByIdAndUpdate(record.requestId, { status: 'completed' });
  }

  const notifyUserId = isDonor ? record.recipientId : record.donorId;
  await createNotification({
    userId: notifyUserId,
    requestId: record.requestId,
    type: 'status_update',
    message: `${req.user.name} confirmed the donation record (${record.bloodGroup} at ${record.hospitalName}).`,
  });

  return res.status(200).json({
    success: true,
    message: 'Donation record confirmed.',
    donation: record,
  });
};

module.exports = {
  getDonationHistory,
  confirmDonationRecord,
};
