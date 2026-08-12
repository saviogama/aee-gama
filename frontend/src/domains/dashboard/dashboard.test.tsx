import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { AppProviders } from '@/app/providers/AppProviders';
import { DashboardPage } from './components/DashboardPage';
import { server } from '@/shared/api/mocks/server';

function renderDashboard(path = '/admin?month=2026-08') {
  window.history.pushState({}, '', path);
  return render(
    <AppProviders>
      <DashboardPage />
    </AppProviders>,
  );
}

afterEach(() => cleanup());

describe('dashboard', () => {
  it('renders metrics, priorities, and direct workflow links', async () => {
    renderDashboard();
    expect(
      await screen.findByRole('heading', { name: 'Dashboard mensal' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Receita esperada')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /Histórico de planos ativos/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Alta de 1 em relação ao mês anterior'),
    ).toHaveClass('text-emerald-700');
    expect(
      screen.getByRole('heading', { name: 'Confirmações pendentes' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('1 cobranças vencidas')).toBeInTheDocument();
    expect(
      screen.getByLabelText('1 confirmações pendentes'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Davi Costa/ })).toHaveAttribute(
      'href',
      expect.stringContaining('servicePlanId='),
    );
    expect(screen.getByRole('link', { name: /Ana Souza/ })).toHaveAttribute(
      'href',
      expect.stringContaining('/admin/monthly-charges/'),
    );
    expect(screen.getByRole('link', { name: /Ana Souza/ })).toHaveClass(
      'bg-red-50',
    );
    expect(screen.getByRole('link', { name: /Carla Alves/ })).toHaveClass(
      'bg-emerald-50',
    );
    const upcoming = screen.getByRole('heading', {
      name: 'Próximos vencimentos',
    });
    const overdue = screen.getByRole('heading', {
      name: 'Cobranças vencidas',
    });
    const payments = screen.getByRole('heading', {
      name: 'Pagamentos recentes',
    });
    const pending = screen.getByRole('heading', {
      name: 'Confirmações pendentes',
    });
    expect(
      upcoming.compareDocumentPosition(overdue) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      overdue.compareDocumentPosition(payments) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      payments.compareDocumentPosition(pending) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('changes the selected month and refreshes dependent content', async () => {
    renderDashboard();
    await screen.findByText('Receita esperada');
    await userEvent.click(screen.getByRole('button', { name: 'Mês anterior' }));
    expect(window.location.search).toContain('month=2026-07');
  });

  it('treats a month with no charges as valid empty data', async () => {
    renderDashboard('/admin?month=2026-01');
    expect(
      await screen.findByText('Nenhuma cobrança vencida neste mês.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Nenhuma confirmação mensal pendente.'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('R$ 0,00').length).toBeGreaterThan(0);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps successful sections visible when one dashboard query fails', async () => {
    server.use(
      http.get('*/api/dashboard', () =>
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
    renderDashboard();
    await screen.findByRole('heading', { name: 'Dashboard mensal' });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Algumas informações não puderam ser carregadas.',
    );
    expect(
      screen.getByRole('heading', { name: 'Confirmações pendentes' }),
    ).toBeInTheDocument();
  });
});
