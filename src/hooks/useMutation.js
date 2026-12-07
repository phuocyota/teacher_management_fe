import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { errorMessage } from '../services/api';

export function useMutation() {
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run(action, onSuccess, message = 'Đã lưu thay đổi.') {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await action();
      if (message) toast.success(message);
      onSuccess?.(result);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return { run, busy, error };
}
