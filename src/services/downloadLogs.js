import { api } from './api';
import { normalizePage } from './pagination';

async function list({ page = 1, size = 20, ...filters } = {}, signal) {
  const body = await api.get('/lecture/download-log', { params: { page, size, ...filters }, signal });
  return normalizePage(body, { page, size });
}

export const downloadLogs = { list };
