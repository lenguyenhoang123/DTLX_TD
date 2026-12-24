import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  role: 'SYSTEM_ADMIN' as string | undefined,
  permissions: new Set<string>(['setting:read', 'setting:console', 'admission:write', 'student:manage']),
  orgModel: 'INDEPENDENT',
  filters: {} as Record<string, string | undefined>,
  // Số đếm từ máy chủ (summary) — cố ý khác số dòng đang xem (items chỉ có 1-2 dòng).
  summary: {
    new_7_days: 31,
    total: 99,
    pending: 13,
    reviewing: 4,
    need_supplement: 6,
    supplemented: 7,
    approved: 3,
    enrolled: 2,
    rejected: 1,
    overdue: 9,
  },
  items: [] as Array<Record<string, unknown>>,
  // Cấu hình giấy tờ đang áp dụng phía máy chủ: 5 ô luôn bắt buộc +
  // 1 ô bắt buộc riêng cho nâng hạng (khác số 4 của mẫu).
  docSlots: [
    { doc_type: 'portrait', ui_slot: 'anh', label: 'Ảnh chân dung', always_required: true, upgrade_required: false },
    { doc_type: 'cccd_front', ui_slot: 'cccdT', label: 'Căn cước mặt trước', always_required: true, upgrade_required: false },
    { doc_type: 'cccd_back', ui_slot: 'cccdS', label: 'Căn cước mặt sau', always_required: true, upgrade_required: false },
    { doc_type: 'health_check', ui_slot: 'suckhoe', label: 'Giấy khám sức khoẻ', always_required: true, upgrade_required: false },
    { doc_type: 'application_form', ui_slot: 'don', label: 'Đơn đề nghị học lái xe', always_required: true, upgrade_required: false },
    { doc_type: 'gplx', ui_slot: 'gplx', label: 'Giấy phép lái xe đang có', always_required: false, upgrade_required: true },
  ],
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
    useListAdmissionCampuses: () => ({ data: { data: [] } }),
    useListTrainingClasses: () => ({ data: { data: [] } }),
    usePublicAdmissionCatalog: () => ({ data: { data: { doc_slots: mocks.docSlots } } }),
  };
});

vi.mock('@/api/student-exports', () => ({
  downloadOnlineAdmissionsExcel: vi.fn(),
}));

import {
  admissionDocProgress,
  admissionWarnings,
  isAdmissionOverdue,
  OnlineAdmissionsTab,
} from '@/components/features/admin/students/admissions/OnlineAdmissionsTab';

const DAY = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY).toISOString();
const docEntry = () => ({ file_key: 'k/file.png', title: 'Tệp', uploaded_at: '', uploaded_by: '', has_paper: false });

const eligibility = (over: Record<string, unknown> = {}) => ({
  reference_date: '2026-12-01',
  reference_label: 'ngày nộp hồ sơ',
  applicant_age: 20,
  min_age: 18,
  eligible_from_date: '2024-01-01',
  age_ok: true,
  is_upgrade: false,
  required_seniority_years: 0,
  seniority_ok: true,
  required_safe_km: 0,
  safe_km_ok: true,
  existing_class_ok: true,
  passed: true,
  reasons: [],
  ...over,
});

const row = (over: Record<string, unknown> = {}) => ({
  id: 'a1',
  code: 'OL-0001',
  full_name: 'Nguyễn Văn A',
  cccd_number: '080210001234',
  phone: '0901234567',
  date_of_birth: '2006-01-01',
  status: 'PENDING',
  status_label: 'Mới nộp',
  documents: {},
  created_at: daysAgo(1),
  updated_at: daysAgo(1),
  training_class_code: 'B',
  license_class: 'B',
  history: [],
  eligibility: eligibility(),
  ...over,
});

function setAdmin() {
  mocks.role = 'SYSTEM_ADMIN';
  mocks.permissions = new Set(['setting:read', 'setting:console', 'admission:write', 'student:manage']);
  mocks.filters = {};
}

function renderTab() {
  return renderToStaticMarkup(
    <MemoryRouter>
      <OnlineAdmissionsTab />
    </MemoryRouter>,
  );
}

