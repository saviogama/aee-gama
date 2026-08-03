import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '@/app/App';
import { AppProviders } from '@/app/providers/AppProviders';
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

  it('shows charge detail actions and prevents payment without consent', async () => {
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
      await screen.findByText('Confirme que esta ação é irreversível.'),
    ).toBeInTheDocument();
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
      screen.queryByRole('button', { name: 'Quero cancelar esta cobrança' }),
    ).not.toBeInTheDocument();
  });
});
