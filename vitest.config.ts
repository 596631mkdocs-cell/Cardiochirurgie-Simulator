import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/test/**/*.test.ts', 'content/test/**/*.test.ts', 'apps/web/src/**/*.test.ts'],
    environment: 'node',
    testTimeout: 60_000,
    hookTimeout: 120_000,
    // The analysis suites are CPU-bound for tens of seconds. With the default worker count the CI runner (2 vCPU)
    // starves the worker heartbeat and vitest fails with "Timeout calling onTaskUpdate" although every test passes.
    pool: 'forks',
    poolOptions: { forks: { minForks: 1, maxForks: 2 } },
  },
});
