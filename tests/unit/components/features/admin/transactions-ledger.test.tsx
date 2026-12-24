import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { TransactionListRow } from '@/api/models';
import { TransactionsPage } from '@/components/features/admin/finance/transactions/TransactionsPage';
import { CATEGORY_GROUPS } from '@/components/features/admin/finance/transactions/ledger-meta';
import {
  LEDGER_VERSION_CONFLICT,
  ledgerEditChanges,
  ledgerEditDraft,
  ledgerEditError,
  ledgerEditReady,
} from '@/components/features/admin/finance/transactions/ledger-edit';
import { ledgerCsv, needsFilteredCsv, toCsv } from '@/components/features/admin/finance/transactions/ledger-export';

const { list, flags } = vi.hoisted(() => ({ list: vi.fn(), flags: { edit: true, settle: true } }));
vi.mock('@/stores/auth', () => ({ useAuthStore: (fn: (s: object) => unknown) => fn({ permissions: new Set(), user: {} }) }));
vi.mock('@/hooks/use-deep-link', () => ({ useDeepLinkParam: vi.fn() }));
vi.mock('@/api/endpoints/finance/finance', () => ({
  useListTransactions: (params: unknown) => {
    list(params);
    return { data: { data: [{ id: 'row', amount: 1, direction: 'IN', money_group: 'REVENUE', category: 'UNKNOWN_CODE', payment_status: 'UNPAID', can_edit: flags.edit, can_settle: flags.settle }], totals: { revenue: 987654, expense: 0, net: 987654, pass_through_in: 0, pass_through_out: 0 }, meta: { total: 42 } } };
  },
  useApprovalPreview: () => ({}), useConfirmYardRemittance: () => ({}), useRejectYardRemittance: () => ({}),
  useGetTransaction: () => ({}), usePayVoucher: () => ({}),
  editLedgerVoucher: vi.fn(), uploadVoucherProof: vi.fn(), voucherProofUrl: vi.fn(), submissionProofUrl: vi.fn(),
}));

const row = {
  id: 'r1',
  amount: 100,
  counterparty: 'NDT001 · Nguyễn Văn A',
  category: 'OTHER_INCOME',
  description: 'Ghi chú cũ',
  investor_id: 'inv-1',
  course_id: 'course-1',
  details: {},
} as TransactionListRow;

describe('Sổ thu chi', () => {
  it('hiện tổng máy chủ và nhãn thay thế cho danh mục lạ', () => {
    const html = renderToStaticMarkup(<TransactionsPage />);
    expect(html).toContain('42 khoản');
    expect(html).toContain('987.654');
    expect(html).toContain('Khoản khác');
    expect(html).not.toContain('UNKNOWN_CODE');
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ year: new Date().getFullYear() }));
  });

  it('chỉ hiện thao tác khi máy chủ cho phép', () => {
    const allowed = renderToStaticMarkup(<TransactionsPage />);
    expect(allowed).toContain('Xác nhận đã thu');
    expect(allowed).toContain('>Sửa<');
    flags.edit = false;
    flags.settle = false;
    const denied = renderToStaticMarkup(<TransactionsPage />);
    expect(denied).not.toContain('Xác nhận đã thu');
    expect(denied).not.toContain('>Sửa<');
  });

  it('năm ô lọc nhanh hiện sẵn trên bảng, năm chỉ có 6 lựa chọn', () => {
    const html = renderToStaticMarkup(<TransactionsPage />);
    expect(html).toContain('aria-label="Bộ lọc nhanh"');
    for (const label of ['Năm', 'Tháng', 'Loại', 'Danh mục', 'Trạng thái thanh toán']) {
      expect(html).toContain(`>${label}<`);
    }
    const yearSelect = html.match(/data-filter="year"[\s\S]*?<\/select>/)?.[0] ?? '';
    expect(yearSelect.match(/<option/g)).toHaveLength(6);
  });

  it('danh mục không lặp nhãn và bỏ mã máy chủ không trả', () => {
    const labels = CATEGORY_GROUPS.flatMap((group) => group.options.map((option) => option.label));
    const values = CATEGORY_GROUPS.flatMap((group) => group.options.map((option) => option.value));
    expect(new Set(labels).size).toBe(labels.length);
    expect(new Set(values).size).toBe(values.length);
    expect(values).not.toContain('SUBMISSION');
    expect(CATEGORY_GROUPS.map((group) => group.label)).toEqual(['Thu', 'Chi', 'Thu hộ', 'Nộp hộ']);
  });

  it('hộp Sửa lấy details.counterparty, không lấy đối tượng ghép', () => {
    expect(ledgerEditDraft(row).counterparty).toBe('');
    expect(ledgerEditDraft({ ...row, details: { counterparty: 'Người nộp riêng' } }).counterparty).toBe('Người nộp riêng');
  });

  it('hộp Sửa chỉ gửi trường đã đổi', () => {
    const initial = ledgerEditDraft(row);
    expect(ledgerEditChanges(initial, initial)).toEqual({});
    expect(ledgerEditChanges(initial, { ...initial, description: 'Ghi chú mới', amount: '250' })).toEqual({ description: 'Ghi chú mới', amount: 250 });
    expect(ledgerEditChanges(initial, { ...initial, counterparty: 'Người nộp riêng' })).toEqual({ counterparty: 'Người nộp riêng' });
  });

  it('thiếu lý do thì không gửi được', () => {
    const base = { hasMatch: true, amount: 100, conflict: false, changeCount: 1 };
    expect(ledgerEditReady({ ...base, reason: '   ' })).toBe(false);
    expect(ledgerEditReady({ ...base, reason: 'Sửa ghi chú' })).toBe(true);
    expect(ledgerEditReady({ ...base, reason: 'Sửa ghi chú', changeCount: 0 })).toBe(false);
  });

  it('409 báo tải lại', () => {
    expect(ledgerEditError(409, 'Lỗi khác')).toBe(LEDGER_VERSION_CONFLICT);
    expect(ledgerEditError(409, 'Lỗi khác')).toContain('tải lại');
    expect(ledgerEditError(500, 'Lỗi khác')).toBe('Lỗi khác');
  });

  it('đang lọc danh mục thì CSV lấy từ kết quả lọc', async () => {
    const filtered = [['23/12/2026', 'Thu', 'Thu từ phiếu nộp hồ sơ', 'A', 'ghi chú', '1.000 đ', 'Đã thu', '—']];
    const filteredRows = vi.fn().mockResolvedValue(filtered);
    const apiCsv = vi.fn().mockResolvedValue('api-csv');
    const csv = await ledgerCsv({ filters: { category: 'TUITION_SUBMISSION' }, search: '', headers: ['Ngày'], filteredRows, apiCsv });
    expect(filteredRows).toHaveBeenCalledTimes(1);
    expect(apiCsv).not.toHaveBeenCalled();
    expect(csv).toBe(toCsv(['Ngày'], filtered));
  });

  it('không có bộ lọc ngoài API thì giữ file API cũ', async () => {
    const apiCsv = vi.fn().mockResolvedValue('api-csv');
    await expect(ledgerCsv({ filters: {}, search: '', headers: [], filteredRows: vi.fn(), apiCsv })).resolves.toBe('api-csv');
    expect(needsFilteredCsv({}, 'tìm kiếm')).toBe(true);
    expect(needsFilteredCsv({ money_group: 'PASS_THROUGH_IN' }, '')).toBe(true);
    expect(needsFilteredCsv({ payment_status: 'UNPAID' }, '')).toBe(true);
  });
});
