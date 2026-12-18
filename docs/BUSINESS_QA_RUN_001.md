# BQA run 001 — 2026-12-17

Evidence: Hanzo terminal Vitest 21 assertions (4 passed, 17 failed), Go CN-C08 16 leaf scenarios passed. This is configuration/unit testing, not acceptance or live authorization evidence.

## Menu differences (literal label comparison; not proof of missing implementation)
| Role | Expected | Configured | Expected labels absent | Unexpected labels |
|---|---:|---:|---|---|
| BOARD_CHAIRMAN | 7 | 10 | Hội đồng trường; Tổng quan tài chính; Báo cáo thí sinh | Tổng quan HĐQT; Sổ thu chi; Lương và bảo hiểm; Duyệt chi; Điều hành trung tâm; Nghị quyết |
| BOARD_MEMBER | 5 | 7 | Hội đồng trường; Tổng quan tài chính; Báo cáo thí sinh | Tổng quan HĐQT; Phân bổ lưu lượng; Ngân sách; Điều hành trung tâm; Nghị quyết |
| PRINCIPAL | 18 | 27 | Ban Giám hiệu; Điều hành Trung tâm ĐTLX; Hội đồng trường; Tổng quan tài chính; Báo cáo thí sinh; Hồ sơ online; Ngân sách; Văn bản & giải đáp | Quy trình khoá học; Cảnh báo hồ sơ; Học viên; Chứng chỉ, thẻ học viên; Giờ tập sân sát hạch; Giáo viên; Xe tập lái; Bảo dưỡng phương tiện; Nhà đầu tư; Phiếu nộp hồ sơ; Tài chính; Giáo án, tài liệu; Cài đặt; Tài khoản và phân quyền; Điều hành trung tâm; Nghị quyết; Giao việc |
| VICE_PRINCIPAL | 17 | 17 | Ban Giám hiệu; Điều hành Trung tâm ĐTLX; Hồ sơ online; Báo cáo thí sinh; Giờ tập sân sát hạch; Xét xe – giấy phép tập lái; Duyệt chi; Văn bản & giải đáp | Chứng chỉ, thẻ học viên; Giáo viên; Xe tập lái; Bảo dưỡng phương tiện; Giáo án, tài liệu; Điều hành trung tâm; Nghị quyết; Giao việc |
| ACADEMIC_DEPARTMENT | 7 | 14 | Báo cáo thí sinh; Văn bản & giải đáp | Tổng quan; Cảnh báo hồ sơ; Học viên; Giáo viên; Phân bổ lưu lượng; Giáo án, tài liệu; Điều hành trung tâm; Nghị quyết; Giao việc |
| ACCOUNTANT | 9 | 12 | — | Cơ cấu tổ chức; Nghị quyết; Giao việc |
| INSPECTION_STAFF | 7 | 12 | Báo cáo thí sinh; Quy trình khoá học; Văn bản & giải đáp | Tổng quan; Khoá học – báo cáo 1; Học viên; Chứng chỉ, thẻ học viên; Giáo án, tài liệu; Điều hành trung tâm; Nghị quyết; Giao việc |
| DIRECTOR | 27 | 28 | Điều hành Trung tâm ĐTLX; Hồ sơ online; Báo cáo thí sinh; Bảo dưỡng xe; Đối tác xe hợp đồng; Văn bản & giải đáp | Chứng chỉ, thẻ học viên; Bảo dưỡng phương tiện; Nhà đầu tư; Giáo án, tài liệu; Điều hành trung tâm; Nghị quyết; Giao việc |
| TRAINING_DIRECTOR | 16 | 19 | Điều hành Trung tâm ĐTLX; Hồ sơ online; Báo cáo thí sinh; Bảo dưỡng xe; Văn bản & giải đáp | Tổng quan; Chứng chỉ, thẻ học viên; Bảo dưỡng phương tiện; Giáo án, tài liệu; Điều hành trung tâm; Cơ cấu tổ chức; Nghị quyết; Giao việc |
| ADMISSIONS_STAFF | 6 | 10 | Hồ sơ online; Báo cáo thí sinh; Văn bản & giải đáp | Quy trình khoá học; Cảnh báo hồ sơ; Khoá học – báo cáo 1; Giáo án, tài liệu; Cơ cấu tổ chức; Nghị quyết; Giao việc |
| DOCUMENT_STAFF | 11 | 12 | Hồ sơ online; Báo cáo thí sinh; Thời khoá biểu; Văn bản & giải đáp | Chứng chỉ, thẻ học viên; Giáo án, tài liệu; Cơ cấu tổ chức; Nghị quyết; Giao việc |
| TEACHER_LEADER | 7 | 10 | Báo cáo thí sinh; Văn bản & giải đáp | Chứng chỉ, thẻ học viên; Giáo án, tài liệu; Cơ cấu tổ chức; Nghị quyết; Giao việc |
| TECHNICIAN | 8 | 10 | Bảo dưỡng xe; Văn bản & giải đáp | Bảo dưỡng phương tiện; Cơ cấu tổ chức; Nghị quyết; Giao việc |
| EXAM_STAFF | 7 | 12 | Giờ tập sân sát hạch; Thời khoá biểu; Báo cáo thí sinh; Văn bản & giải đáp | Tổng quan; Khoá học – báo cáo 1; Chứng chỉ, thẻ học viên; Phiếu nộp hồ sơ; Giáo án, tài liệu; Điều hành trung tâm; Cơ cấu tổ chức; Nghị quyết; Giao việc |
| ADMIN_STAFF | 6 | 6 | Hồ sơ online; Thời khoá biểu; Văn bản & giải đáp | Cơ cấu tổ chức; Nghị quyết; Giao việc |
| INVESTOR | 1 | 1 | — | — |
| TEACHER | 1 | 2 | — | Giáo án, tài liệu |
| STUDENT | 1 | 1 | — | — |
| SYSTEM_ADMIN | 6 | 31 | Văn bản & giải đáp | Tổng quan; Quy trình khoá học; Cảnh báo hồ sơ; Khoá học – báo cáo 1; Học viên; Chứng chỉ, thẻ học viên; Thời khoá biểu; Kỳ sát hạch; Giờ tập sân sát hạch; Giáo viên; Xe tập lái; Bảo dưỡng phương tiện; Xét xe – giấy phép tập lái; Nhà đầu tư; Phân bổ lưu lượng; Phiếu nộp hồ sơ; Tài chính; Sổ thu chi; Lương và bảo hiểm; Ngân sách; Duyệt chi; Báo cáo; Giáo án, tài liệu; Điều hành trung tâm; Nghị quyết; Giao việc |

