import '@testing-library/jest-dom/vitest';
import { afterAll, afterEach, beforeAll } from 'vitest';
import {
  resetAuthMockState,
  resetChildrenMockState,
  resetDashboardMockState,
  resetMonthlyChargeMockState,
  resetServicePlanMockState,
} from '@/shared/api/mocks/handlers';
import { server } from '@/shared/api/mocks/server';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  resetAuthMockState();
  resetChildrenMockState();
  resetDashboardMockState();
  resetMonthlyChargeMockState();
  resetServicePlanMockState();
});
afterAll(() => server.close());
