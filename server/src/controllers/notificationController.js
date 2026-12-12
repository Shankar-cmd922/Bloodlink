const Notification = require('../models/Notification');

const getNotifications = async (req, res) => {
  const notifications = await Notification.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  const unreadCount = await Notification.countDocuments({
    userId: req.user._id,
    readStatus: false,
  });

  return res.status(200).json({
    success: true,
    unreadCount,
    notifications,
  });
};

const markAsRead = async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { readStatus: true },
    { new: true }
  );

  if (!notification) {
    return res.status(404).json({
      success: false,
      message: 'Notification not found.',
    });
  }

  return res.status(200).json({
    success: true,
    notification,
  });
};

const markAllAsRead = async (req, res) => {
  await Notification.updateMany(
    { userId: req.user._id, readStatus: false },
    { readStatus: true }
  );

  return res.status(200).json({
    success: true,
    message: 'All notifications marked as read.',
  });
};

module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead,
};
