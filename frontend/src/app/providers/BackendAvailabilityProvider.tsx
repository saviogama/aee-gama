import {
  useCallback,
  useEffect,
  useState,
  type PropsWithChildren,
} from 'react';
import { BackendLoadingScreen } from '@/shared/components/BackendLoadingScreen';
import { BackendUnavailableScreen } from '@/shared/components/BackendUnavailableScreen';
import { SlowRequestIndicator } from '@/shared/components/SlowRequestIndicator';
import { waitForBackendReadiness } from '@/shared/services/backend-availability';
import { installRequestActivityTracking } from '@/shared/services/request-activity';

type AvailabilityStatus = 'checking' | 'available' | 'unavailable';

export function BackendAvailabilityProvider({ children }: PropsWithChildren) {
  const [status, setStatus] = useState<AvailabilityStatus>('checking');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => installRequestActivityTracking(), []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setStatus('checking');

    void waitForBackendReadiness({ signal: controller.signal })
      .then((available) => {
        if (active) setStatus(available ? 'available' : 'unavailable');
      })
      .catch(() => {
        if (active && !controller.signal.aborted) setStatus('unavailable');
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((current) => current + 1), []);

  if (status === 'checking') return <BackendLoadingScreen />;
  if (status === 'unavailable') {
    return <BackendUnavailableScreen onRetry={retry} />;
  }

  return (
    <>
      {children}
      <SlowRequestIndicator />
    </>
  );
}
