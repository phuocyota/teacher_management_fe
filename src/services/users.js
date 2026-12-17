import { api } from './api';
import { normalizePage, readAllPages } from './pagination';

async function list({ page = 1, limit = 20, ...filters } = {}, signal) {
  const body = await api.get('/users', { params: { page, limit, ...filters }, signal });
  return normalizePage(body, { page, size: limit, rowsKey: 'items' });
}

export const users = {
  list,
  all: (filters, signal) => readAllPages((page) => list({ ...filters, page, limit: 1000 }, signal), 'items'),
  get: (id, signal) => api.get(`/users/${id}`, { signal }),
  create: (body) => api.post('/users', body),
  update: (id, body) => api.put(`/users/${id}`, body),
  resetPassword: (id, newPassword) => api.patch(`/users/${id}/reset-password`, { newPassword }),
  remove: (id) => api.delete(`/users/${id}`),
};
