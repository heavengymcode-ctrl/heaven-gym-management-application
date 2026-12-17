import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema({
  receipt_no: { type: String, required: true },
  type: { type: String, enum: ['admission_advance', 'due_payment', 'renewal_advance', 'renewal_due_payment'], required: true },
  amount: { type: Number, required: true, min: 0.01 },
  method: { type: String, enum: ['cash', 'upi', 'card', 'bank_transfer', 'other'], required: true },
  received_at: { type: Date, default: Date.now },
  received_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  note: { type: String, default: '', maxlength: 500 },
});

const schema = new mongoose.Schema({
  admission_id: { type: mongoose.Schema.Types.ObjectId, ref: 'OfflineAdmission', required: true, index: true },
  member_id: { type: String, required: true, trim: true, index: true },
  plan_id: { type: mongoose.Schema.Types.ObjectId, ref: 'MembershipPlan', required: true },
  plan_name_snapshot: { type: String, required: true, trim: true },
  plan_price_snapshot: { type: Number, required: true, min: 0 },
  discount_amount: { type: Number, default: 0, min: 0 },
  final_amount: { type: Number, default: null, min: 0 },
  duration_days: { type: Number, required: true, min: 1 },
  membership_type: { type: String, enum: ['initial', 'renewal'], required: true, index: true },
  start_date: { type: Date, required: true, index: true },
  end_date: { type: Date, required: true, index: true },
  advance_paid: { type: Number, default: 0, min: 0 },
  total_paid: { type: Number, default: 0, min: 0 },
  amount_due: { type: Number, required: true, min: 0 },
  payment_status: { type: String, enum: ['due', 'partial', 'paid'], default: 'due', index: true },
  payment_method: { type: String, enum: ['cash', 'upi', 'card', 'bank_transfer', 'other'], default: 'cash' },
  payment_history: [paymentSchema],
  status: { type: String, enum: ['active', 'scheduled', 'expired'], default: 'active', index: true },
  created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

schema.index({ admission_id: 1, start_date: 1, createdAt: 1 });
schema.index({ admission_id: 1, end_date: -1 });
export default mongoose.model('OfflineMembership', schema);
