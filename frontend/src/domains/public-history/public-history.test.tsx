import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { App } from '@/app/App';
import { AppProviders } from '@/app/providers/AppProviders';
import { setPublicHistoryFailure } from '@/shared/api/mocks/handlers';
import { server } from '@/shared/api/mocks/server';

function renderApplication(path: string) {
  window.history.pushState({}, '', path);
  return render(
    <AppProviders>
      <App />
    </AppProviders>,
  );
}

afterEach(() => cleanup());

describe('public child history workflows', () => {
  it('opens a valid history without authentication and separates charge sections', async () => {
    const refresh = vi.fn();
    const authorizationHeaders: Array<string | null> = [];
    server.use(
      http.post('*/api/auth/refresh', () => {
        refresh();
        return HttpResponse.json({ status: 500 }, { status: 500 });
      }),
      http.get('*/api/public/0012-2', ({ request }) => {
        authorizationHeaders.push(request.headers.get('authorization'));
        return HttpResponse.json({
          childName: 'Bruno Lima',
          guardianName: 'Rafael Lima',
          openCharges: [
            {
              referenceMonth: '2026-08',
              serviceDescription: 'Acompanhamento escolar',
              totalAmount: { amount: '700.00', currency: 'BRL' },
              dueDate: '2026-08-10',
            },
          ],
          overdueCharges: [],
          paidCharges: [],
        });
      }),
    );
    renderApplication('/p/0012-2');

    expect(
      await screen.findByRole('heading', { name: 'Bruno Lima' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Cobrança atual' }),
    ).toBeInTheDocument();
    expect(screen.getByText('R$ 700,00')).toBeInTheDocument();
    expect(screen.getByText('10/08/2026')).toBeInTheDocument();
    expect(screen.getByText('Nenhuma cobrança vencida.')).toBeInTheDocument();
    expect(
      screen.getByText('Nenhum pagamento registrado.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/não recebe nem processa pagamentos/i),
    ).toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();
    expect(authorizationHeaders).toEqual([null]);
  });

  it('renders empty current and paid states while excluding canceled and contact data', async () => {
    renderApplication('/p/0011-1');

    expect(
      await screen.findByRole('heading', { name: 'Ana Souza' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Mariana Souza/)).toBeInTheDocument();
    expect(
      screen.getByText('Nenhuma cobrança atual em aberto.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Nenhum pagamento registrado.'),
    ).toBeInTheDocument();
    expect(screen.getByText('R$ 850,00')).toBeInTheDocument();
    expect(screen.queryByText('11999990000')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Atendimento pedagógico cancelado'),
    ).not.toBeInTheDocument();
  });

  it('offers online and PDF actions for each paid charge', async () => {
    renderApplication('/p/0013-3');

    expect(
      await screen.findByRole('heading', { name: 'Carla Alves' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver recibo' })).toHaveAttribute(
      'href',
      '/p/0013-3/receipts/receipt-003',
    );
    expect(
      screen.getByRole('button', { name: 'Baixar PDF' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('11977776666')).not.toBeInTheDocument();
  });

  it('renders the immutable public receipt and downloads its backend PDF', async () => {
    const createObjectUrl = vi.fn(() => 'blob:public-receipt');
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

    renderApplication('/p/0013-3/receipts/receipt-003');
    expect(
      await screen.findByRole('heading', {
        name: 'AEE Gama',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('REC-003')).toBeInTheDocument();
    expect(screen.getByText('Carla Alves')).toBeInTheDocument();
    expect(
      screen.queryByText('Clínica AEE Desenvolvimento'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Assinatura')).not.toBeInTheDocument();
    expect(screen.queryByText('receipt-003')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Baixar PDF' }));
    expect(
      await screen.findByRole('button', { name: 'Baixar PDF' }),
    ).toBeEnabled();
    expect(createObjectUrl).toHaveBeenCalledOnce();
    expect(revokeObjectUrl).toHaveBeenCalledWith('blob:public-receipt');
    expect(click).toHaveBeenCalledOnce();
    click.mockRestore();
  });

  it('does not render a signature section on the web receipt', async () => {
    server.use(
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
          issuerRegistration: 'CREFITO-12345',
        }),
      ),
    );
    renderApplication('/p/0013-3/receipts/receipt-003');

    expect(
      await screen.findByRole('heading', { name: 'AEE Gama' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.queryByText('Assinatura')).not.toBeInTheDocument();
  });

  it('uses the same unavailable state for invalid, revoked, and mismatched receipt access', async () => {
    renderApplication('/p/missing-token');
    const unavailable = await screen.findByRole('alert');
    const unavailableText = unavailable.textContent;
    cleanup();

    await fetch(
      'http://localhost:8080/api/children/00000000-0000-0000-0000-000000000013/public-link/revoke',
      { method: 'POST' },
    );
    renderApplication('/p/0013-3');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      unavailableText ?? '',
    );
    cleanup();

    renderApplication('/p/0011-1/receipts/receipt-003');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      unavailableText ?? '',
    );
  });

  it('shows a generic retryable failure without backend details', async () => {
    setPublicHistoryFailure(true);
    renderApplication('/p/0013-3');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar o histórico agora.',
    );
    expect(
      screen.queryByText('Unexpected server error'),
    ).not.toBeInTheDocument();
    setPublicHistoryFailure(false);
    await userEvent.click(
      screen.getByRole('button', { name: 'Tentar novamente' }),
    );
    expect(
      await screen.findByRole('heading', { name: 'Carla Alves' }),
    ).toBeInTheDocument();
  });
});
