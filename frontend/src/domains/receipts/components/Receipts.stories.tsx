import type { Meta, StoryObj } from '@storybook/react';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { ReceiptPage } from './ReceiptPage';

const meta = {
  title: 'Receipts/Receipt page',
  parameters: { layout: 'fullscreen' },
  render: () => (
    <Routes>
      <Route path="/admin/receipts/:receiptId" element={<ReceiptPage />} />
    </Routes>
  ),
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Complete: Story = {
  parameters: {
    reactRouter: { location: '/admin/receipts/receipt-003' },
    msw: {
      handlers: [
        http.get('*/api/receipts/receipt-003', () =>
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

export const SignatureImageAbsent: Story = {
  parameters: { reactRouter: { location: '/admin/receipts/receipt-003' } },
};

export const Unavailable: Story = {
  parameters: { reactRouter: { location: '/admin/receipts/unavailable' } },
};

export const DownloadFailure: Story = {
  parameters: {
    reactRouter: { location: '/admin/receipts/receipt-003' },
    msw: {
      handlers: [
        http.get('*/api/receipts/receipt-003/pdf', () =>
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
