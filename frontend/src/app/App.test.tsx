import { act, render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { server } from '@/shared/api/mocks/server';
import { App } from './App';
import { AppProviders } from './providers/AppProviders';

describe('application composition', () => {
  it('waits for backend readiness before requesting a public history', async () => {
    let releaseHealth!: () => void;
    const healthGate = new Promise<void>((resolve) => {
      releaseHealth = resolve;
    });
    const publicHistory = vi.fn();
    server.use(
      http.get('*/api/health', async () => {
        await healthGate;
        return HttpResponse.json({ status: 'ok' });
      }),
      http.get('*/api/public/0012-2', () => {
        publicHistory();
        return undefined;
      }),
    );
    window.history.pushState({}, '', '/p/0012-2');

    render(
      <AppProviders>
        <App />
      </AppProviders>,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Carregando…');
    expect(publicHistory).not.toHaveBeenCalled();
    await act(async () => releaseHealth());
    expect(
      await screen.findByRole('heading', { name: 'Bruno Lima' }),
    ).toBeInTheDocument();
    expect(publicHistory).toHaveBeenCalledOnce();
  });

  it('renders public history without mounting admin session restoration', async () => {
    window.history.pushState({}, '', '/p/0012-2');
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Bruno Lima' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Acesso administrativo' }),
    ).not.toBeInTheDocument();
  });

  it('renders the login route after an unavailable refresh session', async () => {
    window.history.pushState({}, '', '/');
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Acesso administrativo' }),
    ).toBeInTheDocument();
  });

  it('mounts the application providers', () => {
    expect(() =>
      render(
        <AppProviders>
          <span>Provider content</span>
        </AppProviders>,
      ),
    ).not.toThrow();
  });
});
