import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { AppProviders } from '@/app/providers/AppProviders';
import { queryClient } from '@/app/providers/query-client';
import { server } from '@/shared/api/mocks/server';
import { ChildDetailPage } from './components/ChildDetailPage';
import { ChildListPage } from './components/ChildListPage';
import { ChildNewPage } from './components/ChildNewPage';

function renderPage(page: React.ReactNode, path: string) {
  window.history.pushState({}, '', path);
  const detailElement =
    path === '/admin/children' || path === '/admin/children/new' ? (
      <ChildDetailPage />
    ) : (
      page
    );
  return render(
    <AppProviders>
      <Routes>
        <Route path="/admin/children" element={page} />
        <Route path="/admin/children/new" element={page} />
        <Route path="/admin/children/:childId" element={detailElement} />
      </Routes>
    </AppProviders>,
  );
}

afterEach(() => {
  cleanup();
  queryClient.clear();
});

describe('children management', () => {
  it('lists active children and shows service-plan state', async () => {
    renderPage(<ChildListPage />, '/admin/children');

    expect(
      await screen.findByRole('heading', { name: 'Crianças' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Ana Souza')).toBeInTheDocument();
    expect(screen.getByText('Plano ativo')).toHaveClass('bg-emerald-100');
    expect(screen.getByText('Sem plano ativo')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ativas' })).toHaveClass(
      'filter-button',
    );
    expect(screen.getByRole('button', { name: 'Arquivadas' })).toHaveClass(
      'filter-button',
    );
    expect(screen.queryByText('Carla Alves')).not.toBeInTheDocument();
  });

  it('searches and switches to archived children', async () => {
    const user = userEvent.setup();
    renderPage(<ChildListPage />, '/admin/children');
    await screen.findByText('Ana Souza');
    await user.click(screen.getByRole('button', { name: 'Arquivadas' }));

    expect(window.location.search).toContain('archived=true');
    expect(await screen.findByText('Carla Alves')).toBeInTheDocument();
    expect(screen.queryByText('Ana Souza')).not.toBeInTheDocument();
  });

  it('validates the combined child and guardian form before requesting', async () => {
    const user = userEvent.setup();
    renderPage(<ChildNewPage />, '/admin/children/new');
    await screen.findByRole('heading', { name: 'Nova criança' });
    await user.click(screen.getByRole('button', { name: 'Criar criança' }));

    expect(
      await screen.findByText('Informe o nome da criança.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Informe a data de nascimento.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Informe o nome do responsável.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Informe um telefone válido.')).toBeInTheDocument();
  });

  it('creates a child with one embedded guardian and opens its generated link', async () => {
    const user = userEvent.setup();
    renderPage(<ChildNewPage />, '/admin/children/new');
    await screen.findByRole('heading', { name: 'Nova criança' });
    await user.type(screen.getByLabelText('Nome completo'), 'Daniel Costa');
    await user.type(screen.getByLabelText('Data de nascimento'), '2019-03-11');
    await user.type(
      screen.getByLabelText('Nome completo do responsável'),
      'Renata Costa',
    );
    await user.type(screen.getByLabelText('Telefone'), '11966665555');
    await user.click(screen.getByRole('button', { name: 'Criar criança' }));

    expect(
      await screen.findByRole('heading', { name: 'Daniel Costa' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Link público')).toBeInTheDocument();
    expect(screen.getByText(/https:\/\/aee\.example\/p\//)).toBeInTheDocument();
  });

  it('edits current child and guardian data without receipt fields', async () => {
    const user = userEvent.setup();
    renderPage(
      <ChildDetailPage />,
      '/admin/children/00000000-0000-0000-0000-000000000011',
    );
    await screen.findByRole('heading', { name: 'Ana Souza' });
    expect(screen.getByText(/Nascimento:/)).toHaveTextContent('12/04/2018');
    await user.click(screen.getByRole('button', { name: 'Editar dados' }));
    const name = screen.getByLabelText('Nome completo');
    await user.clear(name);
    await user.type(name, 'Ana Souza Atualizada');
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    expect(
      await screen.findByRole('heading', { name: 'Ana Souza Atualizada' }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/recibo/i)).not.toBeInTheDocument();
  });

  it('requires confirmation for link regeneration and revocation', async () => {
    const user = userEvent.setup();
    renderPage(
      <ChildDetailPage />,
      '/admin/children/00000000-0000-0000-0000-000000000011',
    );
    await screen.findByRole('heading', { name: 'Ana Souza' });
    await screen.findByText(/https:\/\/aee\.example\/p\//);
    await user.click(screen.getByRole('button', { name: 'Regenerar link' }));
    expect(
      screen.getByText(/deixará de funcionar imediatamente/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirmar ação' }));
    expect(
      await screen.findByText(/https:\/\/aee\.example\/p\/0011-\d+/),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Revogar link' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar ação' }));
    expect(await screen.findByText(/link está revogado/)).toBeInTheDocument();
  });

  it('keeps detail data and offers archive when delete conflicts', async () => {
    const user = userEvent.setup();
    const child = {
      id: '00000000-0000-0000-0000-000000000012',
      name: 'Bruno Lima',
      birthDate: '2016-09-20',
      guardianName: 'Rafael Lima',
      archived: false,
      currentServicePlan: null,
      guardian: { name: 'Rafael Lima', phone: '11988887777' },
      publicLink: {
        active: true,
        shortUrl: 'https://aee.example/p/0012-1',
        createdAt: '2026-08-03T12:00:00Z',
      },
      canDelete: true,
    };
    server.use(
      http.get('*/api/children/:childId', () => HttpResponse.json(child)),
      http.delete('*/api/children/:childId', () =>
        HttpResponse.json(
          {
            title: 'Conflict',
            status: 409,
            code: 'FINANCIAL_HISTORY_CONFLICT',
          },
          { status: 409 },
        ),
      ),
    );
    renderPage(<ChildDetailPage />, `/admin/children/${child.id}`);
    await screen.findByRole('heading', { name: 'Bruno Lima' });
    await user.click(
      screen.getByRole('button', { name: 'Excluir permanentemente' }),
    );
    await user.click(
      screen.getByRole('button', { name: 'Confirmar exclusão' }),
    );

    expect(
      await screen.findByText(/histórico financeiro impede a exclusão/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Arquivar criança' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Bruno Lima' }),
    ).toBeInTheDocument();
  });
});
