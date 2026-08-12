import { z } from 'zod';

const envSchema = z.object({
  VITE_API_URL: z.string().refine((value) => {
    if (value === '/api') return true;
    try {
      const url = new URL(value);
      return (
        ['http:', 'https:'].includes(url.protocol) &&
        !url.username &&
        !url.password &&
        !url.search &&
        !url.hash &&
        !value.endsWith('/')
      );
    } catch {
      return false;
    }
  }, 'VITE_API_URL must be /api or an absolute HTTP(S) URL'),
  VITE_ENABLE_MSW: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
});

export type AppEnv = z.infer<typeof envSchema>;

export function parseEnv(input: Record<string, unknown>): AppEnv {
  const result = envSchema.safeParse(input);
  if (!result.success) {
    throw new Error(`Invalid frontend environment: ${result.error.message}`);
  }
  return result.data;
}
