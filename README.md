# DTLX360 Frontend

Frontend for **DTLX360**, a management system for driving-training centres and schools (_hệ thống quản lý trung tâm đào tạo lái xe_). One SPA serves three audiences:

- **Public site**: training centre and sign-in page (`/`), online admissions (`/tuyen-sinh`) and application status lookup (`/tuyen-sinh/tra-cuu`).
- **Role workspaces**: authenticated back-office screens for each staff role (director, accountant, document staff, technician, instructors, investors, school roles, and others).
- **Previews**: data-free demo and role-preview routes used for design review and QA.

**Stack:** React 18, TypeScript, Vite 7, Tailwind CSS (shadcn/ui conventions, Radix), React Router 7, TanStack Query and Table, Zustand, Axios, React Hook Form with Zod, Orval (OpenAPI client generation), Vitest and Playwright.

---

## Quick start

Requirements: **Node.js 20.19+ or 22.12+** (Node 22 LTS recommended) and **pnpm** (the repo uses `pnpm-lock.yaml`).

```bash
pnpm install
cp .env.example .env.local     # then edit values
pnpm dev                       # http://localhost:5173
```

For a working login you need the backend API running (the local default is `http://localhost:8080`). See the backend repository (`dtlx360-be`) for setup.

## Environment variables

All `VITE_*` variables are **public**: they are embedded into the bundle at build time. Never put secrets in them.

