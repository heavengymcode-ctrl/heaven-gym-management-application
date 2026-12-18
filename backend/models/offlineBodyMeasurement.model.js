import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  offline_admission_id: { type: mongoose.Schema.Types.ObjectId, ref: 'OfflineAdmission', required: true, index: true },
  age: { type: Number, default: 0, min: 0 },
  height: { type: Number, default: 0, min: 0 },
  weight: { type: Number, default: 0, min: 0 },
  stomach: { type: Number, default: 0, min: 0 },
  chest: { type: Number, default: 0, min: 0 },
  biceps: { type: Number, default: 0, min: 0 },
  back: { type: Number, default: 0, min: 0 },
  legs: { type: Number, default: 0, min: 0 },
  body_fat: { type: Number, default: 0, min: 0 },
  muscle_mass: { type: Number, default: 0, min: 0 },
  notes: { type: String, default: '', maxlength: 2000 },
  measurement_date: { type: Date, required: true, index: true },
  created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

schema.index({ offline_admission_id: 1, measurement_date: -1 });
export default mongoose.model('OfflineBodyMeasurement', schema);
