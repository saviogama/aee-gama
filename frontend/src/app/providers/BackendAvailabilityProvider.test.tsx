import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { waitForBackendReadiness } from '@/shared/services/backend-availability';
import { BackendAvailabilityProvider } from './BackendAvailabilityProvider';

vi.mock('@/shared/services/backend-availability', () => ({
  waitForBackendReadiness: vi.fn(),
}));

const readiness = vi.mocked(waitForBackendReadiness);

beforeEach(() => {
  readiness.mockReset();
});

describe('BackendAvailabilityProvider', () => {
  it('shows a simple loading screen until readiness succeeds', async () => {
    let resolveReadiness!: (available: boolean) => void;
    readiness.mockReturnValue(
      new Promise((resolve) => {
        resolveReadiness = resolve;
      }),
    );

    render(
      <BackendAvailabilityProvider>
        <p>Application content</p>
      </BackendAvailabilityProvider>,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Carregando…');
    expect(screen.queryByText('Application content')).not.toBeInTheDocument();
    resolveReadiness(true);
    expect(await screen.findByText('Application content')).toBeInTheDocument();
  });

  it('retries from the unavailable state without changing the URL', async () => {
    readiness.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    window.history.pushState({}, '', '/p/public-token');
    const user = userEvent.setup();

    render(
      <BackendAvailabilityProvider>
        <p>Application content</p>
      </BackendAvailabilityProvider>,
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Não foi possível carregar',
      }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByText('Application content')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/p/public-token');
    expect(readiness).toHaveBeenCalledTimes(2);
  });
});
