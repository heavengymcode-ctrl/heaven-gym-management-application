import OfflineAdmission from '../models/offlineAdmission.model.js';
import OfflineMembership from '../models/offlineMembership.model.js';

const escape = (value) => String(value).replace(/[.*+?^$()|[\]\\]/g, '\\$&');

function receiptNumber(term) {
  const suffix = String(term._id).slice(-8).toUpperCase();
  return term.membership_type === 'initial'
    ? `HG-ADM-${String(term.member_id || '').replace(/[^a-z0-9]/gi, '').toUpperCase()}`
    : `HG-REN-${suffix}`;
}

async function ensureLegacyAdmissionTerms(admissions) {
  if (!admissions.length) return;

  const ids = admissions.map((item) => item._id);
  const existing = await OfflineMembership.find({
    admission_id: { $in: ids },
    membership_type: 'initial',
  }).select('admission_id').lean();

  const existingIds = new Set(existing.map((item) => String(item.admission_id)));
  const missing = admissions.filter((item) => !existingIds.has(String(item._id)));

  // Create legacy initial terms one at a time. This avoids a large bulkWrite
  // and lets Mongoose apply schema defaults and timestamp handling normally.
  for (const admission of missing) {
    const paymentHistory = (admission.payment_history || [])
      .filter((payment) => Number(payment.amount) > 0)
      .map((payment) => ({
        receipt_no: payment.receipt_no || `HG-LEGACY-${String(admission._id).slice(-8).toUpperCase()}`,
        type: ['admission_advance', 'due_payment', 'renewal_advance', 'renewal_due_payment'].includes(payment.type)
          ? payment.type
          : 'due_payment',
        amount: Number(payment.amount),
        method: ['cash', 'upi', 'card', 'bank_transfer', 'other'].includes(payment.method)
          ? payment.method
          : 'cash',
        received_at: payment.received_at || admission.admission_date || admission.createdAt || new Date(),
        received_by: payment.received_by || admission.created_by,
        note: payment.note || '',
      }))
      .filter((payment) => payment.received_by);

    await OfflineMembership.create({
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
      payment_status: ['paid', 'partial', 'due'].includes(admission.payment_status)
        ? admission.payment_status
        : 'due',
      payment_method: ['cash', 'upi', 'card', 'bank_transfer', 'other'].includes(admission.payment_method)
        ? admission.payment_method
        : 'cash',
      payment_history: paymentHistory,
      status: admission.status === 'inactive' ? 'expired' : admission.status || 'active',
      created_by: admission.created_by,
    });
  }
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
    const rx = new RegExp(escape(term), 'i');
    admissionFilter.$or = [
      { full_name: rx },
      { phone: rx },
      { email: rx },
      { member_id: rx },
    ];
  }

  const admissions = await OfflineAdmission.find(admissionFilter).lean();
  await ensureLegacyAdmissionTerms(admissions);
  const admissionIds = admissions.map((item) => item._id);
  const filter = { admission_id: { $in: admissionIds } };
  if (type === 'admission') filter.membership_type = 'initial';
  if (type === 'renewal') filter.membership_type = 'renewal';
  if (['paid', 'partial', 'due'].includes(paymentStatus)) filter.payment_status = paymentStatus;

  const [rows, total] = await Promise.all([
    OfflineMembership.find(filter)
      .populate('admission_id', 'member_id full_name phone email address admission_date')
      .populate('created_by', 'full_name')
      .sort({ createdAt: -1, _id: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .lean(),
    OfflineMembership.countDocuments(filter),
  ]);

  return {
    rows: rows.map((item) => ({
      ...item,
      receipt_no: receiptNumber(item),
      admission: item.admission_id,
      admission_id: item.admission_id?._id || item.admission_id,
      receipt_date: item.createdAt || item.start_date,
    })),
    total,
    page: safePage,
    limit: safeLimit,
    pages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}
