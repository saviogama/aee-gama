import type { Meta, StoryObj } from '@storybook/react';
import { http, HttpResponse } from 'msw';
import { useEffect } from 'react';
import { Route, Routes, useNavigate } from 'react-router';
import { setPaymentMockDelay } from '@/shared/api/mocks/handlers';
import { MonthlyChargesPage } from './MonthlyChargesPage';
import { MonthlyChargeDetailPage } from './MonthlyChargeDetailPage';

const meta = {
  title: 'Monthly Charges/Workflows',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const List: Story = { render: () => <MonthlyChargesPage /> };

function DetailStory({ id }: { id: string }) {
  const navigate = useNavigate();

  useEffect(() => {
    navigate(`/admin/monthly-charges/${id}?month=2026-08`, { replace: true });
  }, [id, navigate]);

  return (
    <Routes>
      <Route
        path="/admin/monthly-charges/:monthlyChargeId"
        element={<MonthlyChargeDetailPage />}
      />
    </Routes>
  );
}

export const PendingConfirmation: Story = {
  render: () => <MonthlyChargesPage />,
  parameters: {
    reactRouter: {
      location:
        '/admin/monthly-charges?month=2026-08&servicePlanId=00000000-0000-0000-0000-000000000024',
    },
  },
};

export const PauseDecision: Story = {
  render: () => <MonthlyChargesPage />,
  parameters: {
    reactRouter: { location: '/admin/monthly-charges?month=2026-08' },
  },
};

export const Detail: Story = {
  render: () => <DetailStory id="00000000-0000-0000-0000-000000000002" />,
};

export const PaymentReview: Story = {
  render: () => <DetailStory id="00000000-0000-0000-0000-000000000002" />,
};

function SlowPaymentStory() {
  useEffect(() => {
    setPaymentMockDelay(600);
    return () => setPaymentMockDelay(0);
  }, []);

  return <DetailStory id="00000000-0000-0000-0000-000000000002" />;
}

export const SlowPayment: Story = {
  render: () => <SlowPaymentStory />,
};

export const OpenOverdueCharge: Story = {
  render: () => <DetailStory id="00000000-0000-0000-0000-000000000001" />,
};

export const PaidCharge: Story = {
  render: () => <DetailStory id="00000000-0000-0000-0000-000000000003" />,
};

export const CanceledCharge: Story = {
  render: () => <DetailStory id="00000000-0000-0000-0000-000000000004" />,
};

export const EmptyList: Story = {
  render: () => <MonthlyChargesPage />,
  parameters: {
    reactRouter: { location: '/admin/monthly-charges?month=2026-08' },
    msw: {
      handlers: [
        http.get('*/api/monthly-confirmations', () => HttpResponse.json([])),
        http.get('*/api/monthly-charges', () =>
          HttpResponse.json({
            page: 0,
            size: 20,
            totalItems: 0,
            totalPages: 0,
            items: [],
          }),
        ),
      ],
    },
  },
};

export const PaginatedList: Story = {
  render: () => <MonthlyChargesPage />,
  parameters: {
    reactRouter: { location: '/admin/monthly-charges?month=2026-08&page=1' },
    msw: {
      handlers: [
        http.get('*/api/monthly-confirmations', () => HttpResponse.json([])),
        http.get('*/api/monthly-charges', ({ request }) => {
          const url = new URL(request.url);
          const page = Number(url.searchParams.get('page') ?? 0);
          return HttpResponse.json({
            page,
            size: 2,
            totalItems: 4,
            totalPages: 2,
            items: [
              {
                id: '00000000-0000-0000-0000-000000000003',
                childId: '00000000-0000-0000-0000-000000000013',
                childName: 'Carla Mendes',
                referenceMonth: '2026-08',
                totalAmount: { amount: 850, currency: 'BRL' },
                dueDate: '2026-08-15',
                status: 'PAID',
                overdue: false,
                paidOn: '2026-08-15',
              },
            ],
          });
        }),
      ],
    },
  },
};
