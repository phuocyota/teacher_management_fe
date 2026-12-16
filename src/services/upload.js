import { api } from './api';

export async function uploadImage(file, signal) {
  const form = new FormData();
  form.append('file', file);
  const result = await api.post('/upload/single', form, { signal, timeout: 60000 });
  if (!result?.path) throw new Error('Máy chủ không trả về đường dẫn ảnh.');
  return result.path;
}

const chunkSize = 5 * 1024 * 1024;

function waitForRetry(ms, signal) {
  signal?.throwIfAborted();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort);
      resolve();
    }, ms);
    function abort() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    signal?.addEventListener('abort', abort, { once: true });
  });
}

function isRetryableChunkError(error) {
  if (error.response) return error.response.status >= 500 && error.response.status < 600;
  return ['ERR_NETWORK', 'ECONNABORTED', 'ETIMEDOUT'].includes(error.code);
}

export async function uploadLargeFile(file, { signal, onProgress } = {}) {
  if (!file || !/\.zip$/i.test(file.name)) throw new Error('Vui lòng chọn tệp .zip.');
  if (!file.size) throw new Error('Tệp ZIP trống. Vui lòng chọn tệp khác.');
  if (/[#?%]/.test(file.name)) throw new Error('Vui lòng đổi tên tệp ZIP để bỏ các ký tự #, ? và %.');

  signal?.throwIfAborted();
  const totalChunks = Math.ceil(file.size / chunkSize);
  onProgress?.({ phase: 'init', percent: 0 });
  const { uploadId } = (await api.post('/upload/init', {
    fileName: file.name, fileSize: file.size, totalChunks, mimeType: 'application/zip', fileType: 'LECTURE',
  }, { signal })) ?? {};
  if (!uploadId) throw new Error('Máy chủ không trả về mã phiên tải lên.');

  onProgress?.({ phase: 'chunks', percent: 0 });
  for (let index = 0; index < totalChunks; index++) {
    const end = Math.min((index + 1) * chunkSize, file.size);
    const form = new FormData();
    form.append('chunk', file.slice(index * chunkSize, end, 'application/octet-stream'), 'chunk.bin');
    for (let attempt = 0; ; attempt++) {
      signal?.throwIfAborted();
      try {
        await api.post(`/upload/chunk/${uploadId}/${index}`, form, { signal, timeout: 120000 });
        break;
      } catch (error) {
        if (signal?.aborted || attempt === 3 || !isRetryableChunkError(error)) throw error;
        await waitForRetry((attempt + 1) * 1000, signal);
      }
    }
    onProgress?.({ phase: 'chunks', percent: Math.floor(end / file.size * 100) });
  }

  signal?.throwIfAborted();
  // Khi máy chủ bắt đầu ghép tệp, không gửi tín hiệu huỷ hoặc tự động thử lại.
  onProgress?.({ phase: 'complete', percent: 100 });
  const result = await api.post('/upload/complete', { uploadId }, { timeout: 300000 });
  if (typeof result?.path !== 'string' || !result.path.trim()) {
    throw new Error('Máy chủ không trả về đường dẫn tệp ZIP.');
  }
  return result.path;
}
