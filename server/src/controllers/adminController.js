const User = require('../models/User');
const Donor = require('../models/Donor');
const BloodRequest = require('../models/BloodRequest');
const DonationHistory = require('../models/DonationHistory');
const Report = require('../models/Report');
const { createNotification } = require('../services/notificationService');

const getDashboardSummary = async (req, res) => {
  const [
    totalUsers,
    blockedUsers,
    totalDonors,
    availableDonors,
    verifiedDonors,
    pendingVerifications,
    totalRequests,
    openRequests,
    acceptedRequests,
    completedRequests,
    pendingReports,
    completedDonations,
    bloodGroupBreakdown,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ isBlocked: true }),
    Donor.countDocuments(),
    Donor.countDocuments({ availability: true }),
    Donor.countDocuments({ verificationStatus: 'verified' }),
    Donor.countDocuments({ verificationStatus: 'pending' }),
    BloodRequest.countDocuments(),
    BloodRequest.countDocuments({ status: 'open' }),
    BloodRequest.countDocuments({ status: 'accepted' }),
    BloodRequest.countDocuments({ status: 'completed' }),
    Report.countDocuments({ status: 'pending' }),
    DonationHistory.countDocuments({ outcome: 'completed' }),
    Donor.aggregate([
      { $group: { _id: '$bloodGroup', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
  ]);

  return res.status(200).json({
    success: true,
    summary: {
      totalUsers,
      blockedUsers,
      totalDonors,
      availableDonors,
      verifiedDonors,
      pendingVerifications,
      totalRequests,
      openRequests,
      acceptedRequests,
      completedRequests,
      pendingReports,
      completedDonations,
      bloodGroupBreakdown,
    },
  });
};

const getAllUsers = async (req, res) => {
  const { role, search, blocked } = req.query;
  const query = {};
  if (role && role !== 'ALL') query.role = role;
  if (blocked === 'true') query.isBlocked = true;
  if (blocked === 'false') query.isBlocked = false;
  if (search && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$or = [
      { name: new RegExp(escaped, 'i') },
      { email: new RegExp(escaped, 'i') },
    ];
  }

  const users = await User.find(query).select('-passwordHash').sort({ createdAt: -1 }).lean();
  return res.status(200).json({ success: true, count: users.length, users });
};

const toggleUserBlock = async (req, res) => {
  const { isBlocked, blockedReason } = req.body;
  const targetUser = await User.findById(req.params.id).select('-passwordHash');

  if (!targetUser) {
    return res.status(404).json({ success: false, message: 'User not found.' });
  }

  if (targetUser._id.toString() === req.user._id.toString()) {
    return res.status(400).json({
      success: false,
      message: 'Administrators cannot block their own account.',
    });
  }

  targetUser.isBlocked =
    typeof isBlocked === 'boolean' ? isBlocked : !targetUser.isBlocked;
  targetUser.blockedReason = targetUser.isBlocked ? blockedReason || 'Policy violation' : '';
  await targetUser.save();

  return res.status(200).json({
    success: true,
    message: targetUser.isBlocked ? 'User account blocked.' : 'User account unblocked.',
    user: targetUser,
  });
};

const getAllDonors = async (req, res) => {
  const { verificationStatus, bloodGroup } = req.query;
  const query = {};
  if (verificationStatus && verificationStatus !== 'ALL') {
    query.verificationStatus = verificationStatus;
  }
  if (bloodGroup && bloodGroup !== 'ALL') {
    query.bloodGroup = bloodGroup;
  }

  const donors = await Donor.find(query)
    .populate('userId', 'name email phone isBlocked createdAt')
    .sort({ lastUpdated: -1 })
    .lean();

  return res.status(200).json({ success: true, count: donors.length, donors });
};

const verifyDonor = async (req, res) => {
  const { verificationStatus, verificationNotes } = req.body;
  const donor = await Donor.findById(req.params.id);

  if (!donor) {
    return res.status(404).json({ success: false, message: 'Donor profile not found.' });
  }

  donor.verificationStatus = verificationStatus;
  donor.verificationNotes = verificationNotes ? verificationNotes.trim() : '';
  donor.lastUpdated = new Date();
  await donor.save();

  await createNotification({
    userId: donor.userId,
    type: 'verification',
    message:
      verificationStatus === 'verified'
        ? 'Your BloodLink donor profile has been verified by an administrator.'
        : `Your donor profile verification status was updated to ${verificationStatus}.${
            donor.verificationNotes ? ` Note: ${donor.verificationNotes}` : ''
          }`,
  });

  return res.status(200).json({
    success: true,
    message: `Donor status updated to ${verificationStatus}.`,
    donor,
  });
};

const getAllRequestsAdmin = async (req, res) => {
  const { status, bloodGroup } = req.query;
  const query = {};
  if (status && status !== 'ALL') query.status = status;
  if (bloodGroup && bloodGroup !== 'ALL') query.bloodGroup = bloodGroup;

  const requests = await BloodRequest.find(query)
    .populate('recipientId', 'name email phone')
    .populate('acceptedDonorId', 'name email phone')
    .sort({ createdAt: -1 })
    .lean();

  return res.status(200).json({ success: true, count: requests.length, requests });
};

const getAllReports = async (req, res) => {
  const { status } = req.query;
  const query = {};
  if (status && status !== 'ALL') query.status = status;

  const reports = await Report.find(query)
    .populate('reporterId', 'name email role')
    .populate('reportedUserId', 'name email role isBlocked')
    .populate('requestId', 'bloodGroup hospitalName status')
    .sort({ createdAt: -1 })
    .lean();

  return res.status(200).json({ success: true, count: reports.length, reports });
};

const reviewReport = async (req, res) => {
  const { status, adminNotes, blockReportedUser } = req.body;
  const report = await Report.findById(req.params.id);

  if (!report) {
    return res.status(404).json({ success: false, message: 'Report not found.' });
  }

  report.status = status;
  if (adminNotes !== undefined) report.adminNotes = adminNotes.trim();
  await report.save();

  if (blockReportedUser === true && report.reportedUserId) {
    await User.findByIdAndUpdate(report.reportedUserId, {
      isBlocked: true,
      blockedReason: report.adminNotes || `Suspended after report: ${report.reason}`,
    });
  }

  await createNotification({
    userId: report.reporterId,
    requestId: report.requestId,
    type: 'report_update',
    message: `Your misuse report has been marked as ${status}.`,
  });

  return res.status(200).json({
    success: true,
    message: `Report marked as ${status}.`,
    report,
  });
};

module.exports = {
  getDashboardSummary,
  getAllUsers,
  toggleUserBlock,
  getAllDonors,
  verifyDonor,
  getAllRequestsAdmin,
  getAllReports,
  reviewReport,
};
