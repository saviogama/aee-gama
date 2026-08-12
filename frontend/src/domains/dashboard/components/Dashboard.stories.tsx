import type { Meta, StoryObj } from '@storybook/react';
import { http, HttpResponse } from 'msw';
import { DashboardPage } from './DashboardPage';

const meta = {
  title: 'Dashboard/Admin Dashboard',
  component: DashboardPage,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof DashboardPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const MixedMonth: Story = {};

export const EmptyMonth: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get('*/api/dashboard', () =>
          HttpResponse.json({
            month: '2026-01',
            activeServicePlans: 0,
            activeServicePlansTrend: Array.from(
              { length: 12 },
              (_, index) => ({
                month: new Date(Date.UTC(2025, index + 1, 1))
                  .toISOString()
                  .slice(0, 7),
                count: 0,
              }),
            ),
            expectedRevenue: { amount: '0.00', currency: 'BRL' },
            receivedRevenue: { amount: '0.00', currency: 'BRL' },
            openCharges: 0,
            overdueCharges: 0,
            paidChargesForMonth: 0,
            pendingMonthlyConfirmations: 0,
          }),
        ),
      ],
    },
  },
};

export const ApiFailure: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get('*/api/dashboard', () =>
          HttpResponse.json(
            {
              title: 'Unexpected server error',
              status: 500,
              code: 'INTERNAL_SERVER_ERROR',
            },
            { status: 500 },
          ),
        ),
      ],
    },
  },
};
