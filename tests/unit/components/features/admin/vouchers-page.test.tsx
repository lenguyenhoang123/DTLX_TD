import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VouchersPage } from '@/components/features/admin/finance/vouchers/VouchersPage';
import {
  VOUCHER_CATEGORIES,
  VOUCHER_FORM_NOTE,
  voucherCreateBody,
} from '@/components/features/admin/finance/vouchers/voucher-meta';

const mock = vi.hoisted(() => ({
  permissions: new Set<string>(),
  listCalls: [] as Array<Record<string, unknown>>,
  vouchers: [] as Array<Record<string, unknown>>,
  accountantLimit: null as number | null,
  tiers: [] as Array<{ role: string; limit?: number | null }>,
  deepLinks: {} as Record<string, string>,
  fired: new Set<string>(),
  mutateAsync: vi.fn(),
}));

vi.mock('@/stores/auth', () => ({
  useAuthStore: (select: (state: { permissions: Set<string> }) => unknown) =>
    select({ permissions: mock.permissions }),
}));

vi.mock('@/auth/permissions', () => ({
  hasPermission: (perms: ReadonlySet<string>, perm: string) => perms.has(perm),
}));

vi.mock('@/hooks/use-deep-link', () => ({
  useDeepLinkParam: (param: string, onValue: (value: string) => void) => {
    const value = mock.deepLinks[param];
    if (!value || mock.fired.has(param)) return;
    mock.fired.add(param);
    onValue(value);
  },
}));

vi.mock('@/components/features/admin/finance/vouchers/voucher-lookups', () => ({
  useAllInvestors: () => ({ data: { data: [] } }),
  useAllCourses: () => ({ data: { data: [] } }),
}));

vi.mock('@/api/endpoints/finance/finance', () => ({
  useListVouchers: (params: Record<string, unknown>) => {
    mock.listCalls.push(params);
    return {
      data: {
        data: mock.vouchers,
        meta: { page: 1, per_page: 10, total: mock.vouchers.length, total_pages: 1 },
      },
    };
  },
  useApprovalPreview: () => ({ data: { data: { tiers: mock.tiers, accountant_limit: mock.accountantLimit, configured: mock.tiers.length > 0 } } }),
  useCreateVoucher: () => ({ mutateAsync: mock.mutateAsync, isPending: false }),
  useApproveVoucher: () => ({ mutate: vi.fn(), isPending: false }),
  useRejectVoucher: () => ({ mutateAsync: vi.fn(), isPending: false }),
  usePayVoucher: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAttachVoucherPaymentProof: () => ({ mutateAsync: vi.fn(), isPending: false }),
  uploadVoucherProof: vi.fn(),
  voucherProofUrl: vi.fn(),
}));

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: 'v1',
    category: 'UTILITIES',
    description: 'Tiền điện tháng 1',
    amount: 100000,
    paid_amount: 0,
    outstanding: 100000,
    tier_configured: true,
    can_approve: false,
    can_reject: false,
    can_pay: false,
    tx_type: 'VOUCHER',
    direction: 'OUT',
    approval_status: 'PENDING',
    details: {},
    created_at: '2026-01-02T12:00:00',
    updated_at: '2026-01-02T12:00:00',
    ...overrides,
  };
}

