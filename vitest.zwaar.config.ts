import { defineConfig } from 'vitest/config';
import { ZWARE_TESTEN } from './vitest.zwaar';

// Only the long-running suites (see vitest.zwaar.ts); `pnpm test` runs everything else.
export default defineConfig({
  test: {
    include: ZWARE_TESTEN,
    environment: 'node',
    testTimeout: 120_000,
    hookTimeout: 120_000,
    // Vitest 3.2.7 reports `Timeout calling "onTaskUpdate"` for suites that block the worker for long;
    // every test passes, but the run exits 1. Only this heavy run ignores such unhandled errors; failing
    // tests still fail it, and `pnpm test` (vitest.config.ts) stays strict. Decision of the user, 11 Dec 2026.
    dangerouslyIgnoreUnhandledErrors: true,
    pool: 'forks',
    poolOptions: { forks: { minForks: 1, maxForks: 2 } },
  },
});
