// V5.5 — Governance & configurable RBAC unit tests:
// meta badge fallback an toàn, cây đơn vị, effective-permission-driven
// page access (revoke ẩn menu), locked-state mapping.
import { describe, expect, it } from 'vitest';
import {
  ORG_KIND_LABELS,
  RACI_LABELS,
  RESOLUTION_STATUS_LABELS,
  TASK_STATUS_LABELS,
  countOf,
} from '@/components/features/admin/governance/governance-meta';
import { canAccessUserPage } from '@/auth/permissions';

describe('governance-meta', () => {
  it('đủ nhãn cho mọi kind/status/RACI của BE', () => {
    for (const k of ['BOARD', 'EXECUTIVE', 'DEPARTMENT', 'CENTER', 'SUBUNIT'])
      expect(ORG_KIND_LABELS[k]).toBeTruthy();
    for (const s of ['ISSUED', 'IN_PROGRESS', 'DONE', 'CANCELLED'])
      expect(RESOLUTION_STATUS_LABELS[s]).toBeTruthy();
    for (const s of ['ASSIGNED', 'IN_PROGRESS', 'DONE', 'CANCELLED'])
      expect(TASK_STATUS_LABELS[s]).toBeTruthy();
    for (const r of ['', 'R', 'A', 'C', 'I']) expect(RACI_LABELS[r]).toBeTruthy();
    expect(TASK_STATUS_LABELS.ASSIGNED).toBeTruthy();
  });

  it('countOf đọc map counts của BE an toàn', () => {
    expect(countOf({ overdue: 3 }, 'overdue')).toBe(3);
    expect(countOf({ overdue: 'x' }, 'overdue')).toBe(0);
    expect(countOf(null, 'k')).toBe(0);
    expect(countOf({}, 'missing')).toBe(0);
  });
});

describe('canAccessUserPage — effective permissions (V5.5)', () => {
  // Trang governance mới phải gated bởi quyền tương ứng.
  it('role có org:read truy cập org-units; role không có thì không', () => {
    expect(canAccessUserPage({ role: 'DIRECTOR' }, 'org-units')).toBe(true);
    // INVESTOR không có org:read và cần linked_entity.
    expect(canAccessUserPage({ role: 'INVESTOR' }, 'org-units')).toBe(false);
    expect(canAccessUserPage({ role: 'STUDENT' }, 'tasks')).toBe(false);
  });

  it('effectivePerms BE-resolved ghi đè mirror cục bộ — revoke ẩn trang', () => {
    // ACCOUNTANT mirror có task:read — nhưng BE đã revoke → effective
    // set không còn task:* → trang tasks ẩn ngay.
    const revoked = new Set(['org:read', 'setting:read']);
    expect(canAccessUserPage({ role: 'ACCOUNTANT' }, 'tasks', revoked)).toBe(false);
    expect(canAccessUserPage({ role: 'ACCOUNTANT' }, 'org-units', revoked)).toBe(true);
  });

  it('effectivePerms cho thấy grant mở trang khi mirror chưa có', () => {
    // TECHNICIAN mirror không có resolution:read — BE cấp qua
    // override → menu hiện mà không cần sửa mirror.
    const granted = new Set(['org:read', 'task:read', 'resolution:read']);
    expect(canAccessUserPage({ role: 'TECHNICIAN' }, 'resolutions', granted)).toBe(true);
    expect(canAccessUserPage({ role: 'TECHNICIAN' }, 'resolutions')).toBe(false);
  });

  it('trang tasks mở với chỉ task:update (việc của tôi)', () => {
    const assigneeOnly = new Set(['task:update']);
    expect(canAccessUserPage({ role: 'ADMIN_STAFF' }, 'tasks', assigneeOnly)).toBe(true);
    expect(canAccessUserPage({ role: 'ADMIN_STAFF' }, 'resolutions', assigneeOnly)).toBe(false);
  });

  it('governance cần dashboard/resolution/task read', () => {
    expect(canAccessUserPage({ role: 'DIRECTOR' }, 'governance')).toBe(true);
    expect(canAccessUserPage({ role: 'BOARD_CHAIRMAN' }, 'governance')).toBe(true);
    // ACCOUNTANT có task:read → dashboard governance mở theo any-of
    // (BE /governance/dashboard cũng cho qua với task:read).
    expect(canAccessUserPage({ role: 'ACCOUNTANT' }, 'governance')).toBe(true);
    expect(canAccessUserPage({ role: 'INVESTOR' }, 'governance')).toBe(false);
  });

  it('không truyền effectivePerms → fallback mirror như trước', () => {
    expect(canAccessUserPage({ role: 'SYSTEM_ADMIN' }, 'governance')).toBe(true);
    expect(canAccessUserPage({ role: 'EXAM_STAFF' }, 'resolutions')).toBe(true);
    expect(canAccessUserPage({ role: 'ADMISSIONS_STAFF' }, 'resolutions')).toBe(false);
  });
});
