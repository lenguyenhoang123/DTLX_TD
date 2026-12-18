# Run 008 — regression and isolated school QA preparation (2026-12-17)

## Executed evidence
- FE pnpm test: exit 0, 46 files passed, 1 skipped; 413 tests passed, 1 skipped, 0 failed.
- Role model contract 30/30, customer menu 21/21, customer navigation 23/23, live school login unit tests 12/12, school supervision adapter 4/4.
- BE go test ./internal/modules/finance -run TestBQA_V34 -count=1 -v: exit 0; scope 10 subcases, date window and pass-rate tests passed.
- BE go build ./...: exit 0; repeated after adding scratch launcher, exit 0.
- No test expectation relaxation or permission change.

## First attempt on 2026-12-17

The first provision-only run timed out after 240 seconds before confirming migrations or seed data. It reported directory `DTLX-customer-qa-1471660796`. A TCP check subsequently found a listener on 55432 with unknown ownership. The launcher now excludes that port. The combined browser command with an absolute FE checkout path was blocked by workspace isolation.

## Verified rerun on 2026-12-18

- FE `pnpm test` exited 0. 46 files and 413 tests passed. The opt-in live smoke test in `src/auth/real-e2e.test.ts` stayed skipped.
- BE `go test ./internal/modules/finance -run TestBQA_V34 -count=1 -v` exited 0. All three tests passed, including the ten scope cases.
- BE `go build ./...` exited 0 after the launcher changes. Both checkouts passed `git diff --check` with line-ending warnings on existing files.
- BE `go run ./scripts/customerqa` exited 0. A fresh PostgreSQL cluster in `%LOCALAPPDATA%\DTLX-customer-qa-3450925033` used `127.0.0.1:55433`. Both the maintenance and target connections verified TLS, data directory, address, port, user and database before writing. All 17 migrations ran on `dtlx_customer_qa_test`.
- Database checks found 19 distinct active roles and 19 accounts with no extra grants, no pending password reset and no OWNER. All username and role pairs matched the FE reference. Three portal accounts were linked to the matching synthetic entities in QA_A. The two enrollments were matched to different campuses.
- The real BE router processed login, organization metadata and logout in process for 19/19 accounts. Four additional reads of `/api/v1/dashboard/me` confirmed two students in training across the school for BOARD_CHAIRMAN, BOARD_MEMBER and PRINCIPAL. VICE_PRINCIPAL saw one student in QA_A and no whole-school totals.
- The launcher stopped only its own cluster, retained the data directory and kept generated credentials in memory only. It did not connect to the previous listener, read the application database configuration or start external integrations.

## Reproduction

Run `go run ./scripts/customerqa` from the BE checkout with Windows PostgreSQL tools on PATH. Each invocation initializes a fresh cluster on an available loopback port in 55433–55463. It never reuses a data directory. The default mode runs API checks without opening an HTTP listener. The FE preflight checks bind availability for 5174 and 8082 and reports credential presence only.

## Open acceptance checks

The API returned 20 entries in `active_roles`, including OWNER. The BE OpenAPI schema and `TestActiveRoles_All20_AnyModel` explicitly require the unified set. The guarded browser suite expects exactly the 19 customer roles. Its strict assertion remains unchanged. SQL provisioning and API session checks passed. Browser login and the 64 priority role/menu cases remain unverified. Full Quality Gate and visual acceptance remain open.
