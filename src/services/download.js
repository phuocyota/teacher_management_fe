import { api } from './api';

export async function downloadFile(path, fallbackName, params, { preferServerName = true } = {}) {
  let disposition;
  let blob;
  try {
    blob = await api.get(path, {
      params,
      responseType: 'blob',
      timeout: 120000,
      transformResponse: [(data, headers) => {
        if (preferServerName) disposition = headers.get('content-disposition');
        return data;
      }],
    });
  } catch (error) {
    const body = error.response?.data;
    const json = body instanceof Blob ? await body.text().then(JSON.parse).catch(() => null) : body;
    const message = Array.isArray(json?.message) ? json.message.join(' · ') : json?.message;
    if (typeof message === 'string' && message) throw new Error(message, { cause: error });
    throw error;
  }

  const [, quotedName, plainName] = /(?:^|;)\s*filename\s*=\s*(?:"([^"]+)"|([^;]+))/i.exec(disposition ?? '') ?? [];
  let filename = (quotedName ?? plainName)?.trim();
  const encoded = /filename\*\s*=\s*UTF-8'[^']*'([^;]+)/i.exec(disposition ?? '')?.[1];
  if (encoded) {
    try {
      filename = decodeURIComponent(encoded.trim());
    } catch {
      // Dùng tên thông thường nếu header mã hóa không hợp lệ.
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename || fallbackName;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}
