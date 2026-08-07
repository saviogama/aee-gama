import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { AppProviders } from './providers/AppProviders';

describe('application composition', () => {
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
