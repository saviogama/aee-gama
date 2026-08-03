import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { App } from '@/app/App';
import { AppProviders } from '@/app/providers/AppProviders';
import { setRefreshSessionValid } from '@/shared/api/mocks/handlers';
import { server } from '@/shared/api/mocks/server';

function renderApplication(path: string) {
  setRefreshSessionValid(true);
  window.history.pushState({}, '', path);
  return render(
    <AppProviders>
      <App />
    </AppProviders>,
  );
}

afterEach(() => cleanup());

describe('receipt workflows', () => {
  it('renders the immutable receipt snapshot and typed signature fallback', async () => {
    renderApplication('/admin/receipts/receipt-003');

    expect(
      await screen.findByRole('heading', {
        name: 'Clínica AEE Desenvolvimento',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('REC-003')).toBeInTheDocument();
    expect(screen.getByText('Carla Alves')).toBeInTheDocument();
    expect(screen.getByText('Paula Alves')).toBeInTheDocument();
    expect(screen.getByText('Atendimento clínico')).toBeInTheDocument();
    expect(screen.getByText('R$ 900,00')).toBeInTheDocument();
    expect(screen.getByText('02/08/2026')).toBeInTheDocument();
    expect(screen.getByText('Registro: CREFITO-12345')).toBeInTheDocument();
    expect(screen.getAllByText('Clínica AEE Desenvolvimento')).toHaveLength(2);
    expect(screen.queryByText('receipt-003')).not.toBeInTheDocument();
  });

  it('renders an optional signature image from the receipt snapshot', async () => {
    server.use(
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
    );
    renderApplication('/admin/receipts/receipt-003');

    const image = await screen.findByRole('img', {
      name: 'Assinatura de Clínica AEE Desenvolvimento',
    });
    expect(image).toHaveAttribute('src', 'https://aee.example/signature.png');
  });

  it('shows a clear unavailable state', async () => {
    renderApplication('/admin/receipts/missing-receipt');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível encontrar este recibo.',
    );
    expect(
      screen.getByRole('link', { name: 'Voltar para cobranças' }),
    ).toHaveAttribute('href', '/admin/monthly-charges');
  });

  it('downloads the backend PDF once and reports completion', async () => {
    const createObjectUrl = vi.fn(() => 'blob:receipt');
    const revokeObjectUrl = vi.fn();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: createObjectUrl,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: revokeObjectUrl,
    });

    renderApplication('/admin/receipts/receipt-003');
    await screen.findByRole('heading', { name: 'Clínica AEE Desenvolvimento' });
    await userEvent.click(
      screen.getByRole('button', { name: 'Baixar recibo em PDF' }),
    );

    expect(await screen.findByText('Baixar recibo em PDF')).toBeInTheDocument();
    expect(createObjectUrl).toHaveBeenCalledOnce();
    expect(revokeObjectUrl).toHaveBeenCalledWith('blob:receipt');
    expect(click).toHaveBeenCalledOnce();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    click.mockRestore();
  });

  it('reports a PDF failure and allows an explicit retry', async () => {
    server.use(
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
    );
    renderApplication('/admin/receipts/receipt-003');
    await screen.findByRole('heading', { name: 'Clínica AEE Desenvolvimento' });
    await userEvent.click(
      screen.getByRole('button', { name: 'Baixar recibo em PDF' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível baixar o PDF. Tente novamente.',
    );
    expect(
      screen.getByRole('button', { name: 'Baixar recibo em PDF' }),
    ).toBeEnabled();
  });
});
