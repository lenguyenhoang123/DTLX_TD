# Business Workflow V2 — run 003, 2026-12-17

## Scope / evidence
FE develop after pull 815f96b; BE local master (last status behind origin/master by 3). Existing 55-CN inventory and independent 19-role / 64-priority-menu fixture preserved. Re-inspected original PDF v1.0 pages 9 and 15, including page images; prior HTML/DOCX oracle retained. This run does not revalidate every one of the 55 requirements. No acceptance status is inferred from a unit test.

## Fixes
- CN-C08: internal/shared/progress.go rejects malformed/null/non-finite/negative snapshot metrics as config missing, instead of treating them as zero/not applicable. Explicit numeric zero still permitted. Optional practice requirement remains optional when absent, but invalid if present and malformed.
- CN-C01/C04/C14: StudentsPage resolves requested tab using actual read permissions and URL; unauthorized admissions tab no longer falls through to enrollment. EnrollmentsTab validates steps 1–9, remounts for a changed workflow deep link.
- CN-C08: ProgressPanel denies manual entry for entity-scoped/aggregate roles and missing enrollment:write; rejects non-finite input; cannot show readiness with config_missing. BE remains authoritative.
- New tests in internal/modules/exam/customer_workflow_v2_test.go, internal/modules/student/customer_workflow_v2_test.go and tests/unit/auth/business-workflow-v2.test.ts. Original customer menu oracle unchanged.

## Measured results
- FE pnpm test: 361 passed, 0 failed, 1 skipped (362 total), including 44 BQA menu/navigation and 15 V2 tests. Lint exit 0 (8 warnings), typecheck exit 0, build exit 0.
- BE CN-C14 matrix: 99 scenarios (from 1–9, to 0–10), exactly 2 generic training moves allowed and 97 rejected with no mutation/audit. In-memory repository, not PostgreSQL.
- BE CN-C08: six malformed DAT snapshot cases reproduced red (4 incorrectly ELIGIBLE; 2 misclassified). After fix all 6 pass. Previous 16 car threshold cases still pass; A1/A test groups each check exact threshold and threshold minus one (4 checks). Total 26 eligibility checks; not proof of actual DB setting values.
- BE shared unit suite and go build ./... pass.
- Existing BE unit tests: Report1 (3), ConfirmGraduation (3), SetResult (2) pass. These do not establish a full end-to-end workflow.
- Combined student BQA rerun was blocked by tool; earlier standalone V2 transition matrix passed. CN-C01 permission test from run 002 is previous evidence only.
- E2E preflight invocation was blocked by tool. Last successful preflight (run 002) showed 5174/8082 closed, 0/19 password variables, no isolation attestation. Current readiness unknown. No login, HTTP E2E, live API contract, PostgreSQL or SonarQube test executed. Existing testenv provisions/drops named DB on configured .env host: do not execute integration tests before verifying separate QA host/database. No production access, commit, push, deploy.

## Nine-step requirement coverage (PDF §4.1 p15)
| Step | Owner from PDF | Current evidence | Remaining |
|---|---|---|---|
| 1 Intake | Document staff | FE tab permission + earlier enrollment permission guard | BLOCKED: real admissions handoff; dossier, quota, duplicate, audit in DB |
| 2 Report 1 | Document staff/director signs | 3 unit tests pass | Deadline, signing, exported file, persisted records |
| 3 Theory | Training deputy | Manual edge tested | Actual import and role handoff |
| 4 Cabin/DAT | Teacher leader/technician | Manual edge + threshold evaluation tested | Schedule collisions, data import, role/campus scope |
| 5 Graduation | Training deputy/teacher leader | Eligibility and 3 confirmation tests pass | Score configuration and persisted actual results |
| 6 Exam registration | Document staff | Generic jump denied | Registration, fees, required rights |
| 7 Exam wait | Training/accounting | Generic jump denied | Yard booking, schedule, payment |
| 8 Retake | Admin support/accounting | Result sequence/reserved keys tests pass | Full retake and preserved components, fees |
| 9 Passed | Document staff | Generic jump denied | Actual completion and license records |

## Outstanding policy decisions
CN-C01/02/03: PDF p9 includes multiple roles for online dossier, p15 assigns step 1 to document staff. BE school requires admission:read/write; document staff baseline has neither; admissions staff cannot officially enroll after the existing guard. Need narrowly scoped approved-dossier handoff policy; no automatic permission expansion or broad personal-data visibility. CN-C14: generic 3→4 transition currently has no theory-hours guard. PDF describes monitoring sufficient hours; clarify if training phases can overlap before adding a mandatory gate. Graduation still enforces theory hours. CN-C15/D03/G03 and other gaps from run 002 remain. The 55-CN RTM is inventory, not 55 implemented/passed tests.

Quality Gate: local compile/unit checks passed within measured scope. Full acceptance BLOCKED pending isolated scratch, credentials, verified role permissions, API/database E2E, 55-CN traceability and SonarQube. 
