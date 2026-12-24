import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  role: 'ADMIN_STAFF' as string | undefined,
  permissions: new Set<string>(['admission:write']),
  params: [] as Array<Record<string, unknown>>,
}));

vi.mock('@/stores/auth', () => ({
  useAuthStore: Object.assign(
    (selector: (s: unknown) => unknown) =>
      selector({ user: { role: mocks.role }, permissions: mocks.permissions }),
    { getState: () => ({ status: 'idle', user: { role: mocks.role }, permissions: mocks.permissions }) },
  ),
}));

vi.mock('@/auth/org-meta', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/auth/org-meta')>();
  return { ...actual, useOrgModel: () => 'INDEPENDENT' };
});

vi.mock('@/api/admissions', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/admissions')>();
  return {
    ...actual,
    useListOnlineAdmissions: (params: Record<string, unknown>) => {
      mocks.params.push(params);
      return {
        data: {
          data: {
            items: [],
            summary: {
              total: 0,
              pending: 0,
              reviewing: 0,
              need_supplement: 0,
              supplemented: 0,
              approved: 0,
              enrolled: 0,
              rejected: 0,
              overdue: 0,
            },
            meta: { total: 0, page: 1, per_page: 10, total_pages: 1 },
          },
        },
        isPending: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      };
    },
    usePublicAdmissionCatalog: () => ({ data: undefined }),
    useListAdmissionCampuses: () => ({ data: { data: [] } }),
    useListTrainingClasses: () => ({ data: { data: [] } }),
  };
});

vi.mock('@/api/student-exports', () => ({
  downloadOnlineAdmissionsExcel: vi.fn(),
}));

import {
  clearOverdueSearch,
  overdueFilterFromSearch,
  OnlineAdmissionsTab,
} from '@/components/features/admin/students/admissions/OnlineAdmissionsTab';

const renderAt = (entry: string) =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[entry]}>
      <OnlineAdmissionsTab />
    </MemoryRouter>,
  );

describe('Hồ sơ online đọc lọc tồn quá hạn từ URL (L11)', () => {
  it('?overdue=1 bật bộ lọc, hiện rõ đang lọc và nút bỏ lọc', () => {
    mocks.role = 'ADMIN_STAFF';
    mocks.permissions = new Set(['admission:write']);
    mocks.params.length = 0;
    const html = renderAt('/online-admissions?overdue=1');
    expect(mocks.params[mocks.params.length - 1]).toMatchObject({ overdue: true });
    expect(html).toContain('Đang lọc: hồ sơ tồn quá 3 ngày');
    expect(html).toContain('Bỏ lọc');
  });

  it('mở trang bình thường thì không đổi gì', () => {
    mocks.params.length = 0;
    const html = renderAt('/online-admissions');
    expect(mocks.params[mocks.params.length - 1]?.overdue).toBeUndefined();
    expect(html).not.toContain('Đang lọc: hồ sơ tồn quá 3 ngày');
    expect(html).not.toContain('Bỏ lọc');
  });

  it('bỏ lọc xoá tham số overdue khỏi URL, giữ tham số khác', () => {
    expect(overdueFilterFromSearch('1')).toBe(true);
    expect(overdueFilterFromSearch('true')).toBe(true);
    expect(overdueFilterFromSearch(null)).toBeUndefined();
    expect(overdueFilterFromSearch('0')).toBeUndefined();
    const next = clearOverdueSearch(new URLSearchParams('overdue=1&status=PENDING'));
    expect(next.get('overdue')).toBeNull();
    expect(next.get('status')).toBe('PENDING');
  });
});
