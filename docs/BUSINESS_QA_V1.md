# DTLX360 Business-Driven QA V1 — requirement traceability

Sources: Dac-ta-chuc-nang-giao-dien-DTLX360-cho-lap-trinh-vien.pdf v1.0 (14/12/2026), index.html effective NAV, six Plan DOCX (15/12/2026), DTLX360-DanhSachTaiKhoan.docx V5 (16/12/2026). The plan dates are estimates, not acceptance evidence.

## Scope and execution safety
- 55 CN requirements; 19 school roles; 64 priority role/menu assignments (7+5+18+17+6+11).
- Customer oracle: tests/unit/auth/customer-school-reference.ts; independent from production permissions. Configuration tests: customer-school-menu.test.ts. BE: internal/modules/exam/customer_business_qa_test.go in the backend repository.
- FE http://localhost:5174 and BE http://localhost:8082 are scratch addresses documented by account file §3, not verified running. DEV 5173/8080 is INDEPENDENT and forbidden for this suite.
- Credentials are NOT present in the account DOCX; only usernames. Use per-role environment variables supplied privately. Do not log or store passwords/tokens, browser traces of login, or real identity records.
- No integration suite until database host, database name, isolation and disabled external connectors are verified. Do not assume a skipped DB test is a pass.
- No changes to existing test expectations or production source; no commit/push/deploy.
- Status: NOT_RUN (no runtime evidence), FAIL (executed assertion failed), NOT_IMPLEMENTED (verified missing feature), NEEDS_CONFIRMATION (source conflict), BLOCKED (environment dependency), PASS (executed assertion and evidence only).

## Requirement matrix — source page and independent acceptance condition
The following is a coverage inventory, not a completed test report. Each CN must eventually link to executed positive/negative tests with FE/BE/DB evidence as applicable.

