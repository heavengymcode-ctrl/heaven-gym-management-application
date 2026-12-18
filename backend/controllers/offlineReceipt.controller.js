import { listOfflineReceipts as listReceipts } from '../services/offlineReceipt.service.js';

export const listOfflineReceipts = async (req, res, next) => {
  try {
    const { q, type, payment_status, page, limit } = req.query;
    res.json(await listReceipts({
      q,
      type: type || 'all',
      paymentStatus: payment_status || 'all',
      page: Number(page) || 1,
      limit: Number(limit) || 10,
    }));
  } catch (error) {
    next(error);
  }
};
