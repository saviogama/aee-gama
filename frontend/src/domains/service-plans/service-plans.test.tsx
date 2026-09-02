import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { Route, Routes } from 'react-router';
import { AppProviders } from '@/app/providers/AppProviders';
import { queryClient } from '@/app/providers/query-client';
import { ChildDetailPage } from '@/domains/children';
import { server } from '@/shared/api/mocks/server';
import { ServicePlanDetailPage } from './components/ServicePlanDetailPage';

afterEach(() => {
  cleanup();
  queryClient.clear();
  server.resetHandlers();
});
function renderChild(childId: string) {
  window.history.pushState({}, '', `/admin/children/${childId}`);
  return render(
    <AppProviders>
      <Routes>
        <Route path="/admin/children/:childId" element={<ChildDetailPage />} />
      </Routes>
    </AppProviders>,
  );
}
function renderPlan(id: string) {
  window.history.pushState({}, '', `/admin/service-plans/${id}`);
  return render(
    <AppProviders>
      <Routes>
        <Route
          path="/admin/service-plans/:servicePlanId"
          element={<ServicePlanDetailPage />}
        />
        <Route path="/admin/children/:childId" element={<p>child</p>} />
      </Routes>
    </AppProviders>,
  );
}

describe('service-plan management', () => {
  it('creates a current-month plan using only description and start date', async () => {
    const user = userEvent.setup();
    renderChild('00000000-0000-0000-0000-000000000012');
    await screen.findByRole('heading', { name: 'Bruno Lima' });
    await user.click(
      await screen.findByRole('button', { name: 'Criar plano' }),
    );
    fireEvent.change(screen.getByLabelText('Descrição'), {
      target: { value: 'Apoio de leitura' },
    });
    fireEvent.change(screen.getByLabelText('Data de início'), {
      target: { value: '2026-09-01' },
    });
    await user.click(screen.getByRole('button', { name: 'Criar plano' }));
    expect(
      await screen.findByText(/Registre as sessões e o valor total/),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/Mês final/)).not.toBeInTheDocument();
  });

  it('edits total amount and registers at most one session per calendar day', async () => {
    const user = userEvent.setup();
    renderChild('00000000-0000-0000-0000-000000000011');
    await screen.findByRole('heading', { name: 'Ana Souza' });
    await user.click(await screen.findByRole('button', { name: 'Editar' }));
    fireEvent.change(screen.getByLabelText('Valor total'), {
      target: { value: '900.00' },
    });
    const day = screen.getByRole('button', {
      name: /Registrar sessão em 31\/01\/2026/,
    });
    await user.click(day);
    expect(day).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(await screen.findByText(/900,00/)).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
  });

  it('cancels an active plan without generating a charge', async () => {
    const user = userEvent.setup();
    const before = await (
      await fetch('http://localhost:8080/api/monthly-charges?month=2026-08')
    ).json();
    renderChild('00000000-0000-0000-0000-000000000011');
    await screen.findByRole('heading', { name: 'Ana Souza' });
    await user.click(
      await screen.findByRole('button', { name: 'Cancelar plano' }),
    );
    expect(screen.getByText(/não gerará cobrança/)).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Confirmar cancelamento' }),
    );
    expect(await screen.findByText('Cancelado')).toBeInTheDocument();
    const after = await (
      await fetch('http://localhost:8080/api/monthly-charges?month=2026-08')
    ).json();
    expect(after).toEqual(before);
  });

  it('archives an ended plan from the focused route', async () => {
    const user = userEvent.setup();
    renderPlan('00000000-0000-0000-0000-000000000022');
    await screen.findByRole('heading', { name: 'Acompanhamento escolar' });
    await user.click(screen.getByRole('button', { name: 'Arquivar plano' }));
    await user.click(
      screen.getByRole('button', { name: 'Confirmar arquivamento' }),
    );
    expect(window.location.pathname).toContain('/admin/children/');
  });
});
