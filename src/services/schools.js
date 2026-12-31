import { api } from './api';
import { downloadFile } from './download';
import { normalizePage, readAllPages } from './pagination';

async function list(path, params, signal) {
  const body = await api.get(path, { params, signal });
  if (!Array.isArray(body?.data)) throw new Error('Dữ liệu phân trang từ máy chủ không hợp lệ.');
  return normalizePage(body, params);
}

function directory(path) {
  const item = (id) => `${path}/${encodeURIComponent(id)}`;
  return {
    list: ({ page, size = 10, search, zoneId }, signal) =>
      list(path, { page, size, search: search || undefined, zoneId: zoneId || undefined }, signal),
    create: (values) => api.post(path, values),
    update: (id, values) => api.patch(item(id), values),
    remove: (id) => api.delete(item(id)),
  };
}

export const zones = directory('/zone');
export const schools = directory('/school');

export function schoolStudents(id, { page, size, search, studentGroupId }, signal) {
  return list(`/school/${encodeURIComponent(id)}/students`, {
    page, size, search: search || undefined, studentGroupId: studentGroupId || undefined,
  }, signal);
}

export async function schoolScores(id, { page, limit, groupId, fromDate, toDate }, signal) {
  const params = {
    schoolId: id, page, limit, ...(groupId && { groupId }), ...(fromDate && { fromDate }), ...(toDate && { toDate }),
  };
  const body = await api.get('/report/attempt/student', { params, signal });
  if (!Array.isArray(body?.attempts) || !body.summary) {
    throw new Error('Dữ liệu điểm thi từ máy chủ không hợp lệ.');
  }
  const result = normalizePage(body, { rowsKey: 'attempts', page, size: limit });
  return {
    ...result,
    summary: body.summary,
    attempts: result.attempts.map((row) => ({ ...row, id: row.attemptId })),
  };
}

export async function attemptReview(attemptId, signal) {
  const body = await api.get(`/attempt/${encodeURIComponent(attemptId)}/review`, { signal });
  if (!Array.isArray(body?.questions)) throw new Error('Dữ liệu bài làm từ máy chủ không hợp lệ.');
  return body;
}

export const exportStudentAccounts = (id) =>
  downloadFile(`/school/${encodeURIComponent(id)}/export-student-accounts`, 'tai-khoan-hoc-sinh.xlsx');

export function exportAttemptPdf({ attemptId, studentCode, studentName, questionBankName, examSetName }) {
  const name = `bai-thi-${studentCode || studentName}-${questionBankName || examSetName}.pdf`.replace(/[/\\:*?"<>|]/g, '-');
  return downloadFile(`/attempt/${encodeURIComponent(attemptId)}/export-pdf`, name, undefined, { preferServerName: false });
}

export async function schoolOptions(signal) {
  const rows = await readAllPages((page) => schools.list({ page, size: 100 }, signal), 'data');
  return rows.sort((first, second) => first.name.localeCompare(second.name, 'vi'));
}

export async function zoneOptions(signal) {
  const rows = await readAllPages((page) => zones.list({ page, size: 100 }, signal), 'data');
  return rows.sort((first, second) => first.name.localeCompare(second.name, 'vi'));
}

export const subjectOptions = (signal) =>
  readAllPages((page) => list('/subject', { page, size: 100 }, signal), 'data');

export async function schoolClasses(schoolId, signal) {
  const rows = await api.get('/student-group/subjects', { params: { schoolId }, signal });
  if (!Array.isArray(rows) || rows.some((row) => !Array.isArray(row?.subjects))) {
    throw new Error('Dữ liệu danh sách lớp từ máy chủ không hợp lệ.');
  }
  return rows;
}

export async function updateClassSubjects(id, subjectIds) {
  const row = await api.put(`/student-group/${encodeURIComponent(id)}/subjects`, { subjectIds });
  if (row?.id !== id || !Array.isArray(row.subjects)) {
    throw new Error('Dữ liệu lớp sau khi lưu không hợp lệ.');
  }
  return row;
}

export async function homeroomTeachers(schoolId, signal) {
  const rows = await api.get('/student-group/homeroom-teachers', { params: { schoolId }, signal });
  if (!Array.isArray(rows) || rows.some((row) => !Array.isArray(row?.teachers))) {
    throw new Error('Dữ liệu giáo viên chủ nhiệm từ máy chủ không hợp lệ.');
  }
  return rows;
}

export const addHomeroomTeacher = (classId, userId) =>
  api.post(`/student-group/${encodeURIComponent(classId)}/homeroom-teachers`, { userId });

export const removeHomeroomTeacher = (classId, userId) =>
  api.delete(`/student-group/${encodeURIComponent(classId)}/homeroom-teachers/${encodeURIComponent(userId)}`);
