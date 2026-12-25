import { describe, expect, it } from 'vitest';
import { UserRole } from '@/api/models/userRole';
import { permittedHtmlNavigation } from '@/configs/html-fidelity';
import {
  AGGREGATE_BLOCKED_PAGES,
  canAccessPage,
  canAccessUserPage,
  defaultHomePathForRole,
  hasPermission,
  isPageAccessibleForRole,
  PAGE_PERMISSIONS,
  ROLE_PERMISSIONS,
} from './permissions';

const perms = (role: UserRole) => new Set(ROLE_PERMISSIONS[role]);

describe('School page catalog', () => {
  it('opens the academic audit menu and grants the vice principal timetable edits', () => {
    const role = UserRole.ACADEMIC_DEPARTMENT;
    const academic = perms(role);
    expect(academic.has('audit:read')).toBe(true);
    expect(permittedHtmlNavigation(role, (page) => canAccessUserPage({ role }, page, academic))
      .some((item) => item.routes.includes('audit'))).toBe(true);
    const vice = perms(UserRole.VICE_PRINCIPAL);
    expect(vice.has('schedule:edit')).toBe(true);
    expect(vice.has('schedule:manage')).toBe(false);
    expect(vice.has('task:manage')).toBe(false);
  });
  const matrix: [string, UserRole[]][] = [
    ['online-admissions', [UserRole.PRINCIPAL, UserRole.VICE_PRINCIPAL, UserRole.DIRECTOR,
      UserRole.TRAINING_DIRECTOR, UserRole.ADMISSIONS_STAFF, UserRole.DOCUMENT_STAFF, UserRole.ADMIN_STAFF]],
    ['school-council', [UserRole.BOARD_CHAIRMAN, UserRole.BOARD_MEMBER, UserRole.PRINCIPAL]],
    ['candidate-report', [UserRole.BOARD_CHAIRMAN, UserRole.BOARD_MEMBER, UserRole.PRINCIPAL,
      UserRole.VICE_PRINCIPAL, UserRole.ACADEMIC_DEPARTMENT, UserRole.INSPECTION_STAFF,
      UserRole.DIRECTOR, UserRole.TRAINING_DIRECTOR, UserRole.ADMISSIONS_STAFF,
      UserRole.DOCUMENT_STAFF, UserRole.TEACHER_LEADER, UserRole.EXAM_STAFF]],
  ];

  it('matches the baseline menu matrix and resolves every listed route', () => {
    for (const role of Object.values(UserRole)) {
      const menu = permittedHtmlNavigation(role, (page) => canAccessUserPage({ role }, page, perms(role)));
      const routes = menu.flatMap((item) => item.routes);
      for (const [route, roles] of matrix) {
        expect(routes.filter((item) => item === route), role + ' / ' + route)
          .toEqual(roles.includes(role) ? [route] : []);
      }
    }
  });

  it('reviews online admissions only through the separate permission', () => {
    const principal = perms(UserRole.PRINCIPAL);
    expect(principal.has('admission:write')).toBe(false);
    principal.delete('admission:read');
    expect(canAccessUserPage({ role: UserRole.PRINCIPAL }, 'online-admissions', principal)).toBe(false);
    const scoped = { role: UserRole.TEACHER, linked_entity_id: 'teacher-id' };
    for (const [route] of matrix) {
      const read = new Set(['admission:read', 'resolution:read', 'report:read']);
      expect(canAccessUserPage(scoped, route, read)).toBe(false);
    }
  });
});

