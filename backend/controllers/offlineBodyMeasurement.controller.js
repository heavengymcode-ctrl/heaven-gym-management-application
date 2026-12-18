import * as service from '../services/offlineBodyMeasurement.service.js';

export const listMembers = async (req, res, next) => {
  try { res.json(await service.listOfflineMeasurementMembers(req.query)); } catch (error) { next(error); }
};
export const listMeasurements = async (req, res, next) => {
  try { res.json(await service.listOfflineMeasurements(req.params.admissionId, req.query)); } catch (error) { next(error); }
};
export const createMeasurement = async (req, res, next) => {
  try { res.status(201).json(await service.createOfflineMeasurement(req.params.admissionId, req.body, req.user._id)); } catch (error) { next(error); }
};
export const updateMeasurement = async (req, res, next) => {
  try { res.json(await service.updateOfflineMeasurement(req.params.admissionId, req.params.measurementId, req.body)); } catch (error) { next(error); }
};
export const deleteMeasurement = async (req, res, next) => {
  try { res.json(await service.deleteOfflineMeasurement(req.params.admissionId, req.params.measurementId)); } catch (error) { next(error); }
};