## Requirement findings
- CN-B01/B04/B05/B06: school governance, council and finance overview labels/routes differ from customer menus. Some current modules may implement portions under a different label; validate actual UI and API before claiming missing functionality.
- CN-C01/C02/C03: online dossier label is absent in priority-role configuration where required. Runtime access and handoff still unverified.
- CN-C15: candidate report is grouped under generic Reports in current source rather than independently represented in the customer menu.
- CN-G04/F06: board member has unexpected allocation/budget entries in configuration; actual permission enforcement not yet tested. Do not infer backend authorization from menu metadata.
- CN-I05: customer legal documents label differs from current teaching materials menu. Verify feature equivalence.
- CN-C08: exact threshold and each positive threshold minus one passed for B manual, B auto, C1 (6+5+5 leaf cases); in-memory service, injected snapshot. Actual configured defaults, motorcycle classes, DB/API, and remaining steps not proven.
- CN-A04: live login BLOCKED. Preflight: TCP 5174=false, 8082=false, QA password env vars 0/19, scratch attestation false. No credentials read or logged; no login performed. Isolation and synthetic data unverified.
- CN-G03/B04/B05: permission conflict between PDF p.7 and final HTML PERM_DEF remains NEEDS_CONFIRMATION.

## Environment
Playwright 1.66.0 dependency installed; Chromium v1259 and headless shell installed. Installer automatically removed older unused Playwright cache revisions (1243/1011); other projects depending on those revisions may need reinstall. No paid services used. No DB writes, no deployment, no Git commit/push. Existing product source and previous tests not changed.

## Existing regression and contract gates
- pnpm typecheck: exit 0.
- pnpm check:api: exit 0 (Orval output matches checked-in client; does not prove live BE matches OpenAPI).
- pnpm test: 325 tests: 306 passed, 18 failed, 1 skipped. 17 new menu mismatches and 1 existing role-workspaces.test.ts assertion expecting pending-payroll for BOARD_CHAIRMAN although restricted placeholder is suppressed. CN-G05/B05: conflicting legacy expectation, no expectation or permissions changed.
- No SonarQube, live contract, database integration or full business workflow verdict yet. Gate BLOCKED.
- Preflight command: node qa/business/preflight.mjs. It only probes local TCP ports and checks presence of QA environment variables without exposing values; it does not prove database isolation.

## Remaining gate
BQA-01/02 inventory ready; BQA-03/04 configuration test executed FAIL; BQA-05 partial unit PASS; BQA-06 integration BLOCKED; BQA-07 visual regression not executed; BQA-08/09 first run findings; BQA-10 gate remains blocked; do not convert missing or skipped tests into PASS.
