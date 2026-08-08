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

function renderPlan(servicePlanId: string) {
  window.history.pushState({}, '', `/admin/service-plans/${servicePlanId}`);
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
  it('prevents a second active plan and derives anchored dates before create', async () => {
    const user = userEvent.setup();
    renderChild('00000000-0000-0000-0000-000000000012');
    await screen.findByRole('heading', { name: 'Bruno Lima' });
    expect(
      await screen.findByRole('button', { name: 'Criar plano' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Criar plano' }));
    fireEvent.change(screen.getByLabelText('Descrição'), {
      target: { value: 'Apoio de leitura' },
    });
    fireEvent.change(screen.getByLabelText('Data de início'), {
      target: { value: '2026-01-31' },
    });
    fireEvent.change(screen.getByLabelText('Mês final (opcional)'), {
      target: { value: '2026-02' },
    });
    expect(screen.getByText('28/02/2026')).toBeInTheDocument();
    expect(screen.getByText(/dia 31 do mês seguinte/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Valor mensal padrão (BRL)'), {
      target: { value: '500.00' },
    });
    await user.click(screen.getByRole('button', { name: 'Criar plano' }));
    expect(
      await screen.findByText(
        /A primeira mensalidade foi criada imediatamente/,
      ),
    ).toBeInTheDocument();

    cleanup();
    queryClient.clear();
    renderChild('00000000-0000-0000-0000-000000000011');
    await screen.findByRole('heading', { name: 'Ana Souza' });
    await screen.findByText('Atendimento pedagógico');
    expect(
      screen.queryByRole('button', { name: 'Criar plano' }),
    ).not.toBeInTheDocument();
  });

  it('updates future defaults without changing the existing charge', async () => {
    const user = userEvent.setup();
    const before = await fetch(
      'http://localhost:8080/api/monthly-charges?month=2026-08',
    );
    const beforeBody = await before.json();
    renderChild('00000000-0000-0000-0000-000000000011');
    await screen.findByRole('heading', { name: 'Ana Souza' });
    await user.click(await screen.findByRole('button', { name: 'Editar' }));
    const amount = screen.getByLabelText('Valor mensal padrão (BRL)');
    fireEvent.change(amount, { target: { value: '900.00' } });
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(
      await screen.findByText(/não altera cobranças já criadas/),
    ).toBeInTheDocument();
    const after = await fetch(
      'http://localhost:8080/api/monthly-charges?month=2026-08',
    );
    await expect(after.json()).resolves.toEqual(beforeBody);
  });

  it('rejects zero planned sessions before making a request', async () => {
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
      target: { value: '2026-01-31' },
    });
    fireEvent.change(screen.getByLabelText('Valor mensal padrão (BRL)'), {
      target: { value: '500.00' },
    });
    fireEvent.change(screen.getByLabelText('Sessões planejadas por mês'), {
      target: { value: '0' },
    });
    const sessionsInput = screen.getByLabelText('Sessões planejadas por mês');
    fireEvent.change(sessionsInput, {
      target: { value: '0', valueAsNumber: 0 },
    });
    await user.click(screen.getByRole('button', { name: 'Criar plano' }));
    expect(
      await screen.findByText('Planeje pelo menos uma sessão.'),
    ).toBeInTheDocument();
  });

  it('requires confirmation for cancellation and preserves financial records', async () => {
    const user = userEvent.setup();
    const before = await fetch(
      'http://localhost:8080/api/monthly-charges?month=2026-08',
    );
    const beforeBody = await before.json();
    renderChild('00000000-0000-0000-0000-000000000011');
    await screen.findByRole('heading', { name: 'Ana Souza' });
    await user.click(
      await screen.findByRole('button', { name: 'Cancelar plano' }),
    );
    expect(
      screen.getByText(
        /Cobranças abertas, vencidas, pagas ou canceladas permanecem inalteradas/,
      ),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Confirmar cancelamento' }),
    );
    expect(await screen.findByText('Cancelado')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Cancelar plano' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Criar plano' }),
    ).toBeInTheDocument();
    const after = await fetch(
      'http://localhost:8080/api/monthly-charges?month=2026-08',
    );
    await expect(after.json()).resolves.toEqual(beforeBody);
  });

  it('archives an ended plan from the focused route', async () => {
    const user = userEvent.setup();
    renderPlan('00000000-0000-0000-0000-000000000022');
    await screen.findByRole('heading', { name: 'Acompanhamento escolar' });
    await user.click(screen.getByRole('button', { name: 'Arquivar plano' }));
    await user.click(
      screen.getByRole('button', { name: 'Confirmar arquivamento' }),
    );
    expect(window.location.pathname).toBe(
      '/admin/children/00000000-0000-0000-0000-000000000012',
    );
  });
});
