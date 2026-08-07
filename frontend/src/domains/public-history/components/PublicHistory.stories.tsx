import type { Meta, StoryObj } from '@storybook/react';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { PublicChildHistoryPage } from './PublicChildHistoryPage';
import { PublicReceiptPage } from './PublicReceiptPage';

const meta = {
  title: 'Public history/Public child history',
  parameters: { layout: 'fullscreen' },
  render: () => (
    <Routes>
      <Route path="/p/:publicToken" element={<PublicChildHistoryPage />} />
      <Route
        path="/p/:publicToken/receipts/:receiptId"
        element={<PublicReceiptPage />}
      />
    </Routes>
  ),
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const CurrentOpenCharge: Story = {
  parameters: { reactRouter: { location: '/p/0012-2' } },
};

export const OverdueCharge: Story = {
  parameters: { reactRouter: { location: '/p/0011-1' } },
};

export const PaidHistoryWithReceipts: Story = {
  parameters: { reactRouter: { location: '/p/0013-3' } },
};

export const NoCurrentChargeAndEmptyPaidHistory: Story = {
  parameters: { reactRouter: { location: '/p/0011-1' } },
};

export const InvalidLink: Story = {
  parameters: { reactRouter: { location: '/p/missing-token' } },
};

export const ApiFailure: Story = {
  parameters: {
    reactRouter: { location: '/p/0013-3' },
    msw: {
      handlers: [
        http.get('*/api/public/0013-3', () =>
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

export const PublicReceipt: Story = {
  parameters: { reactRouter: { location: '/p/0013-3/receipts/receipt-003' } },
};

export const PublicReceiptWithSignatureImage: Story = {
  parameters: {
    reactRouter: { location: '/p/0013-3/receipts/receipt-003' },
    msw: {
      handlers: [
        http.get('*/api/public/0013-3/receipts/receipt-003', () =>
          HttpResponse.json({
            id: 'receipt-003',
            receiptNumber: 'REC-003',
            childName: 'Carla Alves',
            guardianName: 'Paula Alves',
            referenceMonth: '2026-08',
            effectiveSessions: 4,
            serviceDescription: 'Atendimento clínico',
            amount: { amount: '900.00', currency: 'BRL' },
            paidOn: '2026-08-02',
            professional: {
              name: 'Clínica AEE Desenvolvimento',
              registration: 'CREFITO-12345',
            },
            signatureImageUrl: 'https://aee.example/signature.png',
          }),
        ),
      ],
    },
  },
};

export const PublicReceiptDownloadFailure: Story = {
  parameters: {
    reactRouter: { location: '/p/0013-3/receipts/receipt-003' },
    msw: {
      handlers: [
        http.get('*/api/public/0013-3/receipts/receipt-003/pdf', () =>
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
