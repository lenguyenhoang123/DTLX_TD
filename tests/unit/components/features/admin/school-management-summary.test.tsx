import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  permissions: new Set<string>(),
  summary: undefined as Record<string, number> | undefined,
  work: undefined as Record<string, unknown> | undefined,
  workError: false,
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
  useWorkSummary: () => ({
    isSuccess: mocks.work != null,
    isLoading: false,
    isError: mocks.workError,
    data: mocks.work ? { data: mocks.work } : undefined,
  }),
}));

vi.mock('@/api/admissions', () => ({
  usePublicAdmissionCatalog: () => ({ data: { data: { center: { authorities: ['Đào tạo: Sở Xây dựng tỉnh A'] } } } }),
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
    expect(html).toMatch(/Tồn quá 3 ngày<\/span><b><span[^>]*>4/);
    expect(html).toContain('href="/online-admissions?overdue=1"');
  });

  it('Việc chờ Ban Giám hiệu có dòng tồn quá 3 ngày, bỏ chữ hồ sơ tồn', () => {
    mocks.permissions = new Set(['admission:read', 'student:read', 'task:read']);
    mocks.summary = SUMMARY;
    const html = render(<SchoolManagementSummary path={path} />);
    expect(html).toContain('4 hồ sơ online tồn quá 3 ngày');
    expect(html).toContain('href="/online-admissions?overdue=1"');
    expect(html).not.toContain('hồ sơ tồn và kỳ sát hạch');
    expect(html).not.toContain('Chưa tổng hợp đầy đủ');
  });

  it('Việc chờ Ban Giám hiệu lấy số work-summary; số 0 thì ẩn dòng', () => {
    mocks.permissions = new Set(['dashboard:read', 'task:read']);
    mocks.summary = undefined;
    mocks.work = {
      spending_pending: { count: 3, amount: 1_500_000, needs_principal: 1 },
      report1_to_sign: 1,
      report1_to_sign_courses: [{ course_id: 'c1', code: 'K01', name: 'Khoá B K01', start_date: '2026-12-30' }],
      report1_due_soon: 1,
      upcoming_exam: {
        session_id: 's1',
        code: 'SH-01',
        date: '2026-12-24',
        candidates: 8,
      },
      upcoming_exam_unpaid: 4,
      courses_open: 2,
      slots_remaining: 10,
      vehicles_permit_expired: 1,
      vehicles_permit_expiring: 3,
      dat_attention: 0,
      urgent_alerts: 6,
    };
    const html = render(<SchoolManagementSummary path={path} />);
    expect(html).toContain('Ký báo cáo 1 Khoá B K01 (khai giảng 30/12/2026) gửi Sở Xây dựng tỉnh A');
    expect(html).toContain('1 khoản chi chờ Hiệu trưởng duyệt');
    expect(html).toContain('3 xe sắp hoặc đã hết giấy phép xe tập lái');
    expect(html).toContain('Kỳ sát hạch SH-01 ngày 24/12/2026: 8 thí sinh, 4 chưa nộp đủ lệ phí');
    expect(html).toContain('Gấp');
    expect(html).toContain('Chú ý');
    // dat_attention = 0 không phải việc chờ ở danh sách này.
    expect(html).not.toContain('DAT');
    // Không có việc: mọi số 0/null → câu trống.
    mocks.work = {
      spending_pending: null,
      report1_to_sign: null,
      report1_due_soon: null,
      upcoming_exam: null,
      upcoming_exam_unpaid: null,
      courses_open: null,
      slots_remaining: null,
      vehicles_permit_expired: null,
      dat_attention: null,
      urgent_alerts: null,
    };
    const empty = render(<SchoolManagementSummary path={path} />);
    expect(empty).toContain('Không có việc chờ xử lý.');
  });

  it('0 hồ sơ chờ thì ẩn dòng; tải số liệu lỗi thì không báo là hết việc', () => {
    mocks.permissions = new Set(['admission:read', 'student:read', 'task:read']);
    mocks.summary = { ...SUMMARY, pending: 0, supplemented: 0, overdue: 0 };
    mocks.work = undefined;
    const none = render(<SchoolManagementSummary path={path} />);
    expect(none).not.toContain('hồ sơ online chờ xử lý');
    expect(none).toContain('Không có việc chờ xử lý.');
    mocks.workError = true;
    const failed = render(<SchoolManagementSummary path={path} />);
    mocks.workError = false;
    expect(failed).toContain('Chưa tải được số liệu việc chờ.');
    expect(failed).not.toContain('Không có việc chờ xử lý.');
  });

  it('không có quyền hoặc lỗi thì hiện —, không hiện 0', () => {
    mocks.permissions = new Set();
    mocks.summary = SUMMARY;
    const html = render(<SchoolCenterPage path={path} />);
    expect(html).toMatch(/Tồn quá 3 ngày<\/span><b><span[^>]*>—/);
    expect(html).not.toMatch(/Tồn quá 3 ngày<\/span><b><span[^>]*>0/);
    expect(html).not.toContain('Hồ sơ online tồn quá 3 ngày');

    mocks.permissions = new Set(['admission:read', 'student:read']);
    mocks.summary = undefined; // query lỗi → không có summary
    const failed = render(<SchoolCenterPage path={path} />);
    expect(failed).toMatch(/Tồn quá 3 ngày<\/span><b><span[^>]*>—/);
  });
});