describe('Hồ sơ online B-18/B-19', () => {
  it('đếm giấy tờ theo cấu hình tuyển sinh đang áp dụng, không đặt cứng số 4', () => {
    setAdmin();
    const normal = row({
      documents: { portrait: docEntry(), cccd_front: docEntry() },
    }) as never;
    mocks.items = [normal];
    const html = renderTab();

    expect(html).toContain('Xem ảnh (2/5)');
    expect(html).not.toContain('(2/4)');
    expect(admissionDocProgress(normal as never, mocks.docSlots)).toEqual({
      present: 2,
      total: 5,
      missingLabels: ['Căn cước mặt sau', 'Giấy khám sức khoẻ', 'Đơn đề nghị học lái xe'],
    });

    // Hồ sơ nâng hạng cộng thêm ô giấy phép lái xe đang có vào tổng bắt buộc.
    const upgrade = row({
      id: 'a2',
      documents: { portrait: docEntry() },
      existing_license_class: 'B',
      eligibility: eligibility({ is_upgrade: true }),
    }) as never;
    mocks.items = [upgrade];
    const upgradeHtml = renderTab();
    expect(upgradeHtml).toContain('Xem ảnh (1/6)');
    expect(upgradeHtml).toContain('Thiếu Giấy phép lái xe đang có');
  });

  it('nhãn thiếu giấy, chưa đủ điều kiện và tồn quá hạn; hồ sơ đã xong không bị nhãn tồn', () => {
    setAdmin();
    const stale = row({
      created_at: daysAgo(5),
      eligibility: eligibility({ passed: false, applicant_age: 16, age_ok: false }),
    }) as never;
    mocks.items = [stale];
    const html = renderTab();

    expect(html).toContain('>Cần chú ý<');
    expect(html).toContain('Thiếu Ảnh chân dung');
    expect(html).toContain('Thiếu Căn cước mặt trước');
    expect(html).toContain('Chưa đủ điều kiện tuổi');
    expect(html).toContain('Tồn quá hạn — cần gọi thí sinh');

    // Đã tiếp nhận / từ chối: không nhãn nào, kể cả tồn quá hạn dù gửi đã lâu.
    const enrolled = row({
      id: 'a3',
      status: 'ENROLLED',
      status_label: 'Đã tiếp nhận',
      enrollment_id: 'e1',
      created_at: daysAgo(30),
      documents: { portrait: docEntry() },
      eligibility: eligibility({ passed: false }),
    }) as never;
    expect(admissionWarnings(enrolled, mocks.docSlots)).toEqual([]);
    expect(isAdmissionOverdue(enrolled)).toBe(false);
    mocks.items = [enrolled];
    const enrolledHtml = renderTab();
    expect(enrolledHtml).toContain('Đã chuyển');
    // Đã chuyển vẫn bấm xem ảnh được như cũ.
    expect(enrolledHtml).toContain('Xem ảnh');
    expect(enrolledHtml).not.toContain('cần gọi thí sinh');

    const rejected = row({
      id: 'a4',
      status: 'REJECTED',
      status_label: 'Từ chối',
      created_at: daysAgo(30),
    }) as never;
    expect(admissionWarnings(rejected, mocks.docSlots)).toEqual([]);
  });

  it('quy tắc tồn đúng máy chủ: chỉ Mới nộp/Đã bổ sung gửi trước hơn 3 ngày, đúng 3 ngày chưa quá hạn', () => {
    const now = new Date('2026-12-10T12:00:00+07:00');
    const at = (msAgo: number) => new Date(now.getTime() - msAgo).toISOString();
    expect(isAdmissionOverdue({ status: 'PENDING', created_at: at(3 * DAY) }, now)).toBe(false);
    expect(isAdmissionOverdue({ status: 'PENDING', created_at: at(3 * DAY + 1) }, now)).toBe(true);
    expect(isAdmissionOverdue({ status: 'SUPPLEMENTED', created_at: at(4 * DAY) }, now)).toBe(true);
    expect(isAdmissionOverdue({ status: 'REVIEWING', created_at: at(30 * DAY) }, now)).toBe(false);
    expect(isAdmissionOverdue({ status: 'APPROVED', created_at: at(30 * DAY) }, now)).toBe(false);
  });

  it('ô Chờ xử lý và Tồn quá hạn lấy số tổng từ máy chủ, cả số 7 ngày qua', () => {
    setAdmin();
    mocks.items = [row()];
    const html = renderTab();

    // Chờ xử lý = Mới nộp (13) + Đã bổ sung (7) của summary, không đếm dòng đang xem.
    expect(html).toContain('Chờ xử lý');
    expect(html).toContain('Mới nộp + Đã bổ sung');
    expect(html).toMatch(/Chờ xử lý[\s\S]{0,300}?<span[^>]*>20<\/span>/);
    expect(html).toContain('Tồn quá hạn');
    expect(html).toMatch(/Tồn quá hạn[\s\S]{0,300}?<span[^>]*>9<\/span>/);
    expect(html).toContain('7 ngày qua: <b>31</b> hồ sơ mới');
  });

  it('nút cấu hình tuyển sinh chỉ hiện cho người mở được trang Cài đặt', () => {
    setAdmin();
    mocks.items = [row()];
    const html = renderTab();
    expect(html).toContain('>Cấu hình tuyển sinh<');
    expect(html).toContain('href="/settings?tab=admissions"');

    mocks.role = 'ADMIN_STAFF';
    mocks.permissions = new Set(['admission:write']);
    const denied = renderTab();
    expect(denied).not.toContain('>Cấu hình tuyển sinh<');
    expect(denied).not.toContain('/settings?tab=admissions');
    setAdmin();
  });

  it('cuối bảng có ghi chú đặt đường dẫn, mã QR lên fanpage, Zalo và bảng thông báo', () => {
    setAdmin();
    mocks.items = [row()];
    const html = renderTab();
    expect(html).toContain('fanpage và Zalo');
    expect(html).toContain('mã QR');
    expect(html).toContain('bảng thông báo');
    // Giữ các nút dẫn trang nộp hồ sơ hiện có.
    expect(html).toContain('>Sao chép link<');
    expect(html).toContain('>Mở trang<');
  });
});
