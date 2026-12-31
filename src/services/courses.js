import { api } from './api';
import { normalizePage, readAllPages } from './pagination';

async function list({ page = 1, size = 1000, ...filters }, signal) {
  const body = await api.get('/courses', { params: { page, size, ...filters }, signal });
  return normalizePage(body, { page, size });
}

export const courses = {
  list,
  all: (signal) => readAllPages((page) => list({ page }, signal), 'data'),
  forClass: (classId, signal) => readAllPages((page) => list({ classId, page }, signal), 'data'),
  get: (id, signal) => api.get(`/courses/${id}`, { signal }),
  create: (body) => api.post('/courses', body),
  update: (id, body) => api.patch(`/courses/${id}`, body),
  remove: (id) => api.delete(`/courses/${id}`),
};
