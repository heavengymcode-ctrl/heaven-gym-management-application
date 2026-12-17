import mongoose from 'mongoose';
import { randomBytes } from 'node:crypto';
import OfflineAdmission from '../models/offlineAdmission.model.js';
import OfflineMembership from '../models/offlineMembership.model.js';
import MembershipPlan from '../models/membershipPlan.model.js';
import { ApiError } from '../utils/errors.utils.js';

const escape = (v) => String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const receiptNo = () => `HG-REN-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`;
const money = (v) => Number(Number(v || 0).toFixed(2));
const addDays = (date, days) => { const d = new Date(date); d.setDate(d.getDate() + Number(days)); return d; };
const termStatus = (term, now) => new Date(term.start_date) > now ? 'scheduled' : new Date(term.end_date) < now ? 'expired' : 'active';

async function ensureInitialMembership(admission, createdBy = admission.created_by) {
  let initial = await OfflineMembership.findOne({ admission_id: admission._id, membership_type: 'initial' });
  if (initial) return initial;
  initial = await OfflineMembership.create({
    admission_id: admission._id,
    member_id: admission.member_id,
    plan_id: admission.plan_id,
    plan_name_snapshot: admission.plan_name_snapshot,
    plan_price_snapshot: admission.plan_price_snapshot,
    discount_amount: admission.discount_amount || 0,
    final_amount: admission.final_amount ?? Number(admission.plan_price_snapshot || 0),
    duration_days: admission.duration_days,
    membership_type: 'initial',
    start_date: admission.start_date,
    end_date: admission.end_date,
    advance_paid: admission.advance_paid || 0,
    total_paid: admission.total_paid ?? admission.advance_paid ?? 0,
    amount_due: admission.amount_due || 0,
    payment_status: admission.payment_status || 'due',
    payment_method: admission.payment_method || 'cash',
    payment_history: (admission.payment_history || []).map((p) => ({
      receipt_no: p.receipt_no,
      type: p.type,
      amount: p.amount,
      method: p.method,
      received_at: p.received_at,
      received_by: p.received_by || createdBy,
      note: p.note || '',
    })),
    status: termStatus(admission, new Date()),
    created_by: createdBy,
  });
  return initial;
}

