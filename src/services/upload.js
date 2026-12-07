import { api } from './api';

export async function uploadImage(file, signal) {
  const form = new FormData();
  form.append('file', file);
  const result = await api.post('/upload/single', form, { signal, timeout: 60000 });
  if (!result?.path) throw new Error('Máy chủ không trả về đường dẫn ảnh.');
  return result.path;
}
