# Six-Role Fidelity V3.1–V3.7 — incremental run 005 (2026-12-17)

Sources: index(5).html effective NAV, vHdtruong, ttStats, vHdqt, vBaocao, PDF v1.0 §7, six-role inventory docs/FIDELITY_V3_1_SIX_ROLE_AUDIT.md. Existing 19-role oracle unchanged.

## Delivered in this run (partial, not acceptance)
- CN-B04: SCHOOL_ATTACHED ResolutionsPage now renders council summary, eight KPI positions, duties, actual BOARD members and existing resolution table/dialogs. Applies CT/TV/HT. Only authorized aggregate/student counts, exam rate, operating revenue read; five KPI positions still lack matching API, shown as unavailable rather than fabricated. Existing title/columns/dialogs only partially match; no resolution:manage grant.
- CN-B05: SchoolFinanceOverviewPage shared between board and principal routes, year selection, eight KPI positions, month chart/table, budget view gated by authorized route. Pending count, complete activity section, budget alert classification, debt detail and exact chart/layout remain outstanding. Independent model retains old route implementation.
- CN-G06: SchoolFinanceReportPage provides annual/quarter/month buckets and five aggregate sections, separated pass-through, print/copy guarded by export grants. Category breakdown and separate investor debt total unavailable; report explicitly labelled aggregate.
- CN-C01/C02: school online dossier list has six status groups; Chờ xử lý combines PENDING and SUPPLEMENTED at BE repository before pagination, same service for export, training-class filter forwarded to export, permission-dependent review/export controls, blue theme. No change to state transitions, grants, or scope. PMNV/status columns, public-link controls, handoff and full workflow still pending.
- BE CN-B05/G06: period-report reads whole ledger; fail closed for ASSIGNED/UNASSIGNED campus. Two tests reproduced erroneous acceptance before fix; all four cases PASS after fix (includes schoolwide + aggregate board). Campus-specific report remains unavailable; other finance endpoints not audited for complete campus scope.
- Prepared 64 read-only role/screen structural cases in qa/business/school-menu.spec.mjs using existing guarded login and independent anchors. Syntax checked only; not executed. Not pixel regression or business write E2E.

## Evidence
FE lint exit 0 (8 prior warnings); typecheck exit 0; build exit 0; unit suite 367 pass / 1 skip / 0 fail; 44 existing menu/authorization cases unchanged and included; three new report-period tests. BE student BQA suite, finance campus scope 4 subcases, existing restricted-finance regression and go build ./... exit 0. git diff --check FE/BE exit 0. Node syntax check E2E spec exit 0. No SonarQube, live OpenAPI, visual, DB or E2E verdict. Added admission filter accepts the exact additional literal PENDING,SUPPLEMENTED; no generated schema changes; contract guard still to verify.

## Scope remaining
5 FE keys (13 of 64 role/menu occurrences) changed in this run, not signed off. Remaining 20 keys require fidelity work and all 25 keys require real UAT. BGH, center and org chart not yet rebuilt. V3.3–V3.6 further work remains: student 6-tab dossier, alerts, full automatic stageCalc, courses/BC1/timetable, exams/yard/inspection, allocation/budget/submissions, audit/legal/import. CN-C01/C15/D03/G03 authorization and scope gaps remain; no silent grants.

Preflight: FE5174=false, BE8082=false, 0/19 password vars, isolation attestation=false. No login, no real records or external service, no database writes, no commit/push/deploy. Existing uncommitted work preserved. Overall acceptance gate BLOCKED.