| Requirement | PDF page | Feature | Acceptance condition | Initial status |
|---|---:|---|---|---|
| CN-A01 | 8 | Trang chủ tuyển sinh | Khoá đang tuyển, học phí theo cấu hình, liên kết đăng ký và tra cứu | NOT_RUN |
| CN-A02 | 8 | Nộp hồ sơ online | 4 bước, CCCD/SĐT, đồng ý dữ liệu, ảnh, mã OL và trạng thái Mới nộp | NEEDS_CONFIRMATION (see below) |
| CN-A03 | 8 | Tra cứu hồ sơ | Đúng mã + 4 số CCCD; sai thông tin không lộ dữ liệu | NOT_RUN |
| CN-A04 | 8 | Đăng nhập, đổi mật khẩu, đăng xuất | Auth server, lần đầu đổi mật khẩu, hết phiên | NOT_RUN |
| CN-A05 | 8 | Xem thử | 19 vai trò; chọn thực thể NĐT/GV/HV; không ghi server | NOT_RUN |
| CN-B01 | 8 | Điều hành Trung tâm | 4 KPI, 5 bộ phận, liên kết đúng quyền | NOT_RUN |
| CN-B02 | 9 | Cơ cấu tổ chức | 5 mảng, RACI, nhân sự và quyền cập nhật | NOT_RUN |
| CN-B03 | 9 | Tổng quan | KPI, cảnh báo và lưu lượng khớp dữ liệu | NOT_RUN |
| CN-B04 | 9 | Hội đồng trường | Nghị quyết, quá hạn; không lộ thông tin cá nhân | NEEDS_CONFIRMATION (see below) |
| CN-B05 | 9 | Tổng quan tài chính | Thu/chi không gồm thu hộ; công nợ theo quyền | NEEDS_CONFIRMATION (see below) |
| CN-B06 | 9 | Ban Giám hiệu | Giao việc, hạn, hoàn tất, đúng quyền | NOT_RUN |
| CN-C01 | 9 | Hồ sơ online – tiếp nhận | Lịch sử trạng thái; bổ sung, từ chối; ghi danh đúng quyền, không trùng | NOT_RUN |
| CN-C02 | 9 | Hồ sơ online – liên kết và xuất | Link công khai; Excel đúng phạm vi; thông báo tuyển sinh | NOT_RUN |
| CN-C03 | 9 | Kết nối PMNV | Xuất tệp/JP2, trạng thái gửi; kết nối thật chờ nhà cung cấp | NOT_RUN |
| CN-C04 | 9 | Danh sách học viên | Bộ lọc, cột, che CCCD/SĐT, đúng phạm vi | NOT_RUN |
| CN-C05 | 9 | Tiếp nhận trực tiếp | Chặn vượt lưu lượng, ngoại lệ chỉ đúng quyền | NOT_RUN |
| CN-C06 | 9 | Hồ sơ – thông tin | Sửa theo quyền, cảnh báo, lưu đúng dữ liệu | NOT_RUN |
| CN-C07 | 9 | Giấy tờ, ảnh | 8 loại; kiểm tra 6 giấy tờ bắt buộc; bản giấy | NOT_RUN |
| CN-C08 | 10 | Tiến độ | Đủ 5 chỉ số theo hạng; thiếu từng chỉ số không đạt | NOT_RUN |
| CN-C09 | 10 | Tốt nghiệp | Điểm ngưỡng theo cấu hình, lưu kết quả | NOT_RUN |
| CN-C10 | 10 | Sát hạch trong hồ sơ | Bảo lưu phần đạt, còn phải thi đúng | NOT_RUN |
| CN-C11 | 10 | In mẫu, thẻ | Mẫu đúng dữ liệu, in/tải đúng quyền | NOT_RUN |
| CN-C12 | 10 | Nhập giờ lý thuyết | Ghép mã/CCCD, báo dòng không khớp | NOT_RUN |
| CN-C13 | 10 | Cảnh báo hồ sơ | Biên hết hạn, 60 ngày bảo lưu, thiếu giấy tờ | NOT_RUN |
| CN-C14 | 10 | Quy trình 9 bước | Trạng thái tự tính, không nhảy bước trái điều kiện | NOT_RUN |
| CN-C15 | 10 | Báo cáo thí sinh | 5 tab, bộ lọc, số liệu, xuất/in và phạm vi | NOT_RUN |
| CN-D01 | 10 | Khoá học | Thêm/sửa, chỉ tiêu, ngày, chốt danh sách | NOT_RUN |
| CN-D02 | 10 | Kế hoạch, Báo cáo 1 | Cảnh báo trước khai giảng 7 ngày; BC1 khớp danh sách | NOT_RUN |
| CN-D03 | 10 | Thời khoá biểu | Ngày/tuần/tháng; lọc; báo trùng GV/xe | NOT_RUN |
| CN-D04 | 11 | Lịch Cabin/DAT | Xếp HV, xe, ngày; hiển thị lịch GV | NOT_RUN |
| CN-E01 | 11 | Kỳ sát hạch | Hạn đăng ký, đủ điều kiện, SBD, xuất danh sách | NOT_RUN |
| CN-E02 | 11 | Thí sinh, lệ phí | Lệ phí theo phần; thu và công nợ chính xác | NOT_RUN |
| CN-E03 | 11 | Kết quả, thi lại | Đủ L/H/Đ bước 9, trượt bước 8; bảo lưu | NOT_RUN |
| CN-E04 | 11 | Giờ tập sân | 380000/giờ mặc định; 4 trạng thái; đúng quyền | NOT_RUN |
| CN-F01 | 11 | Giáo viên | Thông tin, giấy chứng nhận, cảnh báo, lịch sử | NOT_RUN |
| CN-F02 | 11 | Xe tập lái | Giấy phép, đăng kiểm, bảo hiểm, chuẩn hoá biển số | NOT_RUN |
| CN-F03 | 11 | Bảo dưỡng | 5000 km, báo trước 500 km, lịch sử | NOT_RUN |
| CN-F04 | 11 | Xét xe | 5 bước gia hạn và giấy tờ đủ điều kiện | NOT_RUN |
| CN-F05 | 11 | Đối tác xe hợp đồng | Điểm, xe/GV hoạt động, phần lẻ | NOT_RUN |
| CN-F06 | 11 | Phân bổ lưu lượng | Điểm, phần nguyên/lẻ, chốt, giới hạn 1000 mặc định | NOT_RUN |
| CN-F07 | 12 | Phiếu nộp hồ sơ | Biểu phí theo hạng, không tự xác nhận thanh toán | NOT_RUN |
| CN-G01 | 12 | Tài chính | Theo năm, thu/chi, thu hộ, ngân sách và công nợ | NOT_RUN |
| CN-G02 | 12 | Sổ thu chi | Loại giao dịch, chứng từ, lọc, xác nhận | NOT_RUN |
| CN-G03 | 12 | Duyệt chi | Biên 20/100 triệu theo cấu hình; quyền và audit | NEEDS_CONFIRMATION (see below) |
| CN-G04 | 12 | Ngân sách | Dự toán, thực hiện, vượt và công thức | NOT_RUN |
| CN-G05 | 12 | Lương và bảo hiểm | Tạo khoản chi, không ghi trùng tháng, đúng quyền | NOT_RUN |
| CN-G06 | 12 | Báo cáo thu chi | Tháng/quý/năm; tách thu hộ; in/xuất | NOT_RUN |
| CN-H01 | 12 | Nhóm NĐT | Chỉ dữ liệu nhóm mình; chặn chéo đối tác | NOT_RUN |
| CN-H02 | 12 | Hôm nay GV | HV được phân công; lịch 7 ngày, giờ tập | NOT_RUN |
| CN-H03 | 12 | Tiến độ HV | Chỉ hồ sơ bản thân, chỉ xem | NOT_RUN |
| CN-I01 | 12 | Cài đặt | Định mức, lệ phí, hạn mức, lưu lượng đọc từ cấu hình | NOT_RUN |
| CN-I02 | 12 | Tài khoản | 19 vai trò trường, liên kết, khóa, đặt lại mật khẩu | NOT_RUN |
| CN-I03 | 12 | Nhật ký | Thêm/sửa/duyệt/xoá có actor/time; chỉ đọc | NOT_RUN |
| CN-I04 | 13 | Nhập và kết nối dữ liệu | Mẫu Excel, lỗi từng dòng; tích hợp ngoài chờ xác nhận | NOT_RUN |
| CN-I05 | 13 | Văn bản và giải đáp | Mốc, trạng thái, tài liệu, quyền ghi | NOT_RUN |

