import { API_BASE_URL } from './apiConfig';

export const DEFAULT_IMAGE = '/media/coursedefault.png';

function uploadPath(path) {
  return path.replace(/^\/?upload\/downloads\/([^/]+)\/image(?=[?#]|$)/i, '/uploads/$1');
}

export function resourceUrl(value, base = API_BASE_URL) {
  const input = typeof value === 'string' ? value.trim() : '';
  if (!input || input.includes('\\') || [...input].some((char) => char.charCodeAt(0) < 32)) return '';
  const apiBase = base.replace(/\/+$/, '');

  if (/^https?:\/\//i.test(input)) {
    try {
      const url = new URL(input);
      if (url.username || url.password) return '';
      if (url.host === '160.250.132.143:3001') {
        return `${apiBase}${uploadPath(url.pathname)}${url.search}${url.hash}`;
      }
      return input;
    } catch {
      return '';
    }
  }
  if (/^\/\/|^[a-z][a-z\d+.-]*:/i.test(input)) return '';

  const path = uploadPath(input);
  const pathname = path.split(/[?#]/, 1)[0];
  if (!pathname || pathname.split('/').some((part) => /^\.{1,2}$/.test(part.replace(/%2e/gi, '.')))) return '';
  if (/^\/?uploads\//.test(path)) return `${apiBase}/${path.replace(/^\//, '')}`;
  return `${apiBase}/uploads/${path.replace(/^\//, '')}`;
}

export function assetUrl(value, base = API_BASE_URL) {
  return resourceUrl(value, base) || DEFAULT_IMAGE;
}

export function classImage(item) {
  return [item.currentImage, item.avatarImage, item.avatar, item.imageUrl].find((value) => value?.trim());
}
