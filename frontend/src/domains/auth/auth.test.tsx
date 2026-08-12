import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { App } from '@/app/App';
import { AppProviders } from '@/app/providers/AppProviders';
import { queryClient } from '@/app/providers/query-client';
import { http as api } from '@/shared/services/http';
import { server } from '@/shared/api/mocks/server';
import { authStore } from './store/auth-store';
import { getCurrentAdmin } from './services/auth-api';
import { installAuthInterceptors } from './services/auth-interceptors';

const session = {
  accessToken: 'test-access-token',
  tokenType: 'Bearer' as const,
  expiresIn: 900,
  admin: { username: 'admin' },
};

const unauthorized = {
  title: 'Authentication is required or invalid',
  status: 401,
  code: 'UNAUTHORIZED',
};

const unexpected = {
  title: 'Unexpected server error',
  status: 500,
  code: 'INTERNAL_SERVER_ERROR',
};

function renderApplication() {
  return render(
    <AppProviders>
      <App />
    </AppProviders>,
  );
}

afterEach(() => {
  cleanup();
  authStore.getState().clearSession();
  queryClient.clear();
  api.interceptors.request.clear();
  api.interceptors.response.clear();
});

describe('admin authentication', () => {
  it('protects /admin and sends unauthenticated users to login', async () => {
    window.history.pushState({}, '', '/admin');
    renderApplication();

    expect(
      await screen.findByRole('heading', { name: 'Acesso administrativo' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Dashboard mensal' }),
    ).not.toBeInTheDocument();
  });

  it('logs in with valid credentials and opens the admin shell', async () => {
    window.history.pushState({}, '', '/login');
    const user = userEvent.setup();
    renderApplication();

    await screen.findByRole('heading', { name: 'Acesso administrativo' });
    await user.type(screen.getByLabelText('Senha'), 'admin');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(
      await screen.findByRole('heading', { name: 'Dashboard mensal' }),
    ).toBeInTheDocument();
    expect(screen.getByText('admin')).toBeInTheDocument();
  });

  it('shows a generic invalid-credentials error and clears the password', async () => {
    server.use(
      http.post('*/api/auth/login', () =>
        HttpResponse.json(unauthorized, { status: 401 }),
      ),
    );
    window.history.pushState({}, '', '/login');
    const user = userEvent.setup();
    renderApplication();

    await screen.findByRole('heading', { name: 'Acesso administrativo' });
    const password = screen.getByLabelText('Senha');
    await user.type(password, 'wrong');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(
      await screen.findByText(
        'Não foi possível entrar. Confira seus dados e tente novamente.',
      ),
    ).toBeInTheDocument();
    expect(password).toHaveValue('');
  });

  it('shows the unexpected server error state and prevents duplicate submission', async () => {
    let attempts = 0;
    server.use(
      http.post('*/api/auth/login', () => {
        attempts += 1;
        return HttpResponse.json(unexpected, { status: 500 });
      }),
    );
    window.history.pushState({}, '', '/login');
    const user = userEvent.setup();
    renderApplication();

    await screen.findByRole('heading', { name: 'Acesso administrativo' });
    await user.type(screen.getByLabelText('Senha'), 'admin');
    const submit = screen.getByRole('button', { name: 'Entrar' });
    await user.dblClick(submit);

    expect(
      await screen.findByText(
        'Não foi possível concluir o acesso agora. Tente novamente em instantes.',
      ),
    ).toBeInTheDocument();
    expect(attempts).toBe(1);
  });

  it('restores a valid refresh session after loading', async () => {
    server.use(
      http.post('*/api/auth/refresh', () => HttpResponse.json(session)),
    );
    window.history.pushState({}, '', '/admin');
    renderApplication();

    expect(
      await screen.findByRole('heading', { name: 'Dashboard mensal' }),
    ).toBeInTheDocument();
    expect(screen.getByText('admin')).toBeInTheDocument();
  });

  it('preserves session restoration state and retries a temporary failure', async () => {
    server.use(
      http.post('*/api/auth/refresh', () =>
        HttpResponse.json(unexpected, { status: 503 }),
      ),
    );
    window.history.pushState({}, '', '/admin');
    const user = userEvent.setup();
    renderApplication();

    expect(
      await screen.findByRole('heading', {
        name: 'Não foi possível carregar',
      }),
    ).toBeInTheDocument();
    expect(authStore.getState().status).toBe('restoring');

    server.use(
      http.post('*/api/auth/refresh', () => HttpResponse.json(session)),
    );
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(
      await screen.findByRole('heading', { name: 'Dashboard mensal' }),
    ).toBeInTheDocument();
    expect(authStore.getState().status).toBe('authenticated');
  });

  it('clears the session and redirects when one refresh retry fails', async () => {
    server.use(
      http.post('*/api/auth/refresh', () => HttpResponse.json(session)),
    );
    window.history.pushState({}, '', '/admin');
    renderApplication();
    await screen.findByRole('heading', { name: 'Dashboard mensal' });

    server.use(
      http.get('*/api/auth/me', () =>
        HttpResponse.json(unauthorized, { status: 401 }),
      ),
      http.post('*/api/auth/refresh', () =>
        HttpResponse.json(unauthorized, { status: 401 }),
      ),
    );

    await act(async () => {
      await expect(getCurrentAdmin()).rejects.toBeDefined();
    });
    expect(
      await screen.findByRole('heading', { name: 'Acesso administrativo' }),
    ).toBeInTheDocument();
    expect(authStore.getState().status).toBe('unauthenticated');
  });

  it('calls logout, clears local state, and returns to login', async () => {
    server.use(
      http.post('*/api/auth/refresh', () => HttpResponse.json(session)),
    );
    window.history.pushState({}, '', '/admin');
    const user = userEvent.setup();
    renderApplication();
    await screen.findByRole('heading', { name: 'Dashboard mensal' });

    await user.click(screen.getByRole('button', { name: 'Sair' }));

    expect(
      await screen.findByRole('heading', { name: 'Acesso administrativo' }),
    ).toBeInTheDocument();
    expect(authStore.getState().status).toBe('unauthenticated');
  });

  it('does not attach admin credentials to public API paths', async () => {
    let authorization: string | null = null;
    server.use(
      http.get('*/api/public/interceptor-test', ({ request }) => {
        authorization = request.headers.get('authorization');
        return HttpResponse.json({ ok: true });
      }),
    );
    authStore.getState().setAuthenticated('test-access-token');
    const removeInterceptors = installAuthInterceptors({
      onSession: () => undefined,
      onRefreshFailure: () => undefined,
    });

    await expect(api.get('/public/interceptor-test')).resolves.toMatchObject({
      data: { ok: true },
    });
    expect(authorization).toBeNull();
    removeInterceptors();
  });
});
