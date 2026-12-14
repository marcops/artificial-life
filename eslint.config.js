import js from '@eslint/js';
import globals from 'globals';

export default [
  js.configs.recommended,
  {
    rules: {
      'max-lines-per-function': ['error', { max: 30 }],
      'max-depth': ['error', 3],
      'no-shadow': 'error',
      'no-var': 'error',
      'prefer-const': 'error',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      curly: ['error', 'multi-line'],
    },
  },
  {
    files: ['src/main.js', 'src/render/**/*.js', 'src/ui/**/*.js'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['src/simulation/**/*.js'],
    rules: { 'no-restricted-imports': ['error', { patterns: ['../*'] }] },
  },
  { files: ['src/storage/database.js'], languageOptions: { globals: { indexedDB: 'readonly' } } },
  { files: ['src/worker.js'], languageOptions: { globals: globals.worker } },
  { files: ['preview.js', 'tests/**/*.js'], languageOptions: { globals: globals.node } },
];
