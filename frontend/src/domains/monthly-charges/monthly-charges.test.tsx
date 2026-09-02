import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '@/app/App';
import { AppProviders } from '@/app/providers/AppProviders';
import { businessToday } from '@/shared/utils/month';
import { setRefreshSessionValid } from '@/shared/api/mocks/handlers';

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

describe('monthly-charge destination workflows', () => {
  it('lists generated charges without pending confirmations', async () => {
    renderApplication('/admin/monthly-charges?month=2026-08');
    await screen.findByRole('heading', { name: 'Cobranças mensais' });
    expect(await screen.findByText('Vencida')).toBeInTheDocument();
    expect(screen.getByText('Em aberto')).toBeInTheDocument();
    expect(screen.getByText('Paga')).toBeInTheDocument();
    expect(screen.getByText('Cancelada')).toBeInTheDocument();
    expect(
      screen.queryByText(/Confirmações pendentes/),
    ).not.toBeInTheDocument();
  });

  it('shows an immutable charge snapshot', async () => {
    renderApplication(
      '/admin/monthly-charges/00000000-0000-0000-0000-000000000002?month=2026-08',
    );
    await screen.findByRole('heading', { name: 'Bruno Lima' });
    const details = screen.getByText('Status').closest('section');
    expect(details).not.toBeNull();
    expect(
      within(details as HTMLElement).getByText('Sessões efetivas'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Editar cobrança' }),
    ).not.toBeInTheDocument();
  });

  it('requires explicit consent to confirm a payment', async () => {
    renderApplication(
      '/admin/monthly-charges/00000000-0000-0000-0000-000000000002?month=2026-08',
    );
    await screen.findByRole('heading', { name: 'Bruno Lima' });
    await userEvent.click(
      screen.getByRole('button', { name: 'Confirmar recebimento integral' }),
    );
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Confirmar irreversivelmente o recebimento integral',
      }),
    );
    expect(
      await screen.findByText('Confirme que esta ação é irreversível.'),
    ).toBeInTheDocument();
  });

  it('confirms payment and exposes the receipt', async () => {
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
  });

  it('rejects a future payment date', async () => {
    renderApplication(
      '/admin/monthly-charges/00000000-0000-0000-0000-000000000002?month=2026-08',
    );
    await screen.findByRole('heading', { name: 'Bruno Lima' });
    const [year, month, day] = businessToday().split('-').map(Number);
    const future = new Date(Date.UTC(year, month - 1, day + 1))
      .toISOString()
      .slice(0, 10);
    const input = screen.getByLabelText('Data efetiva do pagamento');
    await userEvent.clear(input);
    await userEvent.type(input, future);
    await userEvent.click(
      screen.getByRole('button', { name: 'Confirmar recebimento integral' }),
    );
    expect(
      await screen.findByText('A data do pagamento não pode ser futura.'),
    ).toBeInTheDocument();
  });

  it('requires confirmation before canceling an open charge', async () => {
    renderApplication(
      '/admin/monthly-charges/00000000-0000-0000-0000-000000000002?month=2026-08',
    );
    await screen.findByRole('heading', { name: 'Bruno Lima' });
    await userEvent.click(
      screen.getByRole('button', { name: 'Quero cancelar esta cobrança' }),
    );
    expect(
      screen.getByRole('button', { name: 'Confirmar cancelamento' }),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Confirmar cancelamento' }),
    );
    expect(await screen.findByText('Cancelada')).toBeInTheDocument();
  });
});
