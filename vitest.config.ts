import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  envDir: false,
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
    },
  },
  test: {
    environment: 'node',
    exclude: ['**/.local-db/**', 'tests/integration/**'],
    include: ['tests/**/*.test.ts'],
  },
});
