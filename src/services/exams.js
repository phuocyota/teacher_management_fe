import { api } from './api';
import { downloadExcel } from './download';
import { normalizePage, readAllPages } from './pagination';

async function list(path, params, page, signal) {
  const body = await api.get(path, { params, signal });
  if (!Array.isArray(body?.data)) throw new Error('Dữ liệu phân trang từ máy chủ không hợp lệ.');
  return normalizePage(body, { page, size: 100 });
}

const bankPath = (id) => `/question-bank/${encodeURIComponent(id)}`;
const questionPath = (id) => `/question/${encodeURIComponent(id)}`;
const examPath = (id) => `/exam-set/${encodeURIComponent(id)}`;

export const schoolYears = {
  all: (signal) => readAllPages((page) => list('/school-year', { page, size: 100 }, page, signal), 'data'),
  create: ({ code, name }) => api.post('/school-year', { code, name }),
  remove: (id) => api.delete(`/school-year/${encodeURIComponent(id)}`),
};

export const exams = {
  grades: (signal) => readAllPages((page) => list('/grade', {
    isGetAllDetail: true, page: page > 1 ? page : undefined,
  }, page, signal), 'data'),
  all: (signal) => readAllPages((page) => list('/exam-set', { page, size: 100 }, page, signal), 'data'),
  detail: (id, signal) => api.get(examPath(id), { signal }),
  updateSchoolYear: (id, schoolYearId) => api.patch(examPath(id), { schoolYearId }),
  exportExcel: (schoolYearId) => downloadExcel('/exam-set/export-excel', 'danh-sach-de-thi.xlsx',
    schoolYearId ? { schoolYearId } : undefined),
  questions: (id, signal) => api.get(`${bankPath(id)}/questions`, { signal }),
  updateDifficulty: (id, difficulty) => api.patch(questionPath(id), { difficulty }),
  updateQuestionText: (id, content) => api.patch(questionPath(id), { content }),
  updateAnswerText: (id, content) => api.patch(`/answer/${encodeURIComponent(id)}`, { content }),
  removeResource: (id) => api.delete(`${bankPath(id)}/resource`),
  importPdf: (id, file, replace) => {
    const form = new FormData();
    form.append('file', file);
    return api.post(`${bankPath(id)}/${replace ? 'import-pdf-replace' : 'import-pdf'}`, form, { timeout: 300000 });
  },
};