describe('Trang Thu – chi vận hành / Duyệt chi (C-37, C-42, C-43, C-44)', () => {
  beforeEach(() => {
    mock.permissions = new Set();
    mock.listCalls = [];
    mock.vouchers = [];
    mock.tiers = [];
    mock.deepLinks = {};
    mock.fired = new Set();
    mock.mutateAsync.mockReset();
  });

  it('mọi vai trò xem được đều có tab Lập phiếu và tab Duyệt chi', () => {
    mock.permissions = new Set(['finance:read']);
    const html = renderToStaticMarkup(<VouchersPage />);
    expect(html).toContain('Lập phiếu');
    expect(html).toContain('Duyệt chi');
  });

  it('tab Duyệt chi gọi for_approval=true và không hiện nút lập phiếu', () => {
    mock.permissions = new Set(['finance:read', 'finance:write']);
    const html = renderToStaticMarkup(<VouchersPage approvalOnly />);
    expect(mock.listCalls.at(-1)).toMatchObject({ for_approval: true, direction: 'OUT' });
    expect(html).not.toContain('Lập phiếu thu / chi');
  });

  it('?approval_status=PENDING mở Duyệt chi và lọc chờ duyệt', () => {
    mock.permissions = new Set(['finance:read']);
    mock.deepLinks = { approval_status: 'PENDING' };
    renderToStaticMarkup(<VouchersPage />);
    expect(mock.listCalls.at(-1)).toMatchObject({ for_approval: true, status: 'PENDING' });
  });

  it('nút Duyệt / Không duyệt chỉ hiện theo cờ can_approve, can_reject từng dòng', () => {
    mock.permissions = new Set(['finance:read']);
    mock.vouchers = [
      row({ id: 'a', required_tier: 'DIRECTOR', can_approve: true, can_reject: false }),
      row({ id: 'b', can_approve: false, can_reject: true }),
      row({ id: 'c', can_approve: false, can_reject: false }),
    ];
    const html = renderToStaticMarkup(<VouchersPage approvalOnly />);
    expect(html.match(/Duyệt<\/button>/g) ?? []).toHaveLength(1);
    expect(html.match(/Không duyệt<\/button>/g) ?? []).toHaveLength(1);
  });

  it('hiện tên người duyệt kèm ngày, hoặc người từ chối kèm lý do; thiếu tên thì bỏ', () => {
    mock.permissions = new Set(['finance:read']);
    mock.vouchers = [
      row({
        id: 'a',
        approval_status: 'APPROVED',
        approved_by_name: 'Nguyễn Văn A',
        approved_at: '2026-01-02T12:00:00',
      }),
      row({
        id: 'b',
        approval_status: 'REJECTED',
        rejected_by_name: 'Trần Thị B',
        details: { reject_reason: 'Thiếu hoá đơn' },
      }),
      row({ id: 'c', approval_status: 'REJECTED', details: { reject_reason: 'Không rõ' } }),
    ];
    const html = renderToStaticMarkup(<VouchersPage approvalOnly />);
    expect(html).toContain('Người duyệt: Nguyễn Văn A · 02/01/2026');
    expect(html).toContain('Từ chối: Trần Thị B · Thiếu hoá đơn');
    expect(html.match(/Từ chối:/g) ?? []).toHaveLength(1);
  });

  it('hướng dẫn hai ngưỡng đọc từ tiers của approval-preview, không có thì ẩn', () => {
    mock.permissions = new Set(['finance:read']);
    mock.tiers = [
      { role: 'DIRECTOR', limit: 5000000 },
      { role: 'PRINCIPAL', limit: 20000000 },
    ];
    const html = renderToStaticMarkup(<VouchersPage approvalOnly />);
    expect(html).toContain('Mọi khoản chi do kế toán lập phải được duyệt trước khi chi.');
    expect(html).toContain('Đến 5.000.000đ do Giám đốc Trung tâm duyệt, trên mức đó do Hiệu trưởng (chủ tài khoản) duyệt.');
    expect(html).not.toContain('Phó Hiệu trưởng');
    mock.accountantLimit = 2000000;
    expect(renderToStaticMarkup(<VouchersPage approvalOnly />)).toContain('Khoản chi trên 2.000.000đ do kế toán lập');
    mock.accountantLimit = null;
    mock.tiers = [];
    const empty = renderToStaticMarkup(<VouchersPage approvalOnly />);
    expect(empty).not.toContain('do Giám đốc Trung tâm duyệt');
  });

  it('mã danh mục lạ hiện "Khoản khác", không in mã thô', () => {
    mock.permissions = new Set(['finance:read']);
    mock.vouchers = [row({ category: 'MYSTERY_CODE' })];
    const html = renderToStaticMarkup(<VouchersPage />);
    expect(html).toContain('Khoản khác');
    expect(html).not.toContain('MYSTERY_CODE');
  });

  it('danh mục lập phiếu không có lương, bảo hiểm, phí thi, nộp hộ, thu lưu lượng', () => {
    const forbidden = ['lương', 'bảo hiểm', 'lệ phí thi', 'phí thi', 'nộp hộ', 'thu hộ', 'lưu lượng'];
    for (const meta of Object.values(VOUCHER_CATEGORIES)) {
      const label = meta.label.toLowerCase();
      for (const word of forbidden) expect(label).not.toContain(word);
    }
    expect(VOUCHER_FORM_NOTE).toBe('Lương, lệ phí thi, phiếu nộp hồ sơ lập ở trang riêng');
  });

  it('collected gửi đúng cho phiếu thu và không có với khoản chi', () => {
    const base = {
      direction: 'IN' as const,
      category: 'OTHER_INCOME',
      voucherNo: '',
      voucherDate: '',
      counterparty: '',
      amount: 100000,
      paymentMethod: 'CASH',
      paidBy: '',
      description: 'Thu hoạt động khác',
      investorId: '',
      courseId: '',
      collected: false,
      payImmediately: false,
    };
    expect(voucherCreateBody(base).collected).toBe(false);
    expect(voucherCreateBody({ ...base, collected: true }).collected).toBe(true);
    const expense = voucherCreateBody({
      ...base,
      direction: 'OUT',
      category: 'UTILITIES',
      collected: true,
    });
    expect('collected' in expense).toBe(false);
  });

  it('gửi kèm nhà đầu tư và khoá khi đã chọn', () => {
    const body = voucherCreateBody({
      direction: 'OUT',
      category: 'UTILITIES',
      voucherNo: 'PC-01',
      voucherDate: '',
      counterparty: '',
      amount: 50000,
      paymentMethod: 'TRANSFER',
      paidBy: '',
      description: 'Chi điện',
      investorId: 'inv-1',
      courseId: 'course-1',
      collected: true,
      payImmediately: false,
    });
    expect(body).toMatchObject({ investor_id: 'inv-1', course_id: 'course-1' });
  });
});
