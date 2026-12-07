import { api } from './api';

export const classes = {
  list: (signal) => api.get('/classes', { signal }),
  get: (id, signal) => api.get(`/classes/${id}`, { signal }),
  create: (body) => api.post('/classes', body),
  update: (id, body) => api.patch(`/classes/${id}`, body),
  remove: (id) => api.delete(`/classes/${id}`),
};
