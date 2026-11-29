import * as service from '../services/offlineMembership.service.js';
import { collectOfflineAdmissionPayment } from '../services/offlineAdmission.service.js';
import OfflineMembership from '../models/offlineMembership.model.js';

export const listOfflineMembershipRenewals = async (req, res, next) => {
  try {
    const { q, status, payment_status, expiry, page, limit } = req.query;
    res.json(await service.listOfflineMembershipRenewals({
      q, status: status || 'all', paymentStatus: payment_status || 'all',
      expiry: expiry || 'all', page: Number(page) || 1, limit: Number(limit) || 10,
    }));
  } catch (error) { next(error); }
};

export const getOfflineMembershipRenewalDetails = async (req, res, next) => {
  try { res.json(await service.getOfflineMembershipRenewalDetails(req.params.id)); }
  catch (error) { next(error); }
};

export const renewOfflineMembership = async (req, res, next) => {
  try {
    const membership = await service.renewOfflineMembership(req.params.id, req.body, req.user._id);
    res.status(201).json({ membership, message: 'Offline membership renewed successfully' });
  } catch (error) { next(error); }
};

export const collectOfflineMembershipDue = async (req, res, next) => {
  try {
    const term = await OfflineMembership.findOne({ _id: req.params.membershipId, admission_id: req.params.id }).select('membership_type');
    if (!term) return res.status(404).json({ error: 'Offline membership term not found' });
    const membership = term.membership_type === 'initial'
      ? await collectOfflineAdmissionPayment(req.params.id, req.body, req.user._id)
      : await service.collectOfflineMembershipDue(req.params.id, req.params.membershipId, req.body, req.user._id);
    res.json({ membership, message: 'Offline membership payment recorded successfully' });
  } catch (error) { next(error); }
};
