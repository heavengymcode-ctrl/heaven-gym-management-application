import * as service from '../services/dietPlan.service.js';
import { uploadToCloudinary, deleteFromCloudinary } from '../utils/cloudinaryUpload.utils.js';

export const listPublic = async (req, res, next) => { try { res.json(await service.listDietPlans()); } catch (e) { next(e); } };
export const getPublic = async (req, res, next) => { try { res.json(await service.getDietPlan(req.params.slug)); } catch (e) { next(e); } };
export const listAdmin = async (req, res, next) => { try { res.json(await service.listDietPlans({ admin: true })); } catch (e) { next(e); } };
export const getAdmin = async (req, res, next) => { try { res.json(await service.getDietPlan(req.params.id, true)); } catch (e) { next(e); } };
export const create = async (req, res, next) => {
  let image;
  try { if (req.file) image = await uploadToCloudinary(req.file.buffer, 'heaven-gym/diet-plans'); res.status(201).json(await service.createDietPlan(req.body, image, req.user._id)); }
  catch (e) { if (image?.public_id) await deleteFromCloudinary(image.public_id).catch(() => {}); next(e); }
};
export const update = async (req, res, next) => {
  let image;
  try {
    if (req.file) image = await uploadToCloudinary(req.file.buffer, 'heaven-gym/diet-plans');
    const current = await service.getDietPlan(req.params.id, true);
    const updated = await service.updateDietPlan(req.params.id, req.body, image);
    if (image && current.cover_image?.public_id) await deleteFromCloudinary(current.cover_image.public_id).catch(() => {});
    res.json(updated);
  } catch (e) { if (image?.public_id) await deleteFromCloudinary(image.public_id).catch(() => {}); next(e); }
};
export const remove = async (req, res, next) => {
  try { const plan = await service.deleteDietPlan(req.params.id); if (plan.cover_image?.public_id) await deleteFromCloudinary(plan.cover_image.public_id).catch(() => {}); res.json({ message: 'Diet plan deleted' }); }
  catch (e) { next(e); }
};
