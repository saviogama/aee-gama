import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { AppProviders } from './providers/AppProviders';

describe('bootstrap application', () => {
  it('renders the root route', () => {
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    );

    expect(
      screen.getByRole('heading', { name: 'AEE Gestão' }),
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
