import mongoose from 'mongoose';

const mealSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  time: { type: String, default: '', trim: true, maxlength: 40 },
  foods: { type: [String], default: [] },
  notes: { type: String, default: '', trim: true, maxlength: 500 },
}, { _id: true });

const dietPlanSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, unique: true, index: true },
  diet_type: { type: String, enum: ['balanced', 'vegetarian', 'non_vegetarian', 'vegan', 'other'], required: true },
  description: { type: String, default: '', trim: true, maxlength: 1200 },
  duration_days: { type: Number, required: true, min: 1, max: 90 },
  cover_image: { url: { type: String, default: '' }, public_id: { type: String, default: '' } },
  meals: { type: [mealSchema], validate: v => v.length > 0 },
  additional_notes: { type: String, default: '', trim: true, maxlength: 2000 },
  reviewed_by: { type: String, default: '', trim: true, maxlength: 120 },
  is_published: { type: Boolean, default: false, index: true },
  display_order: { type: Number, default: 0 },
  created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

dietPlanSchema.index({ is_published: 1, display_order: 1, createdAt: -1 });
export default mongoose.model('DietPlan', dietPlanSchema);
