import api from './apiClient';

export const offlineReceiptService = {
  list: (params = {}) => api.get('/offline-admissions/receipts', { params }).then((response) => response.data),
  listMembers: (params = {}) => api.get('/offline-admissions/receipts/members', { params }).then((response) => response.data),
  getMemberHistory: (admissionId) => api.get(`/offline-admissions/receipts/${admissionId}`).then((response) => response.data),
};
