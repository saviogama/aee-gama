import type { PropsWithChildren } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router';
import { queryClient } from './query-client';
import { BackendAvailabilityProvider } from './BackendAvailabilityProvider';

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>
      <BackendAvailabilityProvider>
        <BrowserRouter>{children}</BrowserRouter>
      </BackendAvailabilityProvider>
    </QueryClientProvider>
  );
}
