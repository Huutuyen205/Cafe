import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  envDir: false,
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.test.ts'],
    exclude: ['**/.local-db/**'],
    pool: 'forks',
    maxWorkers: 4,
    fileParallelism: true,
    isolate: true,
    globalSetup: './tests/integration/cluster.ts',
    setupFiles: ['./tests/integration/database.ts'],
    hookTimeout: 60000,
    testTimeout: 30000,
  },
});
