import { useCallback, useRef, useState } from 'react';
import { displayError } from '../../lib/userFacingError';

export function useAsyncAction<TArgs extends unknown[], TResult>(
  action: (...args: TArgs) => Promise<TResult>,
) {
  if (typeof action !== 'function') {
    throw new Error('useAsyncAction expects an async callback — check caller');
  }

  // Synchronous ref lock prevents rapid double-taps from slipping through
  // before React 19 flushes the `loading` state re-render.
  const isExecutionLockedRef = useRef(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const clearError = useCallback(() => setError(''), []);

  const run = useCallback(
    async (...args: TArgs): Promise<TResult | undefined> => {
      if (isExecutionLockedRef.current) return undefined;
      isExecutionLockedRef.current = true;
      setLoading(true);
      setError('');
      try {
        return await action(...args);
      } catch (caughtError) {
        const rawMessage =
          caughtError instanceof Error ? caughtError.message : String(caughtError ?? '');
        setError(displayError(rawMessage, 'Something went wrong. Please try again.'));
        return undefined;
      } finally {
        isExecutionLockedRef.current = false;
        setLoading(false);
      }
    },
    [action],
  );

  return { run, loading, error, clearError };
}
