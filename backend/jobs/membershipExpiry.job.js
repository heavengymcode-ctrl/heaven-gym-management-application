import mongoose from 'mongoose';
import Membership from '../models/membership.model.js';
import OfflineAdmission from '../models/offlineAdmission.model.js';
import OfflineMembership from '../models/offlineMembership.model.js';
import Notification from '../models/notification.model.js';
import AppSettings from '../models/appSetting.model.js';
import { releaseExpiredOrderReservations } from '../services/order.service.js';

export async function activateScheduledMemberships() {
  const result = await Membership.updateMany(
    { status: 'scheduled', payment_status: 'paid', start_date: { $lte: new Date() }, end_date: { $gt: new Date() } },
    { $set: { status: 'active' } }
  );
  return { activated: result.modifiedCount || 0 };
}

export async function activateScheduledOfflineAdmissions() {
  const now = new Date();
  const scheduledMemberships = await OfflineMembership.find(
    {
      membership_type: 'initial',
      status: 'scheduled',
      start_date: { $lte: now },
      end_date: { $gt: now },
    },
    { _id: 1, admission_id: 1 }
  ).lean();

  if (scheduledMemberships.length === 0) {
    return { offlineAdmissionsActivated: 0 };
  }

  const membershipIds = scheduledMemberships.map((membership) => membership._id);
  const admissionIds = scheduledMemberships.map((membership) => membership.admission_id);

  const membershipResult = await OfflineMembership.updateMany(
    { _id: { $in: membershipIds }, status: 'scheduled' },
    { $set: { status: 'active' } }
  );

  await OfflineAdmission.updateMany(
    {
      _id: { $in: admissionIds },
      status: 'scheduled',
      start_date: { $lte: now },
      end_date: { $gt: now },
    },
    { $set: { status: 'active' } }
  );

  return { offlineAdmissionsActivated: membershipResult.modifiedCount || 0 };
}

export async function expireMemberships() {
  const now = new Date();
  // Scheduled renewals must not remain stuck as "scheduled" if the worker
  // was offline when their membership period ended.
  const result = await Membership.updateMany(
    { status: { $in: ['active', 'scheduled'] }, end_date: { $lte: now } },
    { $set: { status: 'expired' } }
  );
  return { expired: result.modifiedCount || 0 };
}

export async function expireOfflineAdmissions() {
  const now = new Date();
  const expiredInitials = await OfflineMembership.find(
    { membership_type: 'initial', status: { $in: ['active', 'scheduled'] }, end_date: { $lte: now } },
    { _id: 1, admission_id: 1 }
  ).lean();
  if (expiredInitials.length === 0) return { offlineAdmissionsExpired: 0 };
  const membershipIds = expiredInitials.map((membership) => membership._id);
  const admissionIds = expiredInitials.map((membership) => membership.admission_id);
  const membershipResult = await OfflineMembership.updateMany(
    { _id: { $in: membershipIds }, status: { $in: ['active', 'scheduled'] } },
    { $set: { status: 'expired' } }
  );
  await OfflineAdmission.updateMany(
    { _id: { $in: admissionIds }, status: { $in: ['active', 'scheduled'] }, end_date: { $lte: now } },
    { $set: { status: 'expired' } }
  );
  return { offlineAdmissionsExpired: membershipResult.modifiedCount || 0 };
}

export async function sendExpiryReminders() {
  const now = new Date();
  const twoDaysFromNow = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);
  const expiringSoon = await Membership.find({ status: 'active', end_date: { $gte: now, $lte: twoDaysFromNow } }).populate({ path: 'user_id', select: 'full_name' });
  const userIds = expiringSoon.filter((membership) => membership.user_id).map((membership) => membership.user_id._id);
  const settings = await AppSettings.find({ user_id: { $in: userIds } }).select('user_id notify_membership').lean();
  const disabledUsers = new Set(settings.filter((item) => item.notify_membership === false).map((item) => String(item.user_id)));
  let notified = 0;
  for (const membership of expiringSoon) {
    if (!membership.user_id || disabledUsers.has(String(membership.user_id._id))) continue;
    const existing = await Notification.findOne({ user_id: membership.user_id._id, related_id: membership._id, related_type: 'membership_expiry' });
    if (existing) continue;
    try {
      await Notification.create({
        user_id: membership.user_id._id,
        title: 'Membership expiring soon',
        message: `Your ${membership.plan_name_snapshot} membership expires on ${new Date(membership.end_date).toLocaleDateString('en-IN')}. Renew now to keep training.`,
        type: 'membership_expiry',
        related_id: membership._id,
        related_type: 'membership_expiry',
      });
      notified += 1;
    } catch (error) {
      // A scheduled run and the in-process worker can overlap. The unique
      // reminder index makes the losing duplicate harmless.
      if (error?.code !== 11000) throw error;
    }
  }
  return { notified };
}

export async function runMembershipExpiry() {
  const activated = await activateScheduledMemberships();
  const offlineActivated = await activateScheduledOfflineAdmissions();
  const expired = await expireMemberships();
  const offlineExpired = await expireOfflineAdmissions();
  const reminders = await sendExpiryReminders();
  const orders = await releaseExpiredOrderReservations();
  return { ...activated, ...offlineActivated, ...expired, ...offlineExpired, ...reminders, ...orders };
}

export function startMembershipExpiryJob() {
  if (process.env.DISABLE_IN_PROCESS_JOBS === 'true') return null;
  const interval = setInterval(() => {
    if (mongoose.connection.readyState === 1) runMembershipExpiry().catch(() => {});
  }, 60 * 60 * 1000);
  return interval;
}
