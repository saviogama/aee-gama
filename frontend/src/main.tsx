import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { env } from './env';
import { App } from './app/App';
import { AppProviders } from './app/providers/AppProviders';
import './styles/index.css';

async function bootstrap() {
  if (import.meta.env.DEV && env.VITE_ENABLE_MSW) {
    const { worker } = await import('./shared/api/mocks/browser');
    await worker.start({ onUnhandledRequest: 'bypass' });
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <AppProviders>
        <App />
      </AppProviders>
    </StrictMode>,
  );
}

void bootstrap();
