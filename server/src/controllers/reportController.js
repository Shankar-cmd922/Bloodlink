const Report = require('../models/Report');
const User = require('../models/User');

const createReport = async (req, res) => {
  const { reportedUserId, requestId, reason, details } = req.body;

  if (reportedUserId === req.user._id.toString()) {
    return res.status(400).json({
      success: false,
      message: 'You cannot report your own account.',
    });
  }

  const targetUser = await User.findById(reportedUserId);
  if (!targetUser) {
    return res.status(404).json({
      success: false,
      message: 'Reported user not found.',
    });
  }

  const report = await Report.create({
    reporterId: req.user._id,
    reportedUserId,
    requestId: requestId || null,
    reason: reason.trim(),
    details: details ? details.trim() : '',
  });

  return res.status(201).json({
    success: true,
    message: 'Report submitted to administrators for review.',
    report,
  });
};

const getMyReports = async (req, res) => {
  const reports = await Report.find({ reporterId: req.user._id })
    .populate('reportedUserId', 'name role')
    .sort({ createdAt: -1 })
    .lean();

  return res.status(200).json({
    success: true,
    reports,
  });
};

module.exports = {
  createReport,
  getMyReports,
};
