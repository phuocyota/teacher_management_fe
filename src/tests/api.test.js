import { AxiosError } from 'axios';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ADMIN_LOGIN, api, errorMessage, unwrapResponse } from '../services/api';
import { authSession } from '../services/authSession';

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));
const session = { userType: 'ADMIN', userId: 'user-id', accessToken: 'token' };

function reject(status, data = {}) {
  return async (config) => {
    throw new AxiosError('HTTP error', 'ERR_BAD_REQUEST', config, undefined, { status, data, config });
  };
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

describe('unwrapResponse', () => {
  it('gỡ đúng một lớp bọc, giữ nguyên null và payload phân trang', () => {
    const page = { data: [{ id: 'a' }], total: 1 };
    expect(unwrapResponse({ data: { success: true, data: page } })).toBe(page);
    expect(unwrapResponse({ data: { success: true, data: null } })).toBeNull();
    expect(unwrapResponse({ data: page })).toBe(page);
    expect(unwrapResponse({ data: { success: true, path: 'uploads/a' } })).toEqual({ success: true, path: 'uploads/a' });
    expect(unwrapResponse({ data: undefined })).toBeUndefined();
    const blob = new Blob(['Excel']);
    expect(unwrapResponse({ data: blob })).toBe(blob);
  });
});

describe('API interceptor', () => {
  it('gắn Bearer và trả về dữ liệu đã unwrapped', async () => {
    authSession.save(session);
    const adapter = vi.fn(async (config) => ({ config, status: 200, data: { success: true, data: ['ok'] } }));
    await expect(api.get('/groups', { adapter })).resolves.toEqual(['ok']);
    expect(adapter.mock.calls[0][0].headers.get('Authorization')).toBe('Bearer token');
  });

  it('xóa phiên khi 401 và giữ phiên nếu request cũ hết hạn', async () => {
    authSession.save(session);
    await expect(api.get('/groups', { adapter: async (config) => {
      authSession.save({ ...session, accessToken: 'new-token' });
      return reject(401)(config);
    } })).rejects.toBeInstanceOf(AxiosError);
    expect(authSession.getAccessToken()).toBe('new-token');
    await expect(api.get('/groups', { adapter: reject(401) })).rejects.toBeInstanceOf(AxiosError);
    expect(authSession.read()).toBeNull();
  });

  it('giữ phiên và không gửi Bearer cho request đăng nhập', async () => {
    authSession.save(session);
    const adapter = vi.fn(reject(401));
    await expect(api.post(ADMIN_LOGIN, {}, { adapter })).rejects.toSatisfy(
      (error) => errorMessage(error) === 'Sai tài khoản hoặc mật khẩu.',
    );
    expect(authSession.getAccessToken()).toBe('token');
    expect(adapter.mock.calls[0][0].headers.has('Authorization')).toBe(false);
  });

  it('hiện toast 403 và giữ phiên', async () => {
    authSession.save(session);
    await expect(api.get('/groups', { adapter: reject(403) })).rejects.toSatisfy(
      (error) => errorMessage(error) === 'Không có quyền',
    );
    expect(toast.error).toHaveBeenCalledWith('Không có quyền', { id: 'forbidden' });
    expect(authSession.getAccessToken()).toBe('token');
  });

  it('hiện thông báo chuỗi, mảng và xử lý success=false', async () => {
    await expect(api.get('/groups', { adapter: reject(400, { message: ['Lỗi 1', 'Lỗi 2'] }) })).rejects.toSatisfy(
      (error) => errorMessage(error) === 'Lỗi 1 · Lỗi 2',
    );
    await expect(api.get('/groups', { adapter: async (config) => ({
      config, status: 200, data: { success: false, message: 'Không lưu được' },
    }) })).rejects.toSatisfy((error) => errorMessage(error) === 'Không lưu được');
  });
});
