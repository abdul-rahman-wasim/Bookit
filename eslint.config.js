import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Services may share code only through packages/* (the contract), never by importing another app.
const APPS = 'booking-service|notification-service|reminder-job|web';

export default defineConfig(
  { ignores: ['**/dist/', '**/coverage/'] },
  {
    files: ['**/*.js'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    // Type-aware rules catch async bugs plain linting misses, e.g. a promise that is never awaited.
    extends: [js.configs.recommended, tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      globals: globals.node,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // A leading underscore marks a parameter that must exist but isn't used,
      // e.g. `_next` in Express error handlers, which Express detects by arity.
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['apps/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@bookit/*', '!@bookit/contracts'],
              message: 'Apps may import only shared packages, not other apps.',
            },
            {
              regex: `^(\\.\\./)+(apps|packages|${APPS})(/|$)`,
              message:
                'Import shared code by package name (@bookit/contracts), not a relative path.',
            },
          ],
        },
      ],
    },
  },
);
