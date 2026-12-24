import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  role: 'ADMIN_STAFF' as string | undefined,
  permissions: new Set<string>(['data:export', 'admission:write', 'setting:manage']),
  orgModel: 'INDEPENDENT',
  filters: {} as Record<string, string | undefined>,
  summary: {
    total: 9,
    pending: 3,
    reviewing: 1,
    need_supplement: 1,
    supplemented: 1,
    approved: 1,
    enrolled: 1,
    rejected: 1,
  },
  items: [] as Array<Record<string, unknown>>,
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
  return { ...actual, useOrgModel: () => mocks.orgModel };
});

vi.mock('@/hooks/use-server-list', () => ({
  useServerList: () => ({
    params: {},
    searchInput: '',
    filters: mocks.filters,
    page: 1,
    perPage: 10,
    sort: 'created_at',
    order: 'desc',
    setFilter: vi.fn(),
    setSearchInput: vi.fn(),
    toggleSort: vi.fn(),
    setPage: vi.fn(),
    setPageSize: vi.fn(),
    resetFilters: vi.fn(),
  }),
}));

vi.mock('@/api/admissions', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/admissions')>();
  return {
    ...actual,
    useListOnlineAdmissions: () => ({
      data: {
        data: {
          items: mocks.items,
          summary: mocks.summary,
          meta: { total: mocks.items.length, page: 1, per_page: 10, total_pages: 1 },
        },
      },
      isPending: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    }),
    usePublicAdmissionCatalog: () => ({ data: { data: { doc_slots: [{ doc_type: 'portrait', label: 'Ảnh chân dung', always_required: true }] } } }),
    useListAdmissionCampuses: () => ({ data: { data: [] } }),
    useListTrainingClasses: () => ({ data: { data: [] } }),
  };
});

vi.mock('@/api/student-exports', () => ({
  downloadOnlineAdmissionsExcel: vi.fn(),
}));

import { OnlineAdmissionsTab } from '@/components/features/admin/students/admissions/OnlineAdmissionsTab';

const renderTab = () =>
  renderToStaticMarkup(
    <MemoryRouter>
      <OnlineAdmissionsTab />
    </MemoryRouter>,
  );

const row = (over: Record<string, unknown> = {}) => ({
  id: 'a1',
  code: 'OL-0001',
  full_name: 'Nguyễn Văn A',
  cccd_number: '080210001234',
  phone: '0901234567',
  status: 'PENDING',
  status_label: 'Mới nộp',
  documents: {},
  created_at: '2026-12-01T08:00:00Z',
  updated_at: '2026-12-01T08:00:00Z',
  training_class_code: 'B',
  license_class: 'B',
  history: [],
  ...over,
});

/** Ghép các ô đếm của dải trạng thái: [nhãn, số]. */
function chips(html: string): Array<[string, number]> {
  return [...html.matchAll(/<button[^>]*aria-pressed="[^"]*"[^>]*><span>(.*?)<\/span><span[^>]*>(\d+)<\/span><\/button>/g)]
    .map(([, label, count]) => [label, Number(count)] as [string, number]);
}

describe('Hồ sơ online (GD-08 / YC-12)', () => {
  it('dải trạng thái bấm để lọc có số đếm theo bảy trạng thái, ô gộp chờ xử lý và ô tồn', () => {
    mocks.filters = {};
    mocks.items = [row()];
    const html = renderTab();
    expect(chips(html)).toEqual([
      ['Tất cả', 9],
      ['Mới nộp', 3],
      ['Đang xem xét', 1],
      ['Cần bổ sung', 1],
      ['Đã bổ sung', 1],
      ['Đã duyệt', 1],
      ['Đã tiếp nhận', 1],
      ['Từ chối', 1],
      ['Chờ xử lý', 4],
      ['Tồn quá hạn', 0],
    ]);
  });

  it('đánh dấu ô đang lọc và có cột Điện thoại, Ảnh, Phần mềm nghiệp vụ', () => {
    mocks.filters = { status: 'REVIEWING' };
    mocks.items = [
      row({
        id: 'a1',
        documents: { portrait: { file_key: 'k/portrait.png', title: 'Ảnh', uploaded_at: '', uploaded_by: '', has_paper: false } },
        status: 'ENROLLED',
        status_label: 'Đã tiếp nhận',
        enrollment_id: 'e1',
      }),
      row({ id: 'a2', phone: '0912345678' }),
    ];
    const html = renderTab();
    expect(html).toMatch(/<button[^>]*aria-pressed="true"[^>]*><span>Đang xem xét<\/span>/);
    for (const header of ['Điện thoại', 'Ảnh', 'Phần mềm nghiệp vụ']) {
      expect(html).toContain(`>${header}<`);
    }
    // Điện thoại che theo quy tắc hiện có (chỉ còn 4 số cuối).
    expect(html).toContain('…4567');
    expect(html).toContain('…5678');
    expect(html).not.toContain('0901234567');
    // Ảnh có → xem ảnh; thiếu → báo thiếu.
    expect(html).toContain('Xem ảnh');
    expect(html).toContain('Thiếu ảnh');
    // Chuyển sang phần mềm nghiệp vụ.
    expect(html).toContain('Đã tạo ghi danh');
    expect(html).toContain('Chưa chuyển');
  });

  it('nút đầu trang theo quyền: thông báo, sao chép link, mở trang, xuất Excel', () => {
    mocks.filters = {};
    mocks.items = [row()];
    mocks.permissions = new Set(['data:export', 'admission:write']);
    const html = renderTab();
    for (const label of ['Thông báo tuyển sinh', 'Sao chép link', 'Mở trang', 'Xuất Excel']) {
      expect(html).toContain(`>${label}<`);
    }
    expect(html).toContain('href="/tuyen-sinh"');

    mocks.permissions = new Set(['admission:write']);
    const noExport = renderTab();
    expect(noExport).not.toContain('>Xuất Excel<');
    expect(noExport).toContain('>Sao chép link<');
    expect(noExport).toContain('>Mở trang<');
  });

  it('vai trò chỉ xem tổng hợp không thấy danh sách hồ sơ cá nhân', () => {
    mocks.role = 'BOARD_CHAIRMAN';
    mocks.permissions = new Set();
    expect(renderTab()).toBe('');
    mocks.role = 'ADMIN_STAFF';
  });
});
