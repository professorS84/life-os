import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist', 'dev-dist', 'private', 'src/data/database.types.ts'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      // Architecture rule: Supabase is only reachable through src/data/*.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@supabase/*', '**/data/client'],
              message: 'Use repository functions from src/data/* instead of calling Supabase.',
            },
          ],
        },
      ],
    },
  },
  { files: ['src/data/**/*.ts'], rules: { 'no-restricted-imports': 'off' } },
  // Supabase Edge Functions run on Deno, outside the Vite build.
  { files: ['supabase/functions/**/*.ts'], languageOptions: { globals: { Deno: 'readonly' } } },
  // Service worker additions in public/ (imported by the generated sw.js).
  { files: ['public/**/*.js'], languageOptions: { globals: globals.serviceworker } },
)