// Alignment-01 — regression cho các sửa quyền (BUG-03/05/06/07/08).
describe('Alignment-01 permission matrix', () => {
  it('limits report downloads to training leadership and the training department', () => {
    const allowed = [
      UserRole.ACADEMIC_DEPARTMENT,
      UserRole.VICE_PRINCIPAL,
      UserRole.PRINCIPAL,
      UserRole.DIRECTOR,
      UserRole.TRAINING_DIRECTOR,
    ];
    for (const role of allowed) {
      expect(hasPermission(perms(role), 'report:download'), role).toBe(true);
    }
    for (const role of [
      UserRole.DOCUMENT_STAFF,
      UserRole.EXAM_STAFF,
      UserRole.ACCOUNTANT,
      UserRole.OWNER,
      UserRole.BOARD_CHAIRMAN,
      UserRole.BOARD_MEMBER,
      UserRole.SYSTEM_ADMIN,
    ]) {
      expect(hasPermission(perms(role), 'report:download'), role).toBe(false);
    }
  });

  // BUG-03 (HDSD §11.4 tr.28): INVESTOR lập phiếu nộp hồ sơ cần
  // danh sách khóa → course:read. Vẫn KHÔNG được duyệt chi/phê BC.
  it('BUG-03: INVESTOR có course:read, vẫn chặn duyệt/thu tiền', () => {
    const p = perms(UserRole.INVESTOR);
    expect(hasPermission(p, 'course:read')).toBe(true);
    expect(canAccessPage(p, 'courses')).toBe(true);
    expect(hasPermission(p, 'finance:approve')).toBe(false);
    expect(hasPermission(p, 'report:approve')).toBe(false);
  });

  // BUG-05: nút Thu phí gate finance:write (API yêu cầu) — ACCOUNTANT
  // có finance:write + exam:read nên thực hiện được thu phí; không
  // cần exam:manage.
  it('BUG-05: ACCOUNTANT thu phí được mà không cần exam:manage', () => {
    const p = perms(UserRole.ACCOUNTANT);
    expect(hasPermission(p, 'finance:write')).toBe(true);
    expect(hasPermission(p, 'exam:read')).toBe(true);
    expect(hasPermission(p, 'exam:manage')).toBe(false);
    // INVESTOR có finance:write nhưng bị BE chặn ghi thu (scoped) —
    // FE ẩn nút bằng role check (ExamsPages.canCollectFee).
    expect(hasPermission(perms(UserRole.INVESTOR), 'finance:write')).toBe(true);
  });

  // BUG-06: "Ghi nhận đã lập BC2" = việc nhân sự trung tâm — route
  // chấp enrollment:write HOẶC report:approve; BE chặn scoped roles
  // ở service. FE gate = (enrollment:write | report:approve) && !scoped.
  it('BUG-06: nhân sự trung tâm ghi nhận được BC2', () => {
    const can = (role: UserRole) => {
      const p = perms(role);
      return (
        hasPermission(p, 'enrollment:write') ||
        hasPermission(p, 'report:approve')
      );
    };
    for (const role of [
      UserRole.DIRECTOR,
      UserRole.TRAINING_DIRECTOR,
      UserRole.DOCUMENT_STAFF,
    ]) {
      expect(can(role)).toBe(true);
    }
    // Chỉ xem (report:read) — không ghi nhận.
    for (const role of [
      UserRole.ACCOUNTANT,
      UserRole.ADMIN_STAFF,
      UserRole.OWNER,
      UserRole.TEACHER_LEADER,
    ]) {
      expect(can(role)).toBe(false);
    }
    // INVESTOR qua middleware (enrollment:write) nhưng BE scoped-guard
    // chặn — FE cũng ẩn nút theo role (SCOPED set trong Report2Page).
    expect(can(UserRole.INVESTOR)).toBe(true); // qua gate → nhưng
    expect(hasPermission(perms(UserRole.INVESTOR), 'report:read')).toBe(false);
    // → không mở được trang report2 nên không thấy nút.
    expect(canAccessPage(perms(UserRole.INVESTOR), 'report2')).toBe(false);
  });

  // BUG-07: OWNER = AggregateOnly — các trang tài chính row-level
  // phải nằm trong tập bị chặn menu; trang aggregate 'finance' vẫn mở.
  it('BUG-07: OWNER bị chặn trang tài chính row-level', () => {
    for (const page of [
      'submissions',
      'expenses',
      'vouchers',
      'payroll',
      'transactions',
      'reconcile',
      'yard-bookings',
    ]) {
      expect(AGGREGATE_BLOCKED_PAGES.has(page)).toBe(true);
      // Những trang này OWNER qua được canAccessPage (finance:read)
      // nên bắt buộc nằm trong tập chặn — nếu không sẽ lại 403.
      expect(canAccessPage(perms(UserRole.OWNER), page)).toBe(true);
    }
    const p = perms(UserRole.OWNER);
    expect(canAccessPage(p, 'finance')).toBe(true);
    expect(AGGREGATE_BLOCKED_PAGES.has('finance')).toBe(false);
    // OWNER vẫn xem được Dự toán ngân sách & Báo cáo tài chính tổng hợp kỳ (V4).
    expect(canAccessPage(p, 'budgets')).toBe(true);
    expect(AGGREGATE_BLOCKED_PAGES.has('budgets')).toBe(false);
    expect(canAccessPage(p, 'finance-reports')).toBe(true);
    expect(AGGREGATE_BLOCKED_PAGES.has('finance-reports')).toBe(false);
  });

  it('V4 RBAC: các vai trò vận hành được đồng bộ quyền theo đặc tả V4', () => {
    expect(hasPermission(perms(UserRole.DIRECTOR), 'audit:read')).toBe(true);
    expect(hasPermission(perms(UserRole.TRAINING_DIRECTOR), 'data:import')).toBe(true);
    expect(hasPermission(perms(UserRole.TRAINING_DIRECTOR), 'yard:book')).toBe(true);
    expect(hasPermission(perms(UserRole.DOCUMENT_STAFF), 'submission:read')).toBe(true);
    expect(canAccessPage(perms(UserRole.DOCUMENT_STAFF), 'submissions')).toBe(true);
    expect(hasPermission(perms(UserRole.DOCUMENT_STAFF), 'finance:read')).toBe(false);
    expect(hasPermission(perms(UserRole.TECHNICIAN), 'data:import')).toBe(true);
    expect(hasPermission(perms(UserRole.TECHNICIAN), 'yard:book')).toBe(true);
    expect(hasPermission(perms(UserRole.TEACHER_LEADER), 'yard:book')).toBe(true);
    expect(hasPermission(perms(UserRole.SYSTEM_ADMIN), 'data:import')).toBe(true);
  });

  // CN-I05: trang Văn bản & giải đáp gate bằng legal:read — nhóm
  // quyền pháp lý độc lập; STUDENT + INVESTOR không có quyền này
  // (index.html khách hàng không xếp vanban vào nav của họ).
  it('CN-I05: trang Văn bản & giải đáp cần legal:read', () => {
    expect(PAGE_PERMISSIONS.regulations).toEqual(['legal:read']);
    for (const [role, list] of Object.entries(ROLE_PERMISSIONS)) {
      const p = new Set(list);
      if (role === UserRole.STUDENT || role === UserRole.INVESTOR) {
        expect(canAccessPage(p, 'regulations')).toBe(false);
      } else {
        expect(canAccessPage(p, 'regulations')).toBe(true);
      }
    }
    // STUDENT vẫn đọc được documents (tài liệu khóa mình) — giữ
    // nguyên từ trước; trang Quy định không nằm trong menu HV.
    expect(canAccessPage(perms(UserRole.STUDENT), 'documents')).toBe(true);
  });

  it('UAT-RBAC: ẩn menu Tài chính trung tâm cho TECHNICIAN/INVESTOR và trang Cài đặt cho vai trò vận hành', () => {
    const tech = perms(UserRole.TECHNICIAN);
    const inv = perms(UserRole.INVESTOR);
    for (const centerFinancePage of [
      'finance',
      'vouchers',
      'payroll',
      'budgets',
      'finance-reports',
      'transactions',
      'reconcile',
      'finance-alerts',
    ]) {
      expect(isPageAccessibleForRole(UserRole.TECHNICIAN, tech, centerFinancePage)).toBe(false);
      expect(isPageAccessibleForRole(UserRole.INVESTOR, inv, centerFinancePage)).toBe(false);
    }
    expect(isPageAccessibleForRole(UserRole.TECHNICIAN, tech, 'expenses')).toBe(true);
    expect(isPageAccessibleForRole(UserRole.TECHNICIAN, tech, 'yard-bookings')).toBe(true);
    expect(isPageAccessibleForRole(UserRole.INVESTOR, inv, 'submissions')).toBe(true);
    expect(isPageAccessibleForRole(UserRole.INVESTOR, inv, 'expenses')).toBe(true);

    // Trang Cài đặt hệ thống chỉ mở cho SYSTEM_ADMIN, OWNER, DIRECTOR
    expect(isPageAccessibleForRole(UserRole.SYSTEM_ADMIN, perms(UserRole.SYSTEM_ADMIN), 'settings')).toBe(true);
    expect(isPageAccessibleForRole(UserRole.OWNER, perms(UserRole.OWNER), 'settings')).toBe(true);
    expect(isPageAccessibleForRole(UserRole.DIRECTOR, perms(UserRole.DIRECTOR), 'settings')).toBe(true);
    expect(isPageAccessibleForRole(UserRole.ADMIN_STAFF, perms(UserRole.ADMIN_STAFF), 'settings')).toBe(false);
    expect(isPageAccessibleForRole(UserRole.TEACHER, perms(UserRole.TEACHER), 'settings')).toBe(false);

    // Default post-login home path per role (without /admin prefix)
    expect(defaultHomePathForRole(UserRole.OWNER)).toBe('/my-center');
    expect(defaultHomePathForRole(UserRole.INVESTOR)).toBe('/my-group');
    expect(defaultHomePathForRole(UserRole.TEACHER)).toBe('/my-teaching');
    expect(defaultHomePathForRole(UserRole.STUDENT)).toBe('/my-learning');
    expect(defaultHomePathForRole(UserRole.DIRECTOR, 'INDEPENDENT')).toBe('/overview');
    expect(defaultHomePathForRole(UserRole.ACCOUNTANT, 'INDEPENDENT')).toBe('/finance');
    expect(defaultHomePathForRole(UserRole.TECHNICIAN, 'INDEPENDENT')).toBe('/inspections');
  });
});
