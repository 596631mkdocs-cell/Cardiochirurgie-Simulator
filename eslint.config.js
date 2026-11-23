// ESLint flat config. The physio-engine gets `no-magic-numbers` so that clinical
// numbers cannot slip into code: they belong in the parameter register (§8.3).
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default tseslint.config(
  { ignores: ['**/dist/**', '**/node_modules/**', 'docs/**', 'e2e/out/**', 'release/**', 'scripts/dev/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: { ...reactHooks.configs.recommended.rules },
    languageOptions: { globals: globals.browser },
  },
  {
    // Engine must stay DOM-free and free of clinical constants.
    files: ['packages/physio-engine/src/**/*.ts'],
    ignores: ['packages/physio-engine/src/numerics.ts', 'packages/physio-engine/src/rng.ts'],
    rules: {
      'no-restricted-globals': ['error', 'window', 'document', 'localStorage', 'navigator'],
      'no-magic-numbers': [
        'error',
        {
          // Unit conversions and structural constants only (no clinical values).
          ignore: [-1, 0, 0.5, 1, 2, 3, 4, 10, 60, 100, 1000, 3600],
          ignoreArrayIndexes: true,
          ignoreDefaultValues: true,
        },
      ],
    },
  },
  {
    files: ['scripts/**', 'e2e/**', '*.config.*', 'eslint.config.js'],
    // e2e scripts also run code inside the page (page.evaluate), hence browser globals.
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
);
