import path from 'node:path';

import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      globals: true,
      alias: {
        '@': path.resolve(process.cwd(), 'src'),
      },
    },
  }),
);
