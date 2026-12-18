# Business QA run 002 — 2026-12-17
## Customer NAV alignment
School menu metadata: 19/19 matching, six priority roles 7+5+18+17+6+11 = 64. Original BQA menu suite: 21/21 PASS, its independent fixture and expectations unchanged. Added 23 tests covering ordered NAV and preview for each role, legacy model separation, chairman/member routes, admissions permissions and revoked grants. BQA configuration/authorization unit tests: 44/44 PASS.
Separate SCHOOL_ATTACHED and INDEPENDENT menus; live TrainingPreview selects model from organization metadata. Role Preview supports both, defaults to SCHOOL_ATTACHED. Retained existing business deep links under permission gates; no new permission grants. Existing pages reused where suitable; partial equivalents (council/resolutions, management/tasks, governance, legal/regulations, financial overview) are not claimed as full acceptance.
Three legacy assertions were reconciled to the approved final 7/5 NAV: no payroll placeholder or direct payroll access by default; allocation and budget belong to chairman, not member. Older menu snapshot tests still exercise the legacy reference. These changes strengthen negative assertions and do not alter the original BQA oracle.
## CN-C01 security alignment
New online-admissions route reuses the existing component. In SCHOOL_ATTACHED, require admission:read; review uses admission:write. For official enrollment require student:manage AND enrollment:write, with server-side guard for explicit ENROLL and legacy enroll_now flag. Five Go subtests and independent-policy checks passed. No automatic grants. BE internal/shared tests passed.
## Evidence
- FE lint exit 0 (8 existing react-refresh warnings); typecheck exit 0; production build exit 0.
- Full FE regression: 347 passed, 0 failed, 1 skipped (348 tests; 40 files passed, 1 skipped).
- BE go build ./... exit 0; CN-C01 targeted test PASS; shared tests PASS.
- CN-C08: 16 leaf scenarios PASS in rerun.
- Live API contract, SonarQube and full database/E2E gates not verified. This turn's check:api invocation was blocked; previous run 001 passed generated-client consistency.
## Remaining customer gaps / blocked
CN-C01: BE school admission service requires admission:read/write. Document staff baseline has neither, so approved handoff to document staff requires a confirmed narrowly scoped server policy; other expected online-dossier viewers also need explicit scope/authorization decisions. Do not grant automatically. CN-D03: DOCUMENT_STAFF baseline lacks schedule:read. CN-C15: ADMISSIONS_STAFF baseline lacks report:read. CN-G03: vice principal baseline lacks finance:read/approve; sensitive finance requirements conflict between PDF and HTML. Board member still has aggregate quota/finance permissions in the BE registry; FE denies allocation/budgets page routes, live API data-scope behavior is unverified. Do not equate sidebar or placeholder with authorization or implementation.
CN-B01/B04/B05/B06/I05: reuse existing modules but full customer layouts, operations, data scope and UAT remain outstanding.
QA preflight: ports 5174/8082 closed; 0/19 QA password environment variables present; no isolation attestation. No live login or DB writes. No real account credentials read or logged. No production access, commit, push, merge or deployment. Local FE develop behind origin by 2; BE master behind origin by 3 at last status. Existing unrelated local styling and QA changes preserved.
Final release/acceptance gate: BLOCKED pending environment, full business workflows, live permissions and SonarQube.
