import mongoose from 'mongoose';
import OfflineAdmission from '../models/offlineAdmission.model.js';
import OfflineBodyMeasurement from '../models/offlineBodyMeasurement.model.js';
import { ApiError } from '../utils/errors.utils.js';

const escape = (value) => String(value).replace(/[.*+?^${}()|[\\]\\]/g, '\\const escape = (value) => String(value).replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&');');
const fields = ['age', 'height', 'weight', 'stomach', 'chest', 'biceps', 'back', 'legs', 'body_fat', 'muscle_mass'];
const limits = { age: 120, height: 300, weight: 500, stomach: 300, chest: 300, biceps: 150, back: 300, legs: 300, body_fat: 100, muscle_mass: 500 };

function buildData(data = {}) {
  const measurementDate = new Date(data.measurement_date || '');
  if (!data.measurement_date || Number.isNaN(measurementDate.getTime())) throw new ApiError(400, 'Select a valid measurement date');
  const result = { measurement_date: measurementDate, notes: String(data.notes || '').trim().slice(0, 2000) };
  for (const field of fields) {
    const raw = data[field];
    const value = raw === '' || raw === null || raw === undefined ? 0 : Number(raw);
    if (!Number.isFinite(value) || value < 0 || value > limits[field] || (field === 'age' && !Number.isInteger(value))) {
      throw new ApiError(400, `Invalid ${field.replaceAll('_', ' ')} value`);
    }
    result[field] = value;
  }
  if (!fields.some((field) => result[field] > 0)) throw new ApiError(400, 'Enter at least one measurement value');
  return result;
}

export async function listOfflineMeasurementMembers({ q = '', page = 1, limit = 10 } = {}) {
  const p = Math.max(1, Number(page) || 1);
  const l = [10, 20, 50].includes(Number(limit)) ? Number(limit) : 10;
  const term = String(q || '').trim().slice(0, 100);
  const filter = {};
  if (term) {
    const rx = new RegExp(escape(term), 'i');
    filter.$or = [{ full_name: rx }, { phone: rx }, { email: rx }, { member_id: rx }];
  }
  const [rows, total] = await Promise.all([
    OfflineAdmission.find(filter).select('member_id full_name phone email status admission_date start_date end_date').sort({ createdAt: -1 }).skip((p - 1) * l).limit(l).lean(),
    OfflineAdmission.countDocuments(filter),
  ]);
  return { rows, total, page: p, limit: l, pages: Math.ceil(total / l) };
}

export async function listOfflineMeasurements(admissionId, { page = 1, limit = 10 } = {}) {
  if (!mongoose.isValidObjectId(admissionId)) throw new ApiError(400, 'Invalid offline admission ID');
  const admission = await OfflineAdmission.findById(admissionId).select('member_id full_name phone email');
  if (!admission) throw new ApiError(404, 'Offline member not found');
  const p = Math.max(1, Number(page) || 1);
  const l = [10, 20, 50].includes(Number(limit)) ? Number(limit) : 10;
  const filter = { offline_admission_id: admissionId };
  const [rows, total] = await Promise.all([
    OfflineBodyMeasurement.find(filter).sort({ measurement_date: -1, createdAt: -1 }).skip((p - 1) * l).limit(l).lean(),
    OfflineBodyMeasurement.countDocuments(filter),
  ]);
  return { member: admission, rows, total, page: p, limit: l, pages: Math.ceil(total / l) };
}

export async function createOfflineMeasurement(admissionId, data, createdBy) {
  if (!mongoose.isValidObjectId(admissionId)) throw new ApiError(400, 'Invalid offline admission ID');
  const admission = await OfflineAdmission.findById(admissionId).select('_id');
  if (!admission) throw new ApiError(404, 'Offline member not found');
  return OfflineBodyMeasurement.create({ offline_admission_id: admissionId, created_by: createdBy, ...buildData(data) });
}

export async function updateOfflineMeasurement(admissionId, measurementId, data) {
  if (!mongoose.isValidObjectId(admissionId) || !mongoose.isValidObjectId(measurementId)) throw new ApiError(400, 'Invalid measurement ID');
  const updated = await OfflineBodyMeasurement.findOneAndUpdate(
    { _id: measurementId, offline_admission_id: admissionId },
    { $set: buildData(data) },
    { new: true, runValidators: true },
  );
  if (!updated) throw new ApiError(404, 'Offline measurement not found');
  return updated;
}

export async function deleteOfflineMeasurement(admissionId, measurementId) {
  if (!mongoose.isValidObjectId(admissionId) || !mongoose.isValidObjectId(measurementId)) throw new ApiError(400, 'Invalid measurement ID');
  const result = await OfflineBodyMeasurement.deleteOne({ _id: measurementId, offline_admission_id: admissionId });
  if (!result.deletedCount) throw new ApiError(404, 'Offline measurement not found');
  return { success: true, message: 'Offline measurement deleted successfully' };
}
