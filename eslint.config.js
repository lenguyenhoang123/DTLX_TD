import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  // Nested Git worktrees are separate checkouts, not part of this repository's lint scope.
  { ignores: ['dist', 'coverage', '.vite', 'public', 'src/api/endpoints', 'src/api/models', '.kilo/worktrees/**'] },
  { ...js.configs.recommended, files: ['**/*.{js,ts,tsx}'] },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  { files: ['*.config.{js,ts}', 'eslint.config.js'], languageOptions: { globals: globals.node } },
  prettier,
);
