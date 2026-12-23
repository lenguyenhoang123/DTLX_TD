import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  permissions: new Set<string>(),
  summary: undefined as Record<string, number> | undefined,
}));

vi.mock('@/stores/auth', () => {
  const session = () => ({
    status: 'authenticated',
    user: { id: 'u1', role: 'PRINCIPAL' },
    permissions: mocks.permissions,
  });
  const useAuthStore = (selector: (s: unknown) => unknown) => selector(session());
  useAuthStore.getState = session;
  return { useAuthStore };
});

vi.mock('@/api/endpoints/dashboard/dashboard', () => ({
  useDashboardOverview: () => ({ isSuccess: false }),
  useDashboardExam: () => ({ isSuccess: false }),
  useDashboardMe: () => ({ isSuccess: false }),
}));

vi.mock('@/api/endpoints/governance/governance', () => ({
  useAlerts: () => ({ isSuccess: false, isError: false }),
  useListOrgUnits: () => ({ isSuccess: true, data: { data: [] } }),
}));

vi.mock('@/api/admissions', () => ({
  useListOnlineAdmissions: () => ({
    isSuccess: mocks.summary != null,
    data: mocks.summary ? { data: { summary: mocks.summary } } : undefined,
  }),
}));

vi.mock('@/auth/permissions', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/auth/permissions')>();
  return { ...actual, canAccessUserPage: () => true };
});

vi.mock('@/components/features/admin/governance/SchoolCouncilSummary', () => ({
  SchoolMembers: () => null,
}));

import {
  SchoolCenterPage,
  SchoolManagementSummary,
} from '@/components/features/admin/governance/SchoolManagementSummary';

const path = (page: string) => `/${page}`;
const render = (node: React.ReactNode) =>
  renderToStaticMarkup(<MemoryRouter>{node}</MemoryRouter>);

const SUMMARY = {
  total: 9,
  pending: 3,
  reviewing: 1,
  need_supplement: 1,
  supplemented: 1,
  approved: 1,
  enrolled: 1,
  rejected: 1,
  overdue: 4,
};

describe('Tồn quá 3 ngày trên tổng quan trường (L11)', () => {
  it('ô Tồn quá 3 ngày hiện summary.overdue và link mở trang đã lọc', () => {
    mocks.permissions = new Set([
      'admission:read',
      'student:read',
      'dashboard:read',
      'task:read',
    ]);
    mocks.summary = SUMMARY;
    const html = render(<SchoolCenterPage path={path} />);
    expect(html).toMatch(/Tồn quá 3 ngày<\/span><b>4/);
    expect(html).toContain('href="/online-admissions?overdue=1"');
  });

  it('Việc chờ Ban Giám hiệu có dòng tồn quá 3 ngày, bỏ chữ hồ sơ tồn', () => {
    mocks.permissions = new Set(['admission:read', 'student:read', 'task:read']);
    mocks.summary = SUMMARY;
    const html = render(<SchoolManagementSummary path={path} />);
    expect(html).toMatch(/Hồ sơ online tồn quá 3 ngày<\/span><b>4/);
    expect(html).toContain('href="/online-admissions?overdue=1"');
    expect(html).not.toContain('hồ sơ tồn và kỳ sát hạch');
  });

  it('không có quyền hoặc lỗi thì hiện —, không hiện 0', () => {
    mocks.permissions = new Set();
    mocks.summary = SUMMARY;
    const html = render(<SchoolCenterPage path={path} />);
    expect(html).toMatch(/Tồn quá 3 ngày<\/span><b>—/);
    expect(html).not.toMatch(/Tồn quá 3 ngày<\/span><b>0/);
    expect(html).not.toContain('Hồ sơ online tồn quá 3 ngày');

    mocks.permissions = new Set(['admission:read', 'student:read']);
    mocks.summary = undefined; // query lỗi → không có summary
    const failed = render(<SchoolCenterPage path={path} />);
    expect(failed).toMatch(/Tồn quá 3 ngày<\/span><b>—/);
  });
});
