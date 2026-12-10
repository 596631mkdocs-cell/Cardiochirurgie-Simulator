import { configDefaults, defineConfig } from 'vitest/config';
import { ZWARE_TESTEN } from './vitest.zwaar';

export default defineConfig({
  test: {
    include: ['packages/*/test/**/*.test.ts', 'content/test/**/*.test.ts', 'apps/web/src/**/*.test.ts'],
    // The long-running suites run in their own step: `pnpm test:zwaar` (vitest.zwaar.config.ts).
    exclude: [...configDefaults.exclude, ...ZWARE_TESTEN],
    environment: 'node',
    testTimeout: 60_000,
    hookTimeout: 120_000,
    // The analysis suites are CPU-bound for tens of seconds. With the default worker count the CI runner can starve
    // the worker heartbeat and vitest fails with "Timeout calling onTaskUpdate" although every test passes.
    pool: 'forks',
    poolOptions: { forks: { minForks: 1, maxForks: 2 } },
  },
});
