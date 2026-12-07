import axios from 'axios';
import { toast } from 'sonner';
import { API_BASE_URL } from './apiConfig';
import { authSession } from './authSession';

export const ADMIN_LOGIN = '/auth/login/admin';
export const api = axios.create({ baseURL: API_BASE_URL, timeout: 20000 });

export function unwrapResponse({ data }) {
  return data?.success !== undefined && Object.hasOwn(data, 'data') ? data.data : data;
}

export function errorMessage(error) {
  if (error.response?.status === 403) return 'Không có quyền';
  if (error.response?.status === 401 && error.config?.url === ADMIN_LOGIN) {
    return 'Sai tài khoản hoặc mật khẩu.';
  }
  const message = error.response?.data?.message;
  if (Array.isArray(message)) return message.join(' · ');
  if (typeof message === 'string' && message) return message;
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') return 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.';
  if (error.code === 'ERR_NETWORK') return 'Không kết nối được máy chủ. Vui lòng thử lại.';
  return error.response ? 'Yêu cầu thất bại. Vui lòng thử lại.' : error.message || 'Đã xảy ra lỗi.';
}

api.interceptors.request.use((config) => {
  const token = authSession.getAccessToken();
  if (token && config.url !== ADMIN_LOGIN) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
});

api.interceptors.response.use((response) => {
  if (response.data?.success === false) {
    return Promise.reject(Object.assign(new Error('Yêu cầu thất bại.'), { response, config: response.config }));
  }
  return unwrapResponse(response);
}, (error) => {
  const { status } = error.response ?? {};
  if (status === 401 && error.config?.url !== ADMIN_LOGIN) {
    const activeToken = authSession.getAccessToken();
    // Một request cũ không được xóa phiên đã thay thế trong lúc chờ.
    if (activeToken && error.config?.headers?.get('Authorization') === `Bearer ${activeToken}`) {
      authSession.clear();
    }
  }
  if (status === 403) toast.error('Không có quyền', { id: 'forbidden' });
  return Promise.reject(error);
});
