import api from './apiClient';

export const offlineReceiptService = {
  list: (params = {}) => api.get('/offline-admissions/receipts', { params }).then((response) => response.data),
};
