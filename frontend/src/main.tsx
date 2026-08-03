import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { env } from './env';
import { App } from './app/App';
import { AppProviders } from './app/providers/AppProviders';
import { worker } from './shared/api/mocks/browser';
import './styles/index.css';

async function bootstrap() {
  if (env.VITE_ENABLE_MSW) {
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