| Variable                        | Required | Purpose                                                                                                              |
| ------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL`             | yes      | Backend **origin** only, e.g. `http://localhost:8080`. Do **not** append `/api/v1`: generated endpoints include it.  |
| `VITE_ADMIN_DEMO`               | no       | `true` / `1` / `yes` keeps the public, data-free demo workspace (`/demo`) enabled. Leave empty for real deployments. |
| `VITE_SITE_URL`                 | no       | Overrides the official public origin in `src/configs/brand.ts` (HTTPS, no path). `off` blocks indexing. See [SEO](#seo). |
| `VITE_GOOGLE_SITE_VERIFICATION` | no       | Google Search Console HTML-tag token.                                                                                |
| `OPENAPI_SPEC`                  | codegen  | Path or URL of the backend OpenAPI document, used by `pnpm gen:api` and `pnpm check:api`.                            |

Ask the backend team for shared DEV hosts. Don't commit them.

## Scripts

| Command              | Purpose                                                                    |
| -------------------- | -------------------------------------------------------------------------- |
| `pnpm dev`           | Vite dev server on port 5173                                               |
| `pnpm build`         | Type-check (`tsc -b`) and production bundle into `dist/`                   |
| `pnpm preview`       | Serve the production bundle locally                                        |
| `pnpm typecheck`     | TypeScript only                                                            |
| `pnpm lint`          | ESLint                                                                     |
| `pnpm format`        | Prettier (write); `pnpm format:check` checks only                          |
| `pnpm test`          | Vitest (unit tests in `src/**` and `tests/**`)                             |
| `pnpm test:watch`    | Vitest in watch mode                                                       |
| `pnpm test:coverage` | Vitest with V8 coverage (text and lcov in `coverage/`)                     |
| `pnpm gen:api`       | Regenerate the React Query client from `OPENAPI_SPEC`                      |
| `pnpm check:api`     | Regenerate into a temp dir and fail if `src/api` has drifted from the spec |

Before opening a merge request, run at least `pnpm typecheck && pnpm lint && pnpm test`.

## Project structure

```
src/
  api/
    endpoints/   Orval-generated React Query hooks, one folder per OpenAPI tag (generated, do not hand-edit)
    models/      Orval-generated types (generated)
    mutator/     customInstance: the Orval mutator every generated call goes through
    *.ts         Hand-written adapters and extensions (admissions, auth, exports, ...)
  auth/          Session storage, token refresh, guards, permission model, role workspaces
  components/
    features/    Feature modules: admin/, admissions/, practice/, role-preview/, training/
    layout/      App shells
    providers/   Query client, router and other providers
    shared/, ui/ Reusable components and shadcn-style primitives
  configs/       App config (base.ts), route table (app-routes.ts), HTML-fidelity menu model
  hooks/         Shared hooks (auth, permissions, server-side lists, paged lookups)
  lib/           Axios client, API errors and validation, SEO helpers, domain utilities
  pages/         Route-level pages that don't belong to a feature (login, errors)
  routes/        Route tree (index.tsx)
  stores/        Zustand stores (auth)
tests/unit/      Cross-cutting unit tests (role and menu contracts, hooks, components)
qa/business/     Playwright business-QA harness (see below)
scripts/         check-api.mjs, visual-qa.mjs
docs/            Requirement matrices, fidelity audits, QA run reports, backend OpenAPI snapshot
public/          Landing assets, practice question bank, OG image
```

Import aliases: `@/`, `@api/`, `@components/`, `@hooks/`, `@lib/`, `@stores/`, `@configs/`, `@constants/`, `@utils/` (defined in `vite.config.ts` and `tsconfig.app.json`).

## Routing

Defined in [src/routes/index.tsx](src/routes/index.tsx), with slugs and paths in [src/configs/app-routes.ts](src/configs/app-routes.ts).

| Path                                 | Access | Notes                                                                |
| ------------------------------------ | ------ | -------------------------------------------------------------------- |
| `/`                                  | public | Training centre and sign-in page; signed-in users go to their workspace |
| `/tuyen-sinh`, `/tuyen-sinh/tra-cuu` | public | Online admission form and status lookup                              |
| `/login`                             | guest  | `GuestGuard` redirects signed-in users                               |
| `/change-password`                   | auth   |                                                                      |
| `/<page-slug>`                       | auth   | Role workspace pages, e.g. `/students`. Visibility is per permission |
| `/demo/:page?`                       | public | Only when `VITE_ADMIN_DEMO` is on. No session, no API calls          |
| `/role-preview/:role?/:page?`        | public | Static role previews for design and QA                               |
| `/403`, `/500`, `*`                  | public | Error pages                                                          |

Legacy `/admin/*` and `/preview/*` URLs redirect to the current routes. `/index.html` redirects to `/`, and the legacy `/#dangky` and `/#tracuu` links lead to the admissions and status lookup pages respectively.

## Authentication and authorization

- **Session**: the backend returns a bearer access token and refresh token in the response body. They are stored in `localStorage` (`dtlx360.auth`) so tabs share one session. Logout and login sync across tabs via the `storage` event ([src/auth/session.ts](src/auth/session.ts)).
- **Refresh**: the backend rotates the refresh token on every call and revokes the whole session if a rotated token is reused. [src/auth/refresh.ts](src/auth/refresh.ts) therefore runs a single refresh at a time per tab and serialises refreshes across tabs with `navigator.locks`. Don't add other code paths that call `/auth/refresh`.
- **Guards**: `AuthGuard`, `GuestGuard` and `PermissionGuard` in [src/auth/](src/auth/).
- **Permissions (hybrid RBAC)**: [src/auth/permissions.ts](src/auth/permissions.ts) mirrors the backend's baseline role matrix. Per-user `extra_permissions` and role definitions loaded from the org/RBAC catalogue extend it, but never beyond known codes. These checks **only control menu and route visibility**. The backend enforces every permission. Keep the mirror in sync when backend permissions change.
- **Roles**: 20 roles (`UserRole` in `src/api/models`), covering centre roles (`SYSTEM_ADMIN`, `OWNER`, `DIRECTOR`, `ACCOUNTANT`, `TEACHER`, `STUDENT`, ...) and school-attached roles (`PRINCIPAL`, `ADMISSIONS_STAFF`, `EXAM_STAFF`, ...). [src/auth/role-workspaces.ts](src/auth/role-workspaces.ts) describes each role's workflow. These descriptions are not grants.

## Working with the API

1. Point `OPENAPI_SPEC` at the backend spec (default: `../dtlx360-be/docs/openapi.yaml`).
2. Run `pnpm gen:api`. This rewrites `src/api/endpoints/` and `src/api/models/`.
3. Review the diff, then commit the generated files together with the code that uses them.

`pnpm check:api` fails if the committed client differs from what the spec would generate. Run it after pulling backend changes. Put hand-written API logic in `src/api/*.ts` or feature modules, never in generated folders.

All generated calls go through `customInstance` ([src/api/mutator/](src/api/mutator/)), which forwards to the shared `apiClient` ([src/lib/axios.ts](src/lib/axios.ts)). `apiClient` attaches the token and refreshes it on 401. `customInstance` turns every failure into an `ApiError` ([src/lib/api-error.ts](src/lib/api-error.ts)).

## Testing

- **Unit tests**: `pnpm test`. Files are `*.test.ts(x)` next to the source or under `tests/unit/`.
- **Live API smoke test** (opt-in, runs against a real backend):
  ```bash
  E2E=1 E2E_USER=<user> E2E_PASS=<pass> pnpm vitest run src/auth/real-e2e.test.ts
  ```
- **Business QA (Playwright)**: `qa/business/` signs in as each school role and checks menus against the customer reference. It is read-only: it blocks non-GET business requests and any origin other than `localhost:5174` and `localhost:8082`. It refuses to start unless `DTLX_QA_SCRATCH_CONFIRMED=1`, which confirms that an **isolated scratch database with synthetic data** is running. Run `node qa/business/preflight.mjs` first to check ports and credentials (`DTLX_QA_PASSWORD_<ROLE>`). Results go in `docs/BUSINESS_QA_RUN_*.md`.
- **Visual QA**: `node --experimental-strip-types scripts/visual-qa.mjs` takes screenshots of role-preview pages at several viewport widths against a local dev server.

## Deployment

### Vercel

`vercel.json` serves `index.html` at `/`, rewrites `/tuyen-sinh` (with or without a trailing slash) to `tuyen-sinh.html`, and uses `app.html` for other SPA routes. It redirects `/practice` and `/index.html` to `/` and sends `X-Robots-Tag: noindex, nofollow` for login, application lookup and workspace routes. Set the `VITE_*` variables in the Vercel project settings. Changing them requires a rebuild.

### Docker and Nginx

```bash
docker build \
  --build-arg VITE_API_BASE_URL=https://api.example.invalid \
  --build-arg VITE_SITE_URL=https://training.example.com \
  -t dtlx360-fe .
docker run --rm -p 8080:80 dtlx360-fe
```

> **Note:** the current `Dockerfile` still copies `package-lock.json` and runs `npm ci`, but the project uses pnpm and has no npm lockfile. Update it to pnpm (for example with `corepack enable && pnpm install --frozen-lockfile`) before you rely on the image.

The bundled `nginx.conf` serves the same HTML entry points and redirects as Vercel, along with cached `/assets/`, `robots.txt` and `sitemap.xml` when present. It uses the original request path to apply `X-Robots-Tag` even when a URL has a query string. It returns **404 for `/api/`**. If you use a same-origin API, route `/api` to the backend at your gateway.

## SEO

Only `/` and `/tuyen-sinh` are indexable, and only in a production build with a valid public origin. The origin comes from `BRAND.siteUrl` in `src/configs/brand.ts`; `VITE_SITE_URL` (HTTPS, no subpath) overrides it. Set `VITE_SITE_URL=off` for staging builds that must not be indexed. Their distinct canonical URLs, Open Graph and Twitter tags, and JSON-LD are included in the initial HTML. The sitemap lists those two URLs. Without a valid origin, every page is `noindex`, `robots.txt` disallows crawling, and no sitemap is generated. The dev server also keeps `noindex`.

The application lookup (`/tuyen-sinh/tra-cuu`), admin, login, preview and error routes are always `noindex`. After deployment, check the HTML and headers of both indexable pages, `robots.txt` and `sitemap.xml`, then submit the sitemap in Google Search Console.

## Further reading

- [docs/MASTER_REQUIREMENT_MATRIX_V2.md](docs/MASTER_REQUIREMENT_MATRIX_V2.md): requirement coverage
- [docs/CUSTOMER_ROLE_MODEL_CONTRACT.md](docs/CUSTOMER_ROLE_MODEL_CONTRACT.md): role and menu contract with the customer
- [docs/HTML_FIDELITY_ALIGNMENT.md](docs/HTML_FIDELITY_ALIGNMENT.md): alignment with the customer HTML prototype
- [docs/legacy-migration.md](docs/legacy-migration.md): history of the migration from the customer prototypes
