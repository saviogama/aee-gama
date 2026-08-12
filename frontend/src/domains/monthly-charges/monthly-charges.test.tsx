import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { App } from '@/app/App';
import { AppProviders } from '@/app/providers/AppProviders';
import { businessToday } from '@/shared/utils/month';
import {
  setPaymentMockDelay,
  setRefreshSessionValid,
} from '@/shared/api/mocks/handlers';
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

function tomorrow(): string {
  const [year, month, day] = businessToday().split('-').map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  if (day < daysInMonth) {
    return `${year}-${String(month).padStart(2, '0')}-${String(day + 1).padStart(2, '0')}`;
  }
  if (month < 12) return `${year}-${String(month + 1).padStart(2, '0')}-01`;
  return `${year + 1}-01-01`;
}

afterEach(() => cleanup());

describe('monthly-charge destination workflows', () => {
  it('shows localized status pills for every charge state', async () => {
    renderApplication('/admin/monthly-charges?month=2026-08');
    await screen.findByRole('heading', { name: 'Cobranças mensais' });
    expect(await screen.findByText('Vencida')).toHaveClass('bg-red-100');
    expect(screen.getByText('Em aberto')).toHaveClass('bg-amber-100');
    expect(screen.getByText('Paga')).toHaveClass('bg-emerald-100');
    expect(screen.getByText('Cancelada')).toHaveClass('bg-slate-200');
  });

  it('orders detail cards and colors the status card', async () => {
    renderApplication(
      '/admin/monthly-charges/00000000-0000-0000-0000-000000000002?month=2026-08',
    );
    await screen.findByRole('heading', { name: 'Bruno Lima' });
    const details = screen.getByText('Status').closest('section');
    expect(details).not.toBeNull();
    const labels = [
      'Status',
      'Valor total',
      'Pagamento',
      'Sessões planejadas',
      'Sessões efetivas',
      'Vencimento',
    ].map((label) => within(details as HTMLElement).getByText(label));
    for (let index = 0; index < labels.length - 1; index += 1) {
      expect(
        labels[index].compareDocumentPosition(labels[index + 1]) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
    expect(labels[0].parentElement).toHaveClass('bg-amber-50');
  });

  it('focuses the pending decision from the dashboard link', async () => {
    renderApplication(
      '/admin/monthly-charges?month=2026-08&servicePlanId=00000000-0000-0000-0000-000000000024',
    );
    expect(
      await screen.findByRole('heading', { name: 'Cobranças mensais' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('Decisão para Davi Costa'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Confirmar e criar cobrança' }),
    ).toBeInTheDocument();
  });

  it('requires consent after reviewing the payment details', async () => {
    renderApplication(
      '/admin/monthly-charges/00000000-0000-0000-0000-000000000002?month=2026-08',
    );
    expect(
      await screen.findByRole('heading', { name: 'Bruno Lima' }),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Confirmar recebimento integral' }),
    );
    expect(
      await screen.findByRole('heading', {
        name: 'Revise os dados antes da confirmação irreversível',
      }),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Confirmar irreversivelmente o recebimento integral',
      }),
    );
    expect(
      await screen.findByText('Confirme que esta ação é irreversível.'),
    ).toBeInTheDocument();
  });

  it('rejects a future payment date before sending a request', async () => {
    renderApplication(
      '/admin/monthly-charges/00000000-0000-0000-0000-000000000002?month=2026-08',
    );
    await screen.findByRole('heading', { name: 'Bruno Lima' });
    const date = screen.getByLabelText('Data efetiva do pagamento');
    await userEvent.clear(date);
    await userEvent.type(date, tomorrow());
    await userEvent.click(
      screen.getByRole('button', { name: 'Confirmar recebimento integral' }),
    );
    expect(
      await screen.findByText('A data do pagamento não pode ser futura.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', {
        name: 'Revise os dados antes da confirmação irreversível',
      }),
    ).not.toBeInTheDocument();
  });

  it('confirms today and exposes the paid state and receipt', async () => {
    renderApplication(
      '/admin/monthly-charges/00000000-0000-0000-0000-000000000002?month=2026-08',
    );
    await screen.findByRole('heading', { name: 'Bruno Lima' });
    await userEvent.click(
      screen.getByRole('button', { name: 'Confirmar recebimento integral' }),
    );
    await userEvent.click(
      screen.getByRole('checkbox', { name: /Confirmo que revisei/ }),
    );
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Confirmar irreversivelmente o recebimento integral',
      }),
    );
    expect(await screen.findByText('Paga')).toBeInTheDocument();
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Recibo REC-002 gerado.',
    );
    expect(
      screen.getByRole('link', { name: 'Recibo REC-002 gerado.' }),
    ).toHaveAttribute(
      'href',
      '/admin/receipts/receipt-00000000-0000-0000-0000-000000000002',
    );
    expect(
      screen.queryByRole('button', {
        name: 'Confirmar irreversivelmente o recebimento integral',
      }),
    ).not.toBeInTheDocument();
  });

  it('links an existing paid charge to its immutable receipt', async () => {
    renderApplication(
      '/admin/monthly-charges/00000000-0000-0000-0000-000000000003?month=2026-08',
    );
    await screen.findByRole('heading', { name: 'Carla Alves' });
    expect(
      await screen.findByRole('link', { name: 'Recibo gerado: REC-003' }),
    ).toHaveAttribute('href', '/admin/receipts/receipt-003');
  });

  it('confirms a past payment date', async () => {
    renderApplication(
      '/admin/monthly-charges/00000000-0000-0000-0000-000000000001?month=2026-08',
    );
    await screen.findByRole('heading', { name: 'Ana Souza' });
    const date = screen.getByLabelText('Data efetiva do pagamento');
    await userEvent.clear(date);
    await userEvent.type(date, '2026-08-02');
    await userEvent.click(
      screen.getByRole('button', { name: 'Confirmar recebimento integral' }),
    );
    expect(screen.getByText('02/08/2026')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('checkbox', { name: /Confirmo que revisei/ }),
    );
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Confirmar irreversivelmente o recebimento integral',
      }),
    );
    expect(await screen.findByText('Paga')).toBeInTheDocument();
  });

  it('recovers a state conflict from the authoritative detail', async () => {
    server.use(
      http.post('*/api/monthly-charges/:monthlyChargeId/payment', () =>
        HttpResponse.json(
          { title: 'Conflict', status: 409, code: 'STATE_CONFLICT' },
          { status: 409 },
        ),
      ),
    );
    renderApplication(
      '/admin/monthly-charges/00000000-0000-0000-0000-000000000002?month=2026-08',
    );
    await screen.findByRole('heading', { name: 'Bruno Lima' });
    await userEvent.click(
      screen.getByRole('button', { name: 'Confirmar recebimento integral' }),
    );
    await userEvent.click(
      screen.getByRole('checkbox', { name: /Confirmo que revisei/ }),
    );
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Confirmar irreversivelmente o recebimento integral',
      }),
    );
    expect(
      await screen.findByText(
        'A cobrança já foi resolvida. Atualize o detalhe.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Em aberto')).toBeInTheDocument();
  });

  it('prevents duplicate submission while payment is slow', async () => {
    setPaymentMockDelay(100);
    renderApplication(
      '/admin/monthly-charges/00000000-0000-0000-0000-000000000002?month=2026-08',
    );
    await screen.findByRole('heading', { name: 'Bruno Lima' });
    await userEvent.click(
      screen.getByRole('button', { name: 'Confirmar recebimento integral' }),
    );
    await userEvent.click(
      screen.getByRole('checkbox', { name: /Confirmo que revisei/ }),
    );
    const submit = screen.getByRole('button', {
      name: 'Confirmar irreversivelmente o recebimento integral',
    });
    await userEvent.click(submit);
    expect(submit).toBeDisabled();
    expect(await screen.findByText('Paga')).toBeInTheDocument();
  });

  it('confirms a pending service with suggested values and removes the decision', async () => {
    renderApplication('/admin/monthly-charges?month=2026-08');
    await screen.findByRole('heading', { name: 'Cobranças mensais' });
    await userEvent.click(
      await screen.findByRole('button', { name: /Davi Costa/ }),
    );
    const sessions = screen.getByLabelText('Sessões efetivas');
    await userEvent.clear(sessions);
    await userEvent.type(sessions, '2');
    await userEvent.click(
      screen.getByRole('button', { name: 'Confirmar e criar cobrança' }),
    );
    expect(
      await screen.findByText('Nenhuma decisão pendente neste mês.'),
    ).toBeInTheDocument();
  });

  it('records a pause without creating a charge', async () => {
    renderApplication('/admin/monthly-charges?month=2026-08');
    await screen.findByRole('heading', { name: 'Cobranças mensais' });
    await userEvent.click(
      await screen.findByRole('button', { name: /Davi Costa/ }),
    );
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Registrar pausa' })[0],
    );
    await userEvent.type(screen.getByLabelText('Motivo (opcional)'), 'Recesso');
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Registrar pausa' })[1],
    );
    expect(
      await screen.findByText('Nenhuma decisão pendente neste mês.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Todas as cobranças')).toBeInTheDocument();
  });

  it('blocks zero sessions and keeps the pending decision available', async () => {
    renderApplication('/admin/monthly-charges?month=2026-08');
    await screen.findByRole('heading', { name: 'Cobranças mensais' });
    await userEvent.click(
      await screen.findByRole('button', { name: /Davi Costa/ }),
    );
    const sessions = screen.getByLabelText('Sessões efetivas');
    await userEvent.clear(sessions);
    await userEvent.type(sessions, '0');
    await userEvent.click(
      screen.getByRole('button', { name: 'Confirmar e criar cobrança' }),
    );
    expect(
      await screen.findByText('Informe ao menos uma sessão.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Decisão para Davi Costa')).toBeInTheDocument();
  });

  it('allows editing an overdue open charge and preserves planned sessions', async () => {
    renderApplication(
      '/admin/monthly-charges/00000000-0000-0000-0000-000000000001?month=2026-08',
    );
    expect(
      await screen.findByRole('heading', { name: 'Ana Souza' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Vencida')).toBeInTheDocument();
    expect(screen.getByText('Sessões planejadas')).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('Sessões efetivas'));
    await userEvent.type(screen.getByLabelText('Sessões efetivas'), '3');
    await userEvent.click(
      screen.getByRole('button', { name: 'Salvar alterações' }),
    );
    expect(
      await screen.findByText('Cobrança atualizada com sucesso.'),
    ).toBeInTheDocument();
  });

  it('requires confirmation before canceling and leaves a canceled charge immutable', async () => {
    renderApplication(
      '/admin/monthly-charges/00000000-0000-0000-0000-000000000001?month=2026-08',
    );
    await screen.findByRole('heading', { name: 'Ana Souza' });
    await userEvent.click(
      screen.getByRole('button', { name: 'Quero cancelar esta cobrança' }),
    );
    expect(
      screen.getByText(/Essa ação não pode ser desfeita/),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Confirmar cancelamento' }),
    );
    expect(await screen.findByText('Cancelada')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Salvar alterações' }),
    ).not.toBeInTheDocument();
  });

  it('renders canceled charges without mutation controls', async () => {
    renderApplication(
      '/admin/monthly-charges/00000000-0000-0000-0000-000000000004?month=2026-08',
    );
    expect(
      await screen.findByRole('heading', { name: 'Ana Souza' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Cancelada')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Salvar alterações' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', {
        name: 'Quero cancelar esta cobrança',
      }),
    ).not.toBeInTheDocument();
  });
});
