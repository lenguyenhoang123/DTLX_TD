# Fidelity V3 — run 004, 17/12/2026

Reference: customer index(5).html, stageCalc/ltDone lines 944–960, vQuytrinh lines 1143–1151; PDF v1.0 §4.1, §4.2, §7.8, CN-C14. Existing customer oracle unchanged. This is incremental work, not acceptance for all 39 screens / 55 CN.

## Implemented
- SCHOOL_ATTACHED CustomerWorkflowPage uses nine stage summary cards, per-course table (non-closed courses), responsibilities table. Fetches all paginated courses and stats with bounded concurrency; validates counts, no demo data. Deep links only when user has students route and enrollment:read. INDEPENDENT retains previous page.
- BE student/customer_stage.go: automatic 3→4 on existing authorized manual progress save, in the same locked transaction, with audit. Uses validated snapshot. Manual 3→4 blocked unless theory target met in SCHOOL_ATTACHED. Independent behavior unchanged. No new permission grants. No bypass of intake, report1 or exam operations.
- BE tests: 4 gate cases and 7 manual-save cases, including missing config, no skip, exam preservation and independent behavior. FE 3 overview tests: aggregate, empty, invalid counts.

## Evidence
pnpm typecheck exit 0; pnpm lint exit 0 (8 warnings); pnpm test 364 passed, 1 skipped, 0 failed; pnpm build exit 0. BE go test ./internal/modules/student -run TestBQA -count=1 exit 0; go build ./... exit 0. No production access or DB mutation; no commits/push/deploy.
Preflight 5174=false, 8082=false, credentials 0/19, scratch attestation false. E2E/visual/DB integration/SonarQube not run; full gate BLOCKED.

## Remaining differences
- The UI still reads stored workflow_step via course stats; not yet a full automatic projection from all stageCalc facts. Only manual progress save auto-advances 3→4. Imports, schedule results, start-date rollover, correction of prior progress, stages 5–9 and authoritative exam/retake precedence need coordinated implementation across service/query/filter/export/portal. Do not claim automatic 9 stages.
- HTML stageCalc returns 9 for gplx; PDF CN-E03 says pass → stage 9, waiting for license. Keep distinct authoritative pass/issuance facts; no inference of issued license.
- Overview counts enrollments rather than demo students; verify duplicate-enrollment semantics with actual QA data.
- Other screen fidelity, scope, permissions and earlier unresolved CN-C01/C15/D03/G03 remain. No changes to sensitive permissions. Verify actual role/route coverage and visual baseline before acceptance.
