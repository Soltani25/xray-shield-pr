import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';

const cloudflareGlobals = {
  console: 'readonly',
  URL: 'readonly',
  Response: 'readonly',
  WebSocket: 'readonly',
  WebSocketPair: 'readonly',
  TextDecoder: 'readonly',
  Uint8Array: 'readonly',
  ArrayBuffer: 'readonly',
};

const nodeGlobals = {
  process: 'readonly',
  console: 'readonly',
  Buffer: 'readonly',
  URL: 'readonly',
  fetch: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
};

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'server/dist/**',
      'bin/**',
      '.xray-fixtures/**',
      // Pre-existing untracked scratch files that are not part of the app.
      'orig-store.ts',
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
    },
  },
  {
    files: ['functions/**/*.js', 'worker/**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: cloudflareGlobals,
    },
  },
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: nodeGlobals,
    },
  }
);
