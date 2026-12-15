import { defineConfig } from 'orval';
import { loadEnv } from 'vite';
const spec = process.env.OPENAPI_SPEC || loadEnv('development', process.cwd(), '').OPENAPI_SPEC;
if (!spec)
  throw new Error('Set OPENAPI_SPEC in .env or the environment before generating API clients.');
// ORVAL_OUT redirects output (used by `pnpm check:api` to generate into a
// temp dir and diff against the working tree instead of overwriting it).
const out = process.env.ORVAL_OUT?.replace(/\\/g, '/');
const target = out ? `${out}/endpoints/index.ts` : './src/api/endpoints/index.ts';
const schemas = out ? `${out}/models` : './src/api/models';
export default defineConfig({
  dtlx360: {
    input: { target: spec },
    output: {
      target,
      schemas,
      mode: 'tags-split',
      client: 'react-query',
      override: {
        mutator: { path: './src/api/mutator/custom-instance.ts', name: 'customInstance' },
      },
    },
  },
});
