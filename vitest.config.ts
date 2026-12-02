import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    fileParallelism: false,
    testTimeout: 30000,
    setupFiles: ['src/__tests__/setupEnv.ts'],
    include: ['src/**/*.test.ts'],
  },
});
