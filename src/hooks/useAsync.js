import { useEffect, useMemo, useState } from 'react';

export function useAsync(load, dependencies = [], enabled = true) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const request = useMemo(() => ({ load }), [...dependencies, revision, enabled]);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    Promise.resolve().then(() => request.load(controller.signal)).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ request, data });
      },
      (error) => {
        if (!controller.signal.aborted) setResult({ request, error });
      },
    );
    return () => controller.abort();
  }, [enabled, request]);

  const settled = enabled && result?.request === request;
  return {
    data: settled ? result.data : undefined,
    error: settled ? result.error : undefined,
    loading: enabled && !settled,
    reload: () => setRevision((value) => value + 1),
  };
}
