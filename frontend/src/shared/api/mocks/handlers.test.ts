import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from './server';

describe('health network mock', () => {
  it('implements the getHealth contract at the network boundary', async () => {
    const response = await fetch('http://localhost:8080/api/health');
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ status: 'ok' });
  });

  it('can override the network response without application branching', async () => {
    server.use(
      http.get('*/api/health', () =>
        HttpResponse.json({ status: 'degraded' }, { status: 503 }),
      ),
    );
    const response = await fetch('http://localhost:8080/api/health');
    expect(response.status).toBe(503);
  });
});
