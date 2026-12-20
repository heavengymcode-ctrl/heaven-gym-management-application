import mongoose from 'mongoose';
import DietPlan from '../models/dietPlan.model.js';
import { ApiError } from '../utils/errors.utils.js';

const slugify = value => String(value || '').trim().toLowerCase().normalize('NFKD').replace(/[\\u0300-\\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const asBool = value => value === true || value === 'true';
const types = ['balanced', 'vegetarian', 'non_vegetarian', 'vegan', 'other'];

function normalize(body = {}) {
  let meals = body.meals;
  if (typeof meals === 'string') { try { meals = JSON.parse(meals); } catch { throw new ApiError(400, 'Meal schedule is invalid'); } }
  if (!Array.isArray(meals)) throw new ApiError(400, 'Add at least one meal');
  const title = String(body.title || '').trim();
  if (!title) throw new ApiError(400, 'Diet plan title is required');
  const diet_type = String(body.diet_type || 'balanced');
  if (!types.includes(diet_type)) throw new ApiError(400, 'Choose a valid diet type');
  const duration_days = Number(body.duration_days);
  if (!Number.isInteger(duration_days) || duration_days < 1 || duration_days > 90) throw new ApiError(400, 'Duration must be between 1 and 90 days');
  const normalizedMeals = meals.map(meal => ({
    name: String(meal.name || '').trim(),
    time: String(meal.time || '').trim(),
    foods: Array.isArray(meal.foods) ? meal.foods.map(x => String(x).trim()).filter(Boolean).slice(0, 20) : String(meal.foods || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 20),
    notes: String(meal.notes || '').trim(),
  }));
  if (!normalizedMeals.length || normalizedMeals.some(m => !m.name || !m.foods.length)) throw new ApiError(400, 'Each meal needs a name and at least one food item');
  return {
    title, slug: slugify(body.slug || title), diet_type,
    description: String(body.description || '').trim(),
    duration_days, meals: normalizedMeals,
    additional_notes: String(body.additional_notes || '').trim(),
    reviewed_by: String(body.reviewed_by || '').trim(),
    is_published: asBool(body.is_published),
    display_order: Number(body.display_order || 0),
  };
}

export async function listDietPlans({ admin = false } = {}) {
  const filter = admin ? {} : { is_published: true };
  return DietPlan.find(filter).sort({ display_order: 1, createdAt: -1 }).lean();
}
export async function getDietPlan(idOrSlug, admin = false) {
  const query = mongoose.isValidObjectId(idOrSlug) ? { _id: idOrSlug } : { slug: idOrSlug };
  if (!admin) query.is_published = true;
  const plan = await DietPlan.findOne(query).lean();
  if (!plan) throw new ApiError(404, 'Diet plan not found');
  return plan;
}
export async function createDietPlan(body, image, user) {
  const data = normalize(body);
  if (!data.slug) throw new ApiError(400, 'Enter a valid diet plan title');
  if (image) data.cover_image = { url: image.secure_url, public_id: image.public_id };
  try { return await DietPlan.create({ ...data, created_by: user }); }
  catch (error) { if (error.code === 11000) throw new ApiError(409, 'A diet plan with this title already exists'); throw error; }
}
export async function updateDietPlan(id, body, image) {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'Diet plan not found');
  const plan = await DietPlan.findById(id);
  if (!plan) throw new ApiError(404, 'Diet plan not found');
  const data = normalize({ ...plan.toObject(), ...body, meals: body.meals ?? plan.meals });
  if (image) data.cover_image = { url: image.secure_url, public_id: image.public_id };
  else data.cover_image = plan.cover_image;
  try { Object.assign(plan, data); await plan.save(); return plan; }
  catch (error) { if (error.code === 11000) throw new ApiError(409, 'A diet plan with this title already exists'); throw error; }
}
export async function deleteDietPlan(id) {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'Diet plan not found');
  const plan = await DietPlan.findByIdAndDelete(id);
  if (!plan) throw new ApiError(404, 'Diet plan not found');
  return plan;
}
