import { useSyncExternalStore } from 'react';
import { authSession } from '../services/authSession';

const snapshot = () => JSON.stringify(authSession.read());

export function useSession() {
  return JSON.parse(useSyncExternalStore(authSession.subscribe, snapshot));
}
