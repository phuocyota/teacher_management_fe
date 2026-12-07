import { api } from './api';
import { normalizePage, readAllPages } from './pagination';

async function list({ page = 1, size = 1000, ...filters }, signal) {
  const body = await api.get('/lecture', { params: { page, size, ...filters }, signal });
  return normalizePage(body, { page, size });
}

export const lectures = {
  list,
  all: (filters, signal) => readAllPages((page) => list({ ...filters, page }, signal), 'data'),
  get: (id, signal) => api.get(`/lecture/${id}`, { signal }),
  create: (body) => api.post('/lecture', body),
  update: (id, body) => api.put(`/lecture/${id}`, body),
  remove: (id) => api.delete(`/lecture/${id}`),
  assignUsers: (userIds, lectureIds) => api.post('/lecture/user/bulk', { userIds, lectureIds }),
  assignGroups: (groupIds, lectureIds) => api.post('/lecture/group/bulk', { groupIds, lectureIds }),
};
