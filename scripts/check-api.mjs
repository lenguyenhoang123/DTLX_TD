// Freshness gate: regenerate the Orval client into a temp dir and diff it
// against src/api — catches spec↔client drift without touching the working
// tree. Fails on new, deleted, or modified generated files.
import { execSync } from 'node:child_process';
import {
  mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const tmp = mkdtempSync(join(tmpdir(), 'orval-check-'));
let failed = false;

function* walk(dir) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) yield* walk(p);
    else yield p;
  }
}

// Generating outside src/api makes orval resolve the mutator import as an
// absolute path — normalize it back to the canonical relative form so the
// diff compares content, not paths.
function normalizeMutatorImports(root) {
  for (const f of walk(root)) {
    if (!f.endsWith('.ts')) continue;
    const src = readFileSync(f, 'utf8');
    const fixed = src.replace(
      /from '[^']*mutator\/custom-instance'/g,
      "from '../../mutator/custom-instance'",
    );
    if (fixed !== src) writeFileSync(f, fixed);
  }
}

try {
  execSync('orval --config orval.config.ts', {
    stdio: 'inherit',
    env: { ...process.env, ORVAL_OUT: tmp },
  });
  normalizeMutatorImports(tmp);
  for (const sub of ['endpoints', 'models']) {
    try {
      execSync(
        `git diff --no-index --exit-code "src/api/${sub}" "${join(tmp, sub)}"`,
        { stdio: 'inherit' },
      );
    } catch {
      failed = true;
    }
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
if (failed) {
  console.error(
    '\ncheck:api FAILED — src/api is stale vs the OpenAPI spec. Run `pnpm gen:api` and commit the result.',
  );
  process.exit(1);
}
console.log('check:api OK — generated client is in sync with the spec.');
