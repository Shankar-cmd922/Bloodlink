const Notification = require('../models/Notification');
const User = require('../models/User');
const { getIO } = require('../config/socket');
const { sendEmail } = require('./channels/emailChannel');
const { sendSms } = require('./channels/smsChannel');

const SUBJECTS = {
  request_match: 'Urgent blood request near you',
  donor_accepted: 'A donor accepted your blood request',
  donor_declined: 'A donor declined your blood request',
  status_update: 'Blood request update',
  verification: 'Your donor profile verification update',
  report_update: 'Your report was reviewed',
  system: 'BloodLink notification',
};

// Channel switches (set NOTIFY_EMAIL=false / NOTIFY_SMS=false in .env to turn one off)
const emailEnabled = () => process.env.NOTIFY_EMAIL !== 'false';
const smsEnabled = () => process.env.NOTIFY_SMS !== 'false';

/**
 * Sends the notification over email + SMS and stores the delivery result.
 * Never throws: a failing provider must not break the API request that triggered it.
 */
const deliverExternal = async (notification) => {
  try {
    const user = await User.findById(notification.userId).select('name email phone emailVerified phoneVerified isBlocked').lean();
    if (!user || user.isBlocked) return;

    // By default only verified contacts are messaged (set NOTIFY_ONLY_VERIFIED=false to disable)
    const onlyVerified = process.env.NOTIFY_ONLY_VERIFIED !== 'false';
    const skipped = [];
    const tasks = [];
    if (emailEnabled() && onlyVerified && !user.emailVerified) {
      skipped.push({ channel: 'email', status: 'skipped', detail: 'email not verified' });
    } else if (emailEnabled()) {
      tasks.push(
        sendEmail({
          to: user.email,
          name: user.name,
          subject: `BloodLink: ${SUBJECTS[notification.type] || SUBJECTS.system}`,
          message: notification.message,
        })
      );
    }
    if (smsEnabled() && onlyVerified && !user.emailVerified) {
      skipped.push({ channel: 'sms', status: 'skipped', detail: 'account email not verified' });
    } else if (smsEnabled()) {
      tasks.push(sendSms({ to: user.phone, message: notification.message }));
    }

    const results = [...(await Promise.all(tasks)), ...skipped];
    await Notification.updateOne(
      { _id: notification._id },
      { $set: { delivery: results.map((r) => ({ channel: r.channel, status: r.status, detail: r.detail || '' })) } }
    );
  } catch (err) {
    console.error('[notify] external delivery error:', err.message);
  }
};

const createNotification = async ({ userId, requestId = null, message, type = 'system' }) => {
  const notification = await Notification.create({
    userId,
    requestId,
    message,
    type,
  });

  // 1) Real-time in-app (web) notification
  const io = getIO();
  if (io) {
    io.to(`user:${userId.toString()}`).emit('notification:new', {
      _id: notification._id,
      userId: notification.userId,
      requestId: notification.requestId,
      message: notification.message,
      type: notification.type,
      readStatus: notification.readStatus,
      createdAt: notification.createdAt,
    });
  }

  // 2) Email + SMS. On Vercel the function is frozen once the response is sent,
  // so hand the work to waitUntil() so it can finish in the background.
  const job = deliverExternal(notification);
  try {
    const { waitUntil } = require('@vercel/functions');
    waitUntil(job);
  } catch {
    // Not on Vercel / package missing: plain fire-and-forget (local dev)
  }

  return notification;
};

const emitRequestUpdate = (userIds = [], payload = {}) => {
  const io = getIO();
  if (!io) return;

  const uniqueIds = [...new Set(userIds.filter(Boolean).map((id) => id.toString()))];
  uniqueIds.forEach((uid) => {
    io.to(`user:${uid}`).emit('request:updated', payload);
  });
};

module.exports = {
  createNotification,
  emitRequestUpdate,
};
