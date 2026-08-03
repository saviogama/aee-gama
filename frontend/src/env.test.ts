import { describe, expect, it } from 'vitest';
import { parseEnv } from './env-parser';

describe('frontend environment', () => {
  it('rejects an invalid required API URL', () => {
    expect(() => parseEnv({ VITE_API_URL: 'not-a-url' })).toThrow(
      /VITE_API_URL/,
    );
  });

  it('defaults MSW to disabled', () => {
    expect(
      parseEnv({ VITE_API_URL: 'http://localhost:8080/api' }).VITE_ENABLE_MSW,
    ).toBe(false);
  });
});
