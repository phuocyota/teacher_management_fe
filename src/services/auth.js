import { ADMIN_LOGIN, api } from './api';
import { authSession } from './authSession';

export async function login({ username, password }) {
  const session = await api.post(ADMIN_LOGIN, { username: username.trim(), password, deviceId: 'web-browser' });
  authSession.save(session);
}
