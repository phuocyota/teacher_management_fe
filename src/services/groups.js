import { api } from './api';

export const groups = {
  list: (signal) => api.get('/groups', { signal }),
  create: (body) => api.post('/groups', body),
  update: (id, body) => api.put(`/groups/${id}`, body),
  remove: (id) => api.delete(`/groups/${id}`),
};
