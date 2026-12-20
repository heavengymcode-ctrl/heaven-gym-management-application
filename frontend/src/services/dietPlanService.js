import api from './apiClient';

const toFormData = (data) => {
  const form = new FormData();
  Object.entries(data).forEach(([key, value]) => {
    if (key === 'image') { if (value) form.append('image', value); }
    else if (key === 'meals') form.append('meals', JSON.stringify(value));
    else if (value !== undefined && value !== null) form.append(key, typeof value === 'boolean' ? String(value) : String(value));
  });
  return form;
};

export const dietPlanService = {
  getPublic: () => api.get('/diet-plans').then(r => r.data),
  getPublicBySlug: slug => api.get(`/diet-plans/${encodeURIComponent(slug)}`).then(r => r.data),
  getAdmin: () => api.get('/diet-plans/admin').then(r => r.data),
  create: data => api.post('/diet-plans', toFormData(data), { headers: { 'Content-Type': 'multipart/form-data' } }).then(r => r.data),
  update: (id, data) => api.put(`/diet-plans/${id}`, toFormData(data), { headers: { 'Content-Type': 'multipart/form-data' } }).then(r => r.data),
  delete: id => api.delete(`/diet-plans/${id}`).then(r => r.data),
};
