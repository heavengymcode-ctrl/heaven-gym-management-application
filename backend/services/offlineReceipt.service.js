import OfflineAdmission from '../models/offlineAdmission.model.js';
import OfflineMembership from '../models/offlineMembership.model.js';
import { ApiError } from '../utils/errors.utils.js';

const escape = (value) => String(value).replace(/[.*+?^$()|[\]\\]/g, '\\$&');

function receiptNumber(term) {
  const suffix = String(term._id).slice(-8).toUpperCase();
  return term.membership_type === 'initial'
    ? `HG-ADM-${String(term.member_id || '').replace(/[^a-z0-9]/gi, '').toUpperCase()}`
    : `HG-REN-${suffix}`;
}

async function getLegacyAdmissionReceipts(admissions) {
  if (!admissions.length) return [];

  const existing = await OfflineMembership.find({
    admission_id: { $in: admissions.map((item) => item._id) },
    membership_type: 'initial',
  }).select('admission_id').lean();

  const existingIds = new Set(existing.map((item) => String(item.admission_id)));

  // Older admissions without a separate membership document are represented
  // as read-only receipt rows. A GET request must never mutate billing records.
  return admissions
    .filter((admission) => !existingIds.has(String(admission._id)))
    .map((admission) => ({
      _id: `legacy-${admission._id}`,
      admission_id: admission._id,
      admission,
      member_id: admission.member_id,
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
      payment_history: admission.payment_history || [],
      status: admission.status === 'inactive' ? 'expired' : admission.status || 'active',
      createdAt: admission.createdAt || admission.admission_date || new Date(),
      receipt_no: `HG-ADM-${String(admission.member_id || '').replace(/[^a-z0-9]/gi, '').toUpperCase()}`,
      receipt_date: admission.createdAt || admission.admission_date || admission.start_date,
    }));
}

export async function listOfflineReceipts({
  q = '',
  type = 'all',
  paymentStatus = 'all',
  page = 1,
  limit = 10,
} = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = [10, 20, 50].includes(Number(limit)) ? Number(limit) : 10;
  const term = String(q || '').trim().slice(0, 100);
  const admissionFilter = {};

  if (term) {
    const escapedTerm = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx = new RegExp(escapedTerm, 'i');
    admissionFilter.$or = [
      { full_name: rx },
      { phone: rx },
      { email: rx },
      { member_id: rx },
    ];
  }

  const admissions = await OfflineAdmission.find(admissionFilter).lean();
  const admissionIds = admissions.map((item) => item._id);
  const filter = { admission_id: { $in: admissionIds } };
  if (type === 'admission') filter.membership_type = 'initial';
  if (type === 'renewal') filter.membership_type = 'renewal';
  if (['paid', 'partial', 'due'].includes(paymentStatus)) filter.payment_status = paymentStatus;

  const [membershipRows, legacyRows] = await Promise.all([
    OfflineMembership.find(filter)
      .populate('admission_id', 'member_id full_name phone email address admission_date')
      .populate('created_by', 'full_name')
      .sort({ createdAt: -1, _id: -1 })
      .lean(),
    type === 'renewal' ? Promise.resolve([]) : getLegacyAdmissionReceipts(admissions),
  ]);

  const rows = [
    ...membershipRows.map((item) => ({
      ...item,
      receipt_no: receiptNumber(item),
      admission: item.admission_id,
      admission_id: item.admission_id?._id || item.admission_id,
      receipt_date: item.createdAt || item.start_date,
    })),
    ...legacyRows.filter((item) => (
      (type === 'all' || type === 'admission')
      && (paymentStatus === 'all' || item.payment_status === paymentStatus)
    )),
  ].sort((left, right) => (
    new Date(right.receipt_date || right.createdAt || 0) - new Date(left.receipt_date || left.createdAt || 0)
    || String(right._id).localeCompare(String(left._id))
  ));

  const total = rows.length;
  const start = (safePage - 1) * safeLimit;
  return {
    rows: rows.slice(start, start + safeLimit),
    total,
    page: safePage,
    limit: safeLimit,
    pages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}


export async function listOfflineReceiptMembers({ q = '', page = 1, limit = 10 } = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = [10, 20, 50].includes(Number(limit)) ? Number(limit) : 10;
  const term = String(q || '').trim().slice(0, 100);
  const filter = {};
  if (term) {
    const escapedTerm = term.replace(/[.*+?^${}()|[\\]\\]/g, '\\const escapedTerm = term.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&');');
    const rx = new RegExp(escapedTerm, 'i');
    filter.$or = [
      { full_name: rx },
      { phone: rx },
      { email: rx },
      { member_id: rx },
    ];
  }

  const [rows, total] = await Promise.all([
    OfflineAdmission.find(filter)
      .select('member_id full_name phone email status admission_date start_date end_date createdAt')
      .sort({ createdAt: -1, _id: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .lean(),
    OfflineAdmission.countDocuments(filter),
  ]);

  return {
    rows,
    total,
    page: safePage,
    limit: safeLimit,
    pages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function getOfflineMemberReceiptHistory(admissionId) {
  const admission = await OfflineAdmission.findById(admissionId).lean();
  if (!admission) throw new ApiError(404, 'Offline member not found');

  const memberships = await OfflineMembership.find({ admission_id: admission._id })
    .populate('created_by', 'full_name')
    .sort({ start_date: 1, createdAt: 1, _id: 1 })
    .lean();

  const hasInitial = memberships.some((item) => item.membership_type === 'initial');
  const history = memberships.map((item) => ({
    ...item,
    receipt_no: receiptNumber(item),
    admission,
    receipt_date: item.createdAt || item.start_date,
    payment_history: [...(item.payment_history || [])].sort(
      (a, b) => new Date(a.received_at || 0) - new Date(b.received_at || 0),
    ),
  }));

  if (!hasInitial) {
    const legacyRows = await getLegacyAdmissionReceipts([admission]);
    history.unshift(...legacyRows);
  }

  history.sort((a, b) => (
    new Date(a.receipt_date || a.createdAt || a.start_date || 0)
      - new Date(b.receipt_date || b.createdAt || b.start_date || 0)
    || String(a._id).localeCompare(String(b._id))
  ));

  return { member: admission, rows: history, total: history.length };
}
