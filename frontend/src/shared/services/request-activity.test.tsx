import { act, render, screen } from '@testing-library/react';
import type { AxiosAdapter, AxiosResponse } from 'axios';
import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SlowRequestIndicator } from '@/shared/components/SlowRequestIndicator';
import { http } from './http';
import {
  clearRequestActivity,
  installRequestActivityTracking,
} from './request-activity';

function controlledAdapter() {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const adapter: AxiosAdapter = async (config) => {
    await gate;
    return {
      data: { ok: true },
      status: 200,
      statusText: 'OK',
      headers: new AxiosHeaders(),
      config,
    } satisfies AxiosResponse;
  };
  return { adapter, release };
}

function controlledErrorAdapter() {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const adapter: AxiosAdapter = async (config) => {
    await gate;
    throw new AxiosError('Network error', 'ERR_NETWORK', config);
  };
  return { adapter, release };
}

afterEach(() => {
  clearRequestActivity();
  vi.useRealTimers();
});

describe('slow request activity', () => {
  it('stays hidden for normal requests and appears after four seconds', async () => {
    vi.useFakeTimers();
    const removeTracking = installRequestActivityTracking();
    const controlled = controlledAdapter();
    render(<SlowRequestIndicator />);

    const request = http.get('/activity-test', {
      adapter: controlled.adapter,
    });
    await act(() => vi.advanceTimersByTimeAsync(3_999));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(screen.getByRole('status')).toHaveTextContent('Carregando…');

    controlled.release();
    await act(async () => {
      await request;
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    removeTracking();
  });

  it('remains visible until all concurrent slow requests finish', async () => {
    vi.useFakeTimers();
    const removeTracking = installRequestActivityTracking();
    const first = controlledAdapter();
    const second = controlledAdapter();
    render(<SlowRequestIndicator />);

    const firstRequest = http.get('/first-slow-request', {
      adapter: first.adapter,
    });
    const secondRequest = http.get('/second-slow-request', {
      adapter: second.adapter,
    });
    await act(() => vi.advanceTimersByTimeAsync(4_000));
    expect(screen.getByRole('status')).toBeInTheDocument();

    first.release();
    await act(async () => {
      await firstRequest;
    });
    expect(screen.getByRole('status')).toBeInTheDocument();

    second.release();
    await act(async () => {
      await secondRequest;
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    removeTracking();
  });

  it('clears the indicator when a slow request fails', async () => {
    vi.useFakeTimers();
    const removeTracking = installRequestActivityTracking();
    const controlled = controlledErrorAdapter();
    render(<SlowRequestIndicator />);

    const request = http.get('/failing-slow-request', {
      adapter: controlled.adapter,
    });
    await act(() => vi.advanceTimersByTimeAsync(4_000));
    expect(screen.getByRole('status')).toBeInTheDocument();

    controlled.release();
    await act(async () => {
      await expect(request).rejects.toBeDefined();
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    removeTracking();
  });
});