function summarizeTerms(terms, admission, now) {
  const sorted = [...terms].sort((a, b) => new Date(a.start_date) - new Date(b.start_date) || new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
  const active = sorted.filter((t) => new Date(t.start_date) <= now && new Date(t.end_date) >= now);
  const future = sorted.filter((t) => new Date(t.start_date) > now);
  const past = sorted.filter((t) => new Date(t.end_date) < now);
  const current = active.at(-1) || past.at(-1) || future[0] || {
    _id: null, membership_type: 'initial', plan_name_snapshot: admission.plan_name_snapshot,
    plan_price_snapshot: admission.plan_price_snapshot, discount_amount: admission.discount_amount || 0, final_amount: admission.final_amount ?? Number(admission.plan_price_snapshot || 0), duration_days: admission.duration_days,
    start_date: admission.start_date, end_date: admission.end_date, advance_paid: admission.advance_paid,
    total_paid: admission.total_paid ?? admission.advance_paid, amount_due: admission.amount_due,
    payment_status: admission.payment_status, payment_history: admission.payment_history || [],
    status: termStatus(admission, now),
  };
  const upcoming = future.find((t) => String(t._id) !== String(current._id)) || null;
  const remaining = Math.max(0, Math.ceil((new Date(current.end_date) - now) / 86400000));
  return { current, upcoming, remaining_days: remaining, membership_status: termStatus(current, now), terms: sorted };
}

export async function listOfflineMembershipRenewals({ q = '', status = 'all', paymentStatus = 'all', expiry = 'all', page = 1, limit = 10 } = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = [10, 20, 50].includes(Number(limit)) ? Number(limit) : 10;
  const query = {};
  const term = String(q || '').trim().slice(0, 100);
  if (term) {
    const rx = new RegExp(escape(term), 'i');
    query.$or = [{ full_name: rx }, { phone: rx }, { email: rx }, { member_id: rx }];
  }
  const admissions = await OfflineAdmission.find(query).sort({ createdAt: -1 }).lean();
  if (!admissions.length) return { rows: [], total: 0, page: safePage, pages: 1, limit: safeLimit };
  const terms = await OfflineMembership.find({ admission_id: { $in: admissions.map((a) => a._id) } }).sort({ start_date: 1, createdAt: 1 }).lean();
  const grouped = new Map();
  for (const t of terms) {
    const key = String(t.admission_id);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(t);
  }
  const now = new Date();
  let rows = admissions.map((admission) => {
    const membership = summarizeTerms(grouped.get(String(admission._id)) || [], admission, now);
    return { ...admission, ...membership, contact_phone: admission.phone };
  });
  if (status === 'active' || status === 'expired' || status === 'scheduled') rows = rows.filter((r) => r.membership_status === status);
  if (status === 'expiring_7') rows = rows.filter((r) => r.membership_status === 'active' && r.remaining_days <= 7);
  if (status === 'expiring_30') rows = rows.filter((r) => r.membership_status === 'active' && r.remaining_days <= 30);
  if (['paid', 'partial', 'due'].includes(paymentStatus)) rows = rows.filter((r) => r.current.payment_status === paymentStatus);
  if (expiry === 'expired') rows = rows.filter((r) => r.membership_status === 'expired');
  if (expiry === 'today') rows = rows.filter((r) => r.membership_status === 'active' && r.remaining_days === 0);
  if (expiry === '7') rows = rows.filter((r) => r.membership_status === 'active' && r.remaining_days <= 7);
  if (expiry === '30') rows = rows.filter((r) => r.membership_status === 'active' && r.remaining_days <= 30);
  rows.sort((a, b) => {
    if (a.membership_status === 'active' && b.membership_status === 'active') return a.remaining_days - b.remaining_days;
    return new Date(a.current.end_date) - new Date(b.current.end_date);
  });
  const total = rows.length;
  const paged = rows.slice((safePage - 1) * safeLimit, safePage * safeLimit);
  return { rows: paged, total, page: safePage, pages: Math.max(1, Math.ceil(total / safeLimit)), limit: safeLimit };
}

export async function getOfflineMembershipRenewalDetails(admissionId) {
  if (!mongoose.isValidObjectId(admissionId)) throw new ApiError(400, 'Invalid offline admission ID');
  const admission = await OfflineAdmission.findById(admissionId).populate('created_by', 'full_name email').lean();
  if (!admission) throw new ApiError(404, 'Offline member not found');
  let terms = await OfflineMembership.find({ admission_id: admission._id }).populate('plan_id', 'name description price duration_days').populate('created_by', 'full_name').sort({ start_date: 1, createdAt: 1 }).lean();
  if (!terms.length) {
    const initial = await ensureInitialMembership(admission);
    terms = [initial.toObject ? initial.toObject() : initial];
  }
  const summary = summarizeTerms(terms, admission, new Date());
  return { admission, ...summary, terms };
}

export async function renewOfflineMembership(admissionId, data = {}, createdBy) {
  if (!mongoose.isValidObjectId(admissionId)) throw new ApiError(400, 'Invalid offline admission ID');
  const admission = await OfflineAdmission.findById(admissionId);
  if (!admission) throw new ApiError(404, 'Offline member not found');
  if (admission.status === 'inactive') throw new ApiError(400, 'Inactive offline member cannot be renewed. Reactivate the member first.');
  let terms = await OfflineMembership.find({ admission_id: admission._id }).sort({ start_date: 1, createdAt: 1 });
  if (!terms.length) terms = [await ensureInitialMembership(admission, createdBy)];
  const latest = [...terms].sort((a, b) => new Date(b.end_date) - new Date(a.end_date) || new Date(b.createdAt) - new Date(a.createdAt))[0];
  if (Number(latest.amount_due || 0) > 0) throw new ApiError(409, `Please collect the outstanding due of ₹${money(latest.amount_due)} before renewing this membership.`);
  if (!mongoose.isValidObjectId(data.plan_id)) throw new ApiError(400, 'Select a membership plan');
  const plan = await MembershipPlan.findOne({ _id: data.plan_id, is_active: true });
  if (!plan) throw new ApiError(404, 'Selected membership plan is not active');
  const now = new Date();
  if (plan.is_offer && ((plan.offer_start_date && new Date(plan.offer_start_date) > now) || (plan.offer_end_date && new Date(plan.offer_end_date) < now))) {
    throw new ApiError(400, 'Selected offer is not currently available');
  }
  const discount = data.discount_amount === '' || data.discount_amount == null ? 0 : Number(data.discount_amount);
  if (!Number.isFinite(discount) || discount < 0 || discount > Number(plan.price) || Math.round(discount * 100) !== discount * 100) {
    throw new ApiError(400, 'Discount must be between ₹0 and plan price with up to 2 decimal places');
  }
  const finalAmount = money(Number(plan.price) - discount);
  const advance = data.advance_paid === '' || data.advance_paid == null ? 0 : Number(data.advance_paid);
  if (!Number.isFinite(advance) || advance < 0 || advance > finalAmount || Math.round(advance * 100) !== advance * 100) {
    throw new ApiError(400, 'Advance must be between ₹0 and final membership amount after discount');
  }
  const method = data.payment_method || 'cash';
  if (!['cash', 'upi', 'card', 'bank_transfer', 'other'].includes(method)) throw new ApiError(400, 'Choose a valid payment method');
  const note = String(data.note || '').trim();
  if (note.length > 500) throw new ApiError(400, 'Renewal note cannot exceed 500 characters');
  const start = new Date(latest.end_date) >= now ? new Date(latest.end_date) : now;
  const end = addDays(start, Number(plan.duration_days));
  const due = money(finalAmount - advance);
  const paymentHistory = advance > 0 ? [{
    receipt_no: receiptNo(), type: 'renewal_advance', amount: advance, method, received_at: now, received_by: createdBy,
    note: note || 'Advance received during offline membership renewal',
  }] : [];
  const membership = await OfflineMembership.create({
    admission_id: admission._id, member_id: admission.member_id, plan_id: plan._id,
    plan_name_snapshot: plan.name, plan_price_snapshot: Number(plan.price), discount_amount: discount, final_amount: finalAmount, duration_days: Number(plan.duration_days),
    membership_type: 'renewal', start_date: start, end_date: end, advance_paid: advance, total_paid: advance,
    amount_due: due, payment_status: due === 0 ? 'paid' : advance > 0 ? 'partial' : 'due',
    payment_method: advance > 0 ? method : 'cash', payment_history: paymentHistory,
    status: start > now ? 'scheduled' : 'active', created_by: createdBy,
  });
  return membership;
}

export async function collectOfflineMembershipDue(admissionId, membershipId, data = {}, receivedBy) {
  if (!mongoose.isValidObjectId(admissionId) || !mongoose.isValidObjectId(membershipId)) throw new ApiError(400, 'Invalid offline membership ID');
  const admission = await OfflineAdmission.findById(admissionId).select('_id');
  if (!admission) throw new ApiError(404, 'Offline member not found');
  const amount = Number(data.amount), method = data.payment_method || 'cash', note = String(data.note || '').trim();
  if (!Number.isFinite(amount) || amount <= 0 || Math.round(amount * 100) !== amount * 100) throw new ApiError(400, 'Enter a valid payment amount with up to 2 decimal places');
  if (!['cash', 'upi', 'card', 'bank_transfer', 'other'].includes(method)) throw new ApiError(400, 'Choose a valid payment method');
  if (note.length > 500) throw new ApiError(400, 'Payment note cannot exceed 500 characters');
  const record = { receipt_no: receiptNo(), type: 'renewal_due_payment', amount, method, received_at: new Date(), received_by: receivedBy, note };
  const updated = await OfflineMembership.findOneAndUpdate({ _id: membershipId, admission_id: admissionId, amount_due: { $gte: amount } }, [{
    $set: {
      amount_due: { $subtract: ['$amount_due', amount] },
      total_paid: { $add: [{ $ifNull: ['$total_paid', '$advance_paid'] }, amount] },
      payment_history: { $concatArrays: [{ $ifNull: ['$payment_history', []] }, [{ $literal: record }]] },
      payment_method: method,
      payment_status: { $cond: [{ $eq: [{ $subtract: ['$amount_due', amount] }, 0] }, 'paid', 'partial'] },
    },
  }], { new: true });
  if (updated) return updated;
  const existing = await OfflineMembership.findOne({ _id: membershipId, admission_id: admissionId }).select('amount_due');
  if (!existing) throw new ApiError(404, 'Offline membership term not found');
  throw new ApiError(400, `Payment exceeds outstanding due of ₹${money(existing.amount_due)}`);
}
