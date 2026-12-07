import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authSession, SESSION_KEY } from '../services/authSession';

const admin = { accessToken: 'token', userId: 'id', userType: 'ADMIN' };

beforeEach(() => localStorage.clear());

describe('authSession', () => {
  it.each(['ADMIN', 'ADMIN_LONG_AN'])('lưu phiên %s và chỉ giữ field cần thiết', (userType) => {
    authSession.save({ ...admin, userType, deviceId: 'web-browser' });
    expect(authSession.read()).toEqual({ ...admin, userType });
    expect(authSession.getAccessToken()).toBe('token');
  });

  it.each([null, {}, { ...admin, userType: 'TEACHER' }, { ...admin, accessToken: '' }])(
    'từ chối phiên không hợp lệ %s', (value) => {
      expect(() => authSession.save(value)).toThrow();
      localStorage.setItem(SESSION_KEY, JSON.stringify(value));
      expect(authSession.read()).toBeNull();
    },
  );

  it('chịu được JSON lỗi và thông báo khi lưu, xóa hoặc tab khác cập nhật', () => {
    localStorage.setItem(SESSION_KEY, '{');
    expect(authSession.read()).toBeNull();
    const listener = vi.fn();
    const unsubscribe = authSession.subscribe(listener);
    authSession.save(admin);
    authSession.clear();
    expect(authSession.read()).toBeNull();
    window.dispatchEvent(new StorageEvent('storage', { key: SESSION_KEY }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'other' }));
    expect(listener).toHaveBeenCalledTimes(3);
    unsubscribe();
    authSession.save(admin);
    expect(listener).toHaveBeenCalledTimes(3);
  });
});
