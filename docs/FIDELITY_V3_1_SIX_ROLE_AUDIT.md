# Fidelity V3.1 — six priority roles audit, 2026-12-17

Source: customer index(5).html effective NAV lines 2322–2340, 2637–2639, 2851; PDF 67 pages v1.0 §7 and §4; six priority plans; current FE html-fidelity.ts / TrainingPreview.tsx and BE internal/shared/role.go. 64 role-menu occurrences, 25 FE menu keys, 24 distinct HTML routes (#hdqt maps to two FE variants). Source audit only; no visual or acceptance PASS. MISMATCH = confirmed structural difference from reference; PARTIAL = existing component, missing or unverified acceptance details. No claims about actual grants on live accounts from baseline registry.

## Cross-role inventory
| Role | Count | Ordered FE menu keys |
|---|---:|---|
| BOARD_CHAIRMAN | 7 | school-council, org-units, school-board-finance, school-candidate-report, school-reports, allocation, budgets |
| BOARD_MEMBER | 5 | school-council, org-units, school-board-finance, school-candidate-report, school-reports |
| PRINCIPAL | 18 | school-management, school-governance, school-council, org-units, overview, approvals, school-finance-overview, school-candidate-report, school-reports, school-admissions, courses, cabins, exams, inspections, allocation, budgets, audit, school-legal |
| VICE_PRINCIPAL | 17 | school-management, school-governance, org-units, overview, workflow, alerts, school-admissions, courses, cabins, students, school-candidate-report, exams, yard-bookings, inspections, allocation, approvals, school-legal |
| ADMISSIONS_STAFF | 6 | school-admissions, students, submissions, school-candidate-report, allocation, school-legal |
| DOCUMENT_STAFF | 11 | workflow, alerts, school-admissions, students, school-candidate-report, courses, cabins, exams, submissions, imports, school-legal |

## Shared screen findings
| FE key | HTML | CN | Actual component | Status | Finding / required verification |
|---|---|---|---|---|---|
| school-council | hdtruong | CN-B04 | ResolutionsPage | MISMATCH | Dashboard 8 KPI, nhiệm vụ, thành viên và bảng nghị quyết; hiện chỉ CRUD nghị quyết. Chủ tịch mặc định chưa có resolution:manage; không tự cấp. |
| org-units | cocau | CN-B02 | OrgUnitsPage | MISMATCH | Có cây đơn vị/RACI/CRUD, khác sơ đồ tổ chức, 5 mảng và khối nhân sự chủ chốt; so sánh popup cập nhật. |
| school-board-finance | hdqt | CN-B05 | MyCenterPage | MISMATCH | Portal chủ sở hữu 3 tab; cần KPI, biểu đồ tháng, ngân sách, công nợ và hoạt động theo mẫu; giới hạn aggregate. |
| school-finance-overview | hdqt | CN-B05 | FinanceOverviewPage | MISMATCH | Hiệu trưởng dùng dashboard dòng tiền 3 tab; cần cùng bố cục hdqt, chỉ mở phần được phép. |
| school-candidate-report | bcthisinh | CN-C15 | CandidateReportPage | PARTIAL | Có 5 tab, sửa thứ tự Phiếu thí sinh trước nếu có student:read; HĐ không cấp quyền cá nhân. Kiểm tra nội dung/Excel/PII; TS thiếu report:read. |
| school-reports | baocao | CN-G06 | FinanceReportsPage | MISMATCH | Có số liệu thu hộ tách và in/copy; báo cáo so sánh năm/tháng/quý không phải mẫu văn bản báo cáo thu chi có kỳ cả năm/quý/tháng. |
| allocation | luuluong | CN-F06 | AllocationPage | PARTIAL | Có chọn khoá; kiểm chứng bảng xe/GV hoạt động, điểm, phần lẻ, chuyển khoá, chốt và giới hạn; không cho thành viên HĐ mở ngoài quyền. |
| budgets | ngansach | CN-G04 | BudgetsPage | PARTIAL | Có dự toán/thực hiện, tách tab thu/chi; đối chiếu bảng, công thức, trạng thái và cảnh báo theo HTML. |
| school-management | bgh | CN-B06 | TasksPage | MISMATCH | Trang Giao việc CRUD thay vì dashboard BGH 4 KPI, việc chờ ký/duyệt, thành viên và bảng giao việc. |
| school-governance | trungtam | CN-B01 | GovernancePage | MISMATCH | KPI nghị quyết/công việc/đơn vị khác 4 KPI vận hành và 5 bộ phận trong HTML. |
| overview | tongquan | CN-B03 | OverviewPage | PARTIAL | Có nguồn lực và tiến độ 9 bước; kiểm tra KPI, liên kết và số liệu lưu lượng theo mẫu. |
| approvals | duyetchi | CN-G03 | VouchersPage | MISMATCH | Thu-chi vận hành, không riêng hàng chờ duyệt; kiểm tra tầng duyệt. BE hiện HT có finance:approve, FE baseline chưa đồng bộ; PHT thiếu finance:read. |
| school-admissions | hosoonline | CN-C01/C02/C03 | OnlineAdmissionsPage / OnlineAdmissionsTab | MISMATCH | Chưa đúng 6 nhóm đếm (Mới nộp + Đã bổ sung), cột PMNV, ảnh, cần chú ý, kết nối, popup và chuyển giao. HT/PHT/HS-ĐT thiếu admission:read baseline. |
| courses | khoahoc | CN-D01/D02 | CoursesPage | PARTIAL | Có danh sách khoá, BC1; khác cột Kế hoạch đào tạo, bảng tỷ lệ đỗ và thao tác theo mẫu; cần xác minh ký/xuất. |
| cabins | lichhoc | CN-D03 | TimetablePage | PARTIAL | Có ngày/tuần/tháng và phân công GV; kiểm chứng đủ loại buổi học, lọc và xung đột. HS-ĐT thiếu schedule:read. |
| exams | sathach | CN-E01/E02/E03 | ExamSessionsPage | PARTIAL | Có thẻ kỳ và quản lý kỳ; đối chiếu 4 tab, cột, lệ phí, bảo lưu, thi lại và workflow thực tế. |
| inspections | xetxe | CN-F04 | InspectionsPage | PARTIAL | Có lọc hạn/bước và thao tác; cần kiểm tra giấy tờ, 5 bước, tên/cột và trạng thái. |
| audit | nhatky | CN-I03 | AuditLogPage | PARTIAL | Có bảng thời gian/tác nhân/hành động/đối tượng/IP; xác minh chỉ đọc và đầy đủ sự kiện theo vai trò. |
| school-legal | vanban | CN-I05 | RegulationsPage | MISMATCH | Dùng 4 tab văn bản/lộ trình/hỏi đáp/eKYC, HTML hiển thị mốc, văn bản, hỏi đáp cùng trang; không sao chép văn bản demo. |
| workflow | quytrinh | CN-C14 | CustomerWorkflowPage | PARTIAL | Đã có 9 thẻ, bảng theo khoá và trách nhiệm; bước lưu DB mới tự động một phần, visual chưa chạy. |
| alerts | canhbao | CN-C13 | AlertsPage | MISMATCH | Trung tâm cảnh báo tài nguyên/học viên/quản trị, khác tab đếm theo loại hồ sơ và bảng việc cần làm. |
| students | hocvien | CN-C04–C12/D04 | StudentsPage | MISMATCH | Tách hồ sơ/ghi danh/tuyển sinh, HTML bảng tổng hợp học viên + 6 tab hồ sơ. Cần hợp nhất API đọc đúng scope. |
| yard-bookings | giotap | CN-E04 | YardBookingsPage | PARTIAL | Có danh sách lịch tập; đối chiếu kỳ/giờ/đơn giá/4 trạng thái và thu nộp. |
| submissions | phieunop | CN-F07 | SubmissionsPage | PARTIAL | Có phải thu/đã thu/còn nợ, tạo và thanh toán; đối chiếu bộ hồ sơ, biểu phí và chi tiết đúng quyền. |
| imports | ketnoi | CN-I04 | DataHubPage | PARTIAL | Có import và sao lưu, kết nối tự động chờ nhà cung cấp; đối chiếu mẫu, lỗi dòng, thao tác. |

## Execution order
1. Shared governance (B01/B02/B04/B05/B06); then reports and finance for both HĐ roles and HT/PHT. Keep governance writes explicitly authorized.
2. Shared admissions, students, workflow, alerts, courses and timetable. Implement narrowly scoped handoff only after confirming authorization; verify same student through each step.
3. Exam/yard/inspections, allocation, submissions, budgets, audit, legal/imports. Reuse shared components, never duplicate six implementations or widen scope.
4. For each role and menu occurrence, check actual sidebar, layout against HTML/PDF, controls, positive/negative operations, API/DB/audit. Require synthetic fixtures and approved screenshots, not demo copies or current-source snapshots.

## Changes made in this run
Guard governance lookup queries by existing permissions (org units/users/resolutions); reorder candidate report tabs to match PDF §7.15 where the personal card is permitted, and fall back to aggregate list if card permission is absent. No new grants. These are limited changes; the main 25-screen fidelity work remains outstanding.

## Blockers
Scratch preflight: 5174=false, 8082=false, credentials env 0/19, isolation attestation false. No authenticated E2E or visual comparison against running FE; no production access. User supplied one QA account in chat, not copied into any file/log. Need verify isolated scratch and inject credentials privately. No commit/push/deploy.
