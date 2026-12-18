import api from './apiClient';

export const offlineBodyMeasurementService = {
  listMembers: (params = {}) => api.get('/offline-admissions/body-measurements/members', { params }).then((r) => r.data),
  list: (admissionId, params = {}) => api.get(`/offline-admissions/${admissionId}/body-measurements`, { params }).then((r) => r.data),
  create: (admissionId, data) => api.post(`/offline-admissions/${admissionId}/body-measurements`, data).then((r) => r.data),
  update: (admissionId, measurementId, data) => api.put(`/offline-admissions/${admissionId}/body-measurements/${measurementId}`, data).then((r) => r.data),
  remove: (admissionId, measurementId) => api.delete(`/offline-admissions/${admissionId}/body-measurements/${measurementId}`).then((r) => r.data),
};
