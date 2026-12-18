import { describe, expect, it } from 'vitest';
import { ROLE_WORKSPACES } from '@/auth/role-workspaces';
import { canAccessUserPage, defaultAdminPage, ROLE_PERMISSIONS, unavailableHtmlPage } from '@/auth/permissions';

describe('role workspaces', () => {
  it('covers exactly the current backend roles without adding unapproved roles', () => {
    expect(Object.keys(ROLE_WORKSPACES).sort()).toEqual(Object.keys(ROLE_PERMISSIONS).sort());
    for (const [role, workspace] of Object.entries(ROLE_WORKSPACES)) {
      expect(workspace.steps.length).toBeGreaterThan(0);
      const user = { role, linked_entity_id: 'entity' };
      expect(canAccessUserPage(user, 'workspace')).toBe(true);
      expect(workspace.steps.some((step) => canAccessUserPage(user, step.page))).toBe(true);
    }
  });
  it('uses the role-specific HTML landing page and preserves A06 scoped homes', () => {
    expect(defaultAdminPage('DIRECTOR')).toBe('overview');
    expect(defaultAdminPage('SYSTEM_ADMIN')).toBe('overview');
    expect(defaultAdminPage('DOCUMENT_STAFF')).toBe('workflow');
    expect(defaultAdminPage('ACCOUNTANT')).toBe('finance');
    expect(defaultAdminPage('ADMIN_STAFF')).toBe('alerts');
    expect(defaultAdminPage('TECHNICIAN')).toBe('inspections');
    expect(defaultAdminPage('TEACHER_LEADER')).toBe('teachers');
    expect(
      defaultAdminPage('TEACHER'),
    ).toBe('my-teaching');
    expect(defaultAdminPage('OWNER')).toBe('my-center');
    expect(canAccessUserPage({ role: 'DIRECTOR' }, 'workspace')).toBe(true);
    expect(canAccessUserPage({ role: 'OWNER' }, 'transactions')).toBe(false);
    expect(canAccessUserPage({ role: 'OWNER', extra_permissions: ['owner:finance_detail'] }, 'transactions')).toBe(true);
  });
  it('restricts generic staff pages even when a scoped account holds related API permissions', () => {
    const investor = { role: 'INVESTOR', linked_entity_id: 'inv' };
    const teacher = { role: 'TEACHER', linked_entity_id: 'gv' };
    const student = { role: 'STUDENT', linked_entity_id: 'hv' };
    expect(canAccessUserPage(investor, 'my-group')).toBe(true);
    for (const page of ['students', 'investors', 'courses', 'transactions', 'expenses', 'overview'])
      expect(canAccessUserPage(investor, page)).toBe(false);
    for (const page of ['students', 'exams', 'cabins', 'dat', 'overview'])
      expect(canAccessUserPage(teacher, page)).toBe(false);
    expect(canAccessUserPage(teacher, 'documents')).toBe(true);
    expect(canAccessUserPage(student, 'documents')).toBe(false);
    expect(canAccessUserPage(student, 'exams')).toBe(false);
    expect(canAccessUserPage({ role: 'SYSTEM_ADMIN' }, 'students')).toBe(false);
    expect(canAccessUserPage({ role: 'DOCUMENT_STAFF' }, 'submissions')).toBe(true);
    expect(unavailableHtmlPage({ role: 'DOCUMENT_STAFF' }, 'pending-submissions')).toBeUndefined();
    expect(unavailableHtmlPage(investor, 'pending-payroll')).toBeUndefined();
    expect(unavailableHtmlPage({ role: 'ACCOUNTANT' }, 'pending-payroll')).toBeUndefined();
    expect(canAccessUserPage({ role: 'ACCOUNTANT' }, 'payroll')).toBe(true);
    expect(canAccessUserPage(student, 'payroll')).toBe(false);
    expect(canAccessUserPage({ role: 'SYSTEM_ADMIN' }, 'data-hub')).toBe(true);
    // BOARD_CHAIRMAN là role thật (V5.1) — payroll nằm trong menu HĐ
    // của index.html nhưng là module row-level (lương/BH từng người):
    // aggregate-only không có board:* extra → sidebar ẩn item và
    // placeholder pending cũng ẩn (không quảng bá module bị khoá).
    expect(unavailableHtmlPage({ role: 'BOARD_CHAIRMAN' }, 'pending-payroll')).toBeUndefined();
    // Dynamic RBAC: extra_permissions board:salary_view mở khoá trang
    // payroll thật (finance:read có sẵn + aggregate-block gỡ); revoke
    // (không còn extra) khoá lại — không qua placeholder.
    expect(
      canAccessUserPage(
        { role: 'BOARD_CHAIRMAN', extra_permissions: ['board:salary_view'] },
        'payroll',
      ),
    ).toBe(true);
    expect(
      unavailableHtmlPage(
        { role: 'BOARD_CHAIRMAN', extra_permissions: ['board:salary_view'] },
        'pending-payroll',
      ),
    ).toBeUndefined();
    // Customer's final school NAV: payroll is not a chairman menu item.
    // Do not advertise a restricted placeholder or permit the direct route.
    expect(unavailableHtmlPage({ role: 'BOARD_CHAIRMAN' }, 'pending-payroll', undefined, 'SCHOOL_ATTACHED')).toBeUndefined();
    expect(canAccessUserPage({ role: 'BOARD_CHAIRMAN' }, 'payroll', undefined, 'SCHOOL_ATTACHED')).toBe(false);
    for (const role of Object.keys(ROLE_PERMISSIONS)) {
      expect(canAccessUserPage({ role, linked_entity_id: 'linked' }, defaultAdminPage(role))).toBe(true);
    }
  });
  it('denies anonymous, unknown, preview-only and unlinked scoped accounts', () => {
    expect(canAccessUserPage(undefined, 'workspace')).toBe(false);
    // BOARD_CHAIRMAN/BOARD_MEMBER là role thật từ V5.1 → vào được
    // workspace; chỉ vai trò đề xuất/không rõ/scoped chưa liên kết bị chặn.
    for (const role of [
      'COMPANY_DIRECTOR',
      'UNKNOWN_ROLE',
      'INVESTOR',
      'TEACHER',
      'STUDENT',
    ]) {
      expect(canAccessUserPage({ role }, 'workspace')).toBe(false);
    }
    for (const role of ['BOARD_CHAIRMAN', 'BOARD_MEMBER']) {
      expect(canAccessUserPage({ role }, 'workspace')).toBe(true);
    }
  });
  it.each(['BOARD_CHAIRMAN', 'BOARD_MEMBER'])('keeps %s aggregate-only under the V5.1 contract', (role) => {
    const user = { role };
    expect(canAccessUserPage(user, 'workspace')).toBe(true);
    expect(canAccessUserPage(user, 'my-center')).toBe(true);
    // Customer-approved 7/5 menu split: allocation and budget belong to the chairman only.
    expect(canAccessUserPage(user, 'allocation', undefined, 'SCHOOL_ATTACHED')).toBe(role === 'BOARD_CHAIRMAN');
    expect(canAccessUserPage(user, 'budgets', undefined, 'SCHOOL_ATTACHED')).toBe(role === 'BOARD_CHAIRMAN');
    for (const page of ['students', 'accounts', 'transactions', 'expenses', 'payroll', 'vouchers', 'submissions', 'reconcile', 'yard-bookings']) {
      expect(canAccessUserPage(user, page)).toBe(false);
    }
    expect(unavailableHtmlPage(user, 'pending-payroll')).toBeUndefined();
    expect(unavailableHtmlPage(user, 'pending-transactions')).toBeUndefined();
    expect(unavailableHtmlPage(user, 'pending-approvals')).toBeUndefined();
    expect(ROLE_PERMISSIONS[role as keyof typeof ROLE_PERMISSIONS]).not.toContain('finance:approve');
    expect(ROLE_PERMISSIONS[role as keyof typeof ROLE_PERMISSIONS]).not.toContain('finance:write');
  });
});
