# Run 007 — customer role flow and school supervision, 17 Dec 2026

Source: index(6).html vHdtruong/ttStats/vBgh/vTrungtam; DOCX V5 pp.2–5; PDF CN-B01/B04/B06. Incremental, not acceptance.

## Implemented
- Backend optional school_supervision on /dashboard/me and /dashboard/overview. Four metrics: unique enrolled students with persisted step 1–5; online applications created in seven Vietnam calendar days including today; training permits (not all vehicle documents) expiring by configured inclusive warning date; latest CONFIRMED OFFICIAL_EXAM with PASS/(PASS+FAIL) across all classes, excluding absent/undecided. SQL excludes soft-deleted relevant records. Missing latest result is null; no demo values.
- New aggregate is guarded by dashboard:read, OrgLevel, no linked-entity or campus restriction, no course/investor/date filter. No role baseline or extra grant change. Whole-school query intentionally omitted for scope-restricted users. Real PostgreSQL execution unverified.
- FE SchoolCouncilSummary reads the additive API fields; SchoolManagementSummary consumes the same facts where permitted, otherwise uses scoped existing enrollment counts and combines existing exam results across classes (not represented as confirmed). FE local adapter until OpenAPI generation is run. Both OpenAPI YAML copies updated.
- Strengthened Playwright menu assertion from unordered names to exact order and first route; BOARD_CHAIRMAN/BOARD_MEMBER require /school-council and no separate resolution link. Existing 19-role active set assertion retained. New pure scope/date/rate and FE parser/weighted-rate tests authored.

## Known blockers and remaining work
- Preflight 5174=false, 8082=false, 0/19 credential vars, isolation attestation false. Existing schoolprov recreates a fixed DB and only seeds 5 users, not safe to use blindly. Do not run or alter DEV.
- Runtime BE permits 20 roles in both models (document contract 12/19). UI selection by school-only role is presentation compatibility only; actual school workflow and finance topology require SCHOOL_ATTACHED. No migration or lockout authorized. Existing E2E model assertion will expose this mismatch; do not modify to pass.
- Full FE test, BE targeted test and BE build require explicit runtime approval. No test token retry or bypass.
- Two council metrics still lack exact backing implementation (training capacity points and urgent warnings); open recruitment waves not implemented either. Full stageCalc, handoff, remaining page fidelity and authorized E2E unresolved. API client regeneration and live contract validation pending.
- No commit, push, deploy, live database operation or credential logging. FE develop behind 2 at initial status. Quality Gate not accepted.
