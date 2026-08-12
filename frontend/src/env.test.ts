import { describe, expect, it } from 'vitest';
import { parseEnv } from './env-parser';

describe('frontend environment', () => {
  it('rejects an invalid required API URL', () => {
    expect(() => parseEnv({ VITE_API_URL: 'not-a-url' })).toThrow(
      /VITE_API_URL/,
    );
  });

  it('accepts the exact same-origin production API base', () => {
    expect(parseEnv({ VITE_API_URL: '/api' }).VITE_API_URL).toBe('/api');
  });

  it.each([
    '/other',
    '/api/',
    'ftp://example.com/api',
    'https://example.com/api/',
    'https://example.com/api?target=other',
    'https://example.com/api#fragment',
    'https://user:password@example.com/api',
  ])('rejects unsupported API base %s', (value) => {
    expect(() => parseEnv({ VITE_API_URL: value })).toThrow(/VITE_API_URL/);
  });

  it('defaults MSW to disabled', () => {
    expect(
      parseEnv({ VITE_API_URL: 'http://127.0.0.1:8080/api' }).VITE_ENABLE_MSW,
    ).toBe(false);
  });
});