## Conflicts / unresolved decisions
- BQA-Q01 (CN-B04/B05/G03): PDF p.7 says chairman has 5 default extras, member debt+report; final HTML lines 2342–2343 says chairman finance detail/debt/report only, member report only. Plan 01 says no expanded approval. Keep existing security restrictions; menu tests use final HTML and plans, sensitive operations remain unresolved. Do not grant privileges.
- BQA-Q02 (CN-A02): PDF p.8 lists four photos including health document; verify whether missing health photo at initial online submission is allowed to be supplemented. Full dossier requirements in CN-C07 are separate.
- BQA-Q03 (CN-C01): confirm exact role transition authority (admissions review vs document staff enrollment) with confirmed requirements; no broadening of permissions.
- BQA-Q04 (CN-C03/I04): direct integration is contingent on provider; use synthetic file fixtures, not live third-party systems.

## BQA stages / current evidence
| Stage | Current state |
|---|---|
| BQA-01 | 55 requirement IDs inventoried |
| BQA-02 | Initial RTM and role fixture; individual test evidence links incomplete |
| BQA-03 | 64 priority menu assignments captured; functional cases incomplete |
| BQA-04 | 19 role menu configuration assertions authored; live authorization/data scope not run |
| BQA-05 | 3 training program threshold suites authored in BE; nine-step E2E incomplete |
| BQA-06 | Existing BE integration infrastructure identified; isolated DB not verified |
| BQA-07 | Visual colors specified by reference HTML; approved baselines not created |
| BQA-08 | Hanzo execution requires approval; do not repair expectations |
| BQA-09 | Initial matrix only; no PASS evidence yet |
| BQA-10 | Existing mandatory quality gate retained; integration not complete |

## Nine-step scenarios (PDF p.15)
1. Receive dossier: complete docs and investor capacity; deny over-capacity without authorized exception.
2. Report 1: verify enrolled list and seven-day deadline.
3. Theory: import matched hours, reject unmatched rows.
4. Cabin/DAT: check all configured threshold boundaries and timetable conflicts.
5. Graduation: evaluate eligibility, configured scores and results.
6. Exam registration: eligible graduates/retest only, fee by part.
7. Wait: exam schedule and practice-yard booking state transitions.
8. Retake: retain passed components; charge remaining components only.
9. Passed: full results, final dossier, license follow-up.
For every transition: assert API response, persisted state, audit, denied out-of-order write, and scoped user visibility. No external submissions during QA.

## Commands (unit tests only)
FE: pnpm exec vitest run tests/unit/auth/customer-school-menu.test.ts
BE: go test ./internal/modules/exam -run '^TestBQA_CN_C08_CustomerGraduationThresholds$' -count=1 -v
Run 001 executed on 17/12/2026: see docs/BUSINESS_QA_RUN_001.md for measured results. The BE command should use the unquoted pattern `go test ./internal/modules/exam -run TestBQA_CN_C08_CustomerGraduationThresholds -count=1 -v` on this Windows shell; the original quoted pattern selected zero tests.

## Prepared browser smoke suite (not installed or executed)
- qa/business/playwright.config.mjs and school-menu.spec.mjs: login each of the 19 documented scratch accounts, check returned org model/role/active roles, compare actual sidebar titles, reject pending placeholders.
- Installed @playwright/test 1.66.0 and Chromium during run 001. Preflight `node qa/business/preflight.mjs` reported both scratch ports closed and zero of 19 QA password variables present. Run only after verifying scratch DB and disabled external integrations, and setting DTLX_QA_SCRATCH_CONFIRMED=1 plus DTLX_QA_PASSWORD_<ROLE> for each account through a private environment.
- Command: pnpm exec playwright test --config qa/business/playwright.config.mjs
- No tracing, screenshots or video during authenticated smoke tests; no business write requests; login/refresh/logout only. A local URL by itself does not prove DB isolation.
- This suite does not yet verify positive/negative API permissions, exact scoped data, business transitions or visual baselines. Those remain separate outstanding BQA tasks.
