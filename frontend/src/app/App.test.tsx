import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { AppProviders } from './providers/AppProviders';

describe('application composition', () => {
  it('renders the login route after an unavailable refresh session', async () => {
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
