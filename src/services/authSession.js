export const SESSION_KEY = 'tmfe.session';
const SESSION_EVENT = 'tmfe-session';

function isAdminSession(value) {
  return ['ADMIN', 'ADMIN_LONG_AN'].includes(value?.userType)
    && typeof value.accessToken === 'string' && !!value.accessToken.trim()
    && typeof value.userId === 'string' && !!value.userId.trim();
}

function read() {
  try {
    const value = JSON.parse(localStorage.getItem(SESSION_KEY));
    return isAdminSession(value) ? value : null;
  } catch {
    return null;
  }
}

function save(value) {
  if (!isAdminSession(value)) throw new Error('Tài khoản không có quyền quản trị hoặc phiên đăng nhập không hợp lệ.');
  const { accessToken, userId, userType } = value;
  localStorage.setItem(SESSION_KEY, JSON.stringify({ accessToken, userId, userType }));
  window.dispatchEvent(new Event(SESSION_EVENT));
}

function clear() {
  localStorage.removeItem(SESSION_KEY);
  window.dispatchEvent(new Event(SESSION_EVENT));
}

function subscribe(onChange) {
  function onStorage(event) {
    if (event.key === SESSION_KEY || event.key === null) onChange();
  }
  window.addEventListener(SESSION_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(SESSION_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

export const authSession = {
  read, save, clear, subscribe,
  getAccessToken: () => read()?.accessToken ?? null,
};
