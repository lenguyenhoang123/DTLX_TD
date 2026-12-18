# Six-Role Fidelity — run 006, 17/12/2026

Continuation of runs 004/005 and docs/FIDELITY_V3_1_SIX_ROLE_AUDIT.md. Source baseline index(5).html effective NAV/vHocvien/stageCalc, PDF 67 pages and six plans. Real authenticated routes, not demo or role-preview. No acceptance claim for all 25 items.

## Changes since run 005
- /tasks (CN-B06), /governance (CN-B01): school management summary, 4 KPI positions, pending work and members, 5 center departments with existing authorized data/links. Missing metrics explicitly unavailable.
- /org-units (CN-B02): school organization chart, 5 areas, key personnel, retains existing RACI/management. Actual hierarchy/visual fidelity still unverified.
- /vouchers (CN-G03): approval-only school principal/deputy view, outgoing vouchers, approval-tier column, hides creation/payment controls. Backend remains authority; no new finance grants.
- /regulations (CN-I05): school timeline/documents/FAQ on one page, existing content only.
- /students (CN-C04/C06–C12): default enrollment list for school accounts with enrollment read; separate theory/DAT fields, opens existing six-tab enrollment record, identity shown only when permitted and CCCD/phone masked, role-gated export. Fetch visible student identities through existing individually scoped endpoint instead of first 100 students. Note potential N+1 latency for 100-row page; course/investor lookup pagination and complete graduation/retake columns remain outstanding. Alert filter, full dossier visual parity and all actions not accepted.
- CN-C04: shared parameterized enrollment search predicate used for SCHOOL_ATTACHED list before pagination and export. Literal name/code substring, exactly four ASCII digits may match CCCD suffix for unlinked nonaggregate student readers. No search by personal identity without student:read; existing row/campus filters retained. Independent export/list behavior retained. Eight pure predicate tests pass; actual PostgreSQL SQL execution not verified.
- CN-C14: theory import now uses existing transactional automatic stage 3→4 gate and audit, same as manual progress write. Three tests include exact/below and independent; re-import idempotency checked. Full stageCalc not done.

## Evidence
FE typecheck, lint (0 errors, 8 existing warnings), build and regression (367 PASS, 1 SKIP) passed prior to final school-only search switch; typecheck and BE student BQA re-run pass after switch. FE/BE diff --check exit 0 (line-ending warnings only). BE build pass before switch; final builds launched separately. No change to customer oracle.
Preflight confirmed ports 5174/8082 closed, 0/19 QA credential variables, no scratch isolation attestation. No authenticated Playwright, PostgreSQL, visual regression, live contract or SonarQube verification. No real data or production access. FE local develop behind origin by 2 at start; BE master aligned with origin at start. No pull/commit/push/deploy.

## Remaining
All partially changed views need actual UAT. Missing dashboard KPI aggregates, complete finance report breakdown, CN-C01 authorized handoff, full nine-step computation, candidate report/alerts/course/BC1/timetable/exam/yard/inspection/allocation/budget/submission/audit/import fidelity. Scope policy gaps from run 002 remain. Overall acceptance gate BLOCKED.
