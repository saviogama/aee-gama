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
    expect(
      screen.getByText('Confirmar recebimento integral'),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Confirmar recebimento integral' }),
    );
    expect(
      await screen.findByText('Confirme que esta ação é irreversível.'),
    ).toBeInTheDocument();
  });
});
