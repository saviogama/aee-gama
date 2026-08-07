import '@testing-library/jest-dom/vitest';
import { afterAll, afterEach, beforeAll } from 'vitest';
import {
  resetAuthMockState,
  resetChildrenMockState,
  resetDashboardMockState,
  resetMonthlyChargeMockState,
  resetPublicHistoryMockState,
  resetServicePlanMockState,
} from '@/shared/api/mocks/handlers';
import { server } from '@/shared/api/mocks/server';
import { queryClient } from '@/app/providers/query-client';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  resetAuthMockState();
  resetChildrenMockState();
  resetDashboardMockState();
  resetMonthlyChargeMockState();
  resetPublicHistoryMockState();
  resetServicePlanMockState();
  queryClient.clear();
});
afterAll(() => server.close());
