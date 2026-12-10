import { defineConfig } from 'vitest/config';
import { ZWARE_TESTEN } from './vitest.zwaar';

// Only the long-running suites (see vitest.zwaar.ts); `pnpm test` runs everything else.
export default defineConfig({
  test: {
    include: ZWARE_TESTEN,
    environment: 'node',
    testTimeout: 120_000,
    hookTimeout: 120_000,
    pool: 'forks',
    poolOptions: { forks: { minForks: 1, maxForks: 2 } },
  },
});
