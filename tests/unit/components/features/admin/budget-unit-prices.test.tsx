import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { UnitPrices } from '@/components/features/admin/finance/budgets/UnitPrices';
import {
  changedUnitPrices,
  conflictingUnitPrices,
  mergeUnitPrices,
  unitPriceEntries,
} from '@/components/features/admin/finance/budgets/unit-prices';

const FEES = {
  EXAM_FEE: { name: 'EXAM_FEE', amount: 300000 },
  PHI_THI: { name: 'Phí thi', amount: 300000 },
  OTHER: { name: '', amount: 50000 },
};

const mock = vi.hoisted(() => ({
  permissions: new Set<string>(),
  setting: {} as Record<string, unknown>,
  settingCalls: [] as Array<{ key: string; enabled: boolean | undefined }>,
  roster: {} as Record<string, unknown>,
  mutateAsync: vi.fn(),
  invalidate: vi.fn(),
}));

vi.mock('@/stores/auth', () => ({
  useAuthStore: (select: (state: { permissions: Set<string> }) => unknown) =>
    select({ permissions: mock.permissions }),
}));

vi.mock('@/auth/permissions', () => ({
  hasPermission: (perms: ReadonlySet<string>, perm: string) => perms.has(perm),
}));

vi.mock('@/api/endpoints/settings/settings', () => ({
  useGetSetting: (key: string, options?: { query?: { enabled?: boolean } }) => {
    mock.settingCalls.push({ key, enabled: options?.query?.enabled });
    return mock.setting;
  },
  useUpsertSetting: () => ({ mutateAsync: mock.mutateAsync, isPending: false }),
}));

vi.mock('@/api/endpoints/finance/finance', () => ({
  useGetPayrollRoster: () => mock.roster,
}));

vi.mock('@/lib/query-client', () => ({
  queryClient: { invalidateQueries: mock.invalidate },
}));

describe('Đơn giá dùng để tính các khoản thu (C-41)', () => {
  beforeEach(() => {
    mock.permissions = new Set(['setting:read']);
    mock.settingCalls = [];
    mock.setting = { isPending: false, data: { data: { value: FEES } } };
    mock.roster = { data: { data: { employer_insurance_rate: 0.215 } } };
    mock.mutateAsync.mockReset();
    mock.invalidate.mockReset();
  });

  it('người chỉ xem không có ô nhập và nút lưu', () => {
    const html = renderToStaticMarkup(<UnitPrices />);
    expect(html).toContain('Đơn giá dùng để tính các khoản thu');
    expect(html).toContain('Phí thi');
    expect(html).toContain('300.000đ');
    expect(html).not.toContain('<input');
    expect(html).not.toContain('Lưu đơn giá');
  });

  it('người có setting:manage thấy ô nhập và nút lưu', () => {
    mock.permissions = new Set(['setting:read', 'setting:manage']);
    const html = renderToStaticMarkup(<UnitPrices />);
    expect(html).toContain('type="number"');
    expect(html).toContain('Lưu đơn giá');
  });

  it('không hiện mã thô; tên trống hoặc tên dạng mã hiện "Khoản khác"', () => {
    mock.permissions = new Set(['setting:read', 'setting:manage']);
    const html = renderToStaticMarkup(<UnitPrices />);
    expect(html).not.toContain('EXAM_FEE');
    expect(html).not.toContain('PHI_THI');
    expect(html).toContain('Khoản khác');
    expect(html).toContain('Phí thi');
  });

  it('không có setting:read thì ẩn khối và không gọi API', () => {
    mock.permissions = new Set(['finance:read']);
    const html = renderToStaticMarkup(<UnitPrices />);
    expect(html).toBe('');
    expect(mock.settingCalls).toEqual([{ key: 'fees.schedule', enabled: false }]);
  });

  it('đang tải thì hiện trạng thái tải', () => {
    mock.setting = { isPending: true };
    expect(renderToStaticMarkup(<UnitPrices />)).toContain('Đang tải đơn giá');
  });

  it('chưa cấu hình (404) thì nhắc lập biểu phí trong Cài đặt', () => {
    mock.setting = {
      isPending: false,
      isError: true,
      error: new ApiError({ status: 404, code: 'NOT_FOUND', message: 'not found' }),
    };
    expect(renderToStaticMarkup(<UnitPrices />)).toContain('Chưa lập biểu phí trong Cài đặt');
  });

  it('hiện tỷ lệ bảo hiểm trung tâm đóng kèm lối sửa ở trang Lương', () => {
    const html = renderToStaticMarkup(<UnitPrices />);
    expect(html).toContain('Bảo hiểm trung tâm đóng (%)');
    expect(html).toContain('21,5%');
    expect(html).toContain('Sửa ở trang Lương');
  });

  it('không có dữ liệu lương thì ghi "Chưa có dữ liệu", không tự điền 21,5', () => {
    mock.roster = {};
    const html = renderToStaticMarkup(<UnitPrices />);
    expect(html).toContain('Chưa có dữ liệu');
    expect(html).not.toContain('21,5');
  });

  it('chỉ thay amount của khoản đã đổi, giữ nguyên mã, tên và trường khác', () => {
    const latest = {
      A: { name: 'Khoản A', amount: 1000, note: 'giữ nguyên' },
      B: { name: 'Khoản B', amount: 2000 },
    };
    const { value, missing } = mergeUnitPrices(latest, { B: 2500 });
    expect(missing).toEqual([]);
    expect(value).toEqual({
      A: { name: 'Khoản A', amount: 1000, note: 'giữ nguyên' },
      B: { name: 'Khoản B', amount: 2500 },
    });
  });

  it('đổi một khoản thì dữ liệu gửi đi chỉ có khoản đó', () => {
    expect(changedUnitPrices(unitPriceEntries(FEES), { PHI_THI: '350000' })).toEqual({
      ok: true,
      changed: { PHI_THI: 350000 },
    });
  });

  it('số âm, ô trống hoặc số lẻ thì báo lỗi và không gửi', () => {
    const entries = unitPriceEntries(FEES);
    for (const draft of [{ PHI_THI: '-1' }, { PHI_THI: '' }, { PHI_THI: '1.5' }]) {
      const result = changedUnitPrices(entries, draft);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toContain('Phí thi');
    }
  });

  it('khoản đã bị xoá ở nơi khác thì báo để không lưu đè', () => {
    const { missing } = mergeUnitPrices({ A: { name: 'A', amount: 1 } }, { B: 2 });
    expect(missing).toEqual(['B']);
  });

  it('phát hiện khoản đã đổi từ lúc bắt đầu nhập', () => {
    expect(changedUnitPrices(
      [{ code: 'A', label: 'A', amount: 150 }],
      { A: '120' },
      { A: 100 },
    )).toEqual({ ok: true, changed: { A: 120 } });
    expect(changedUnitPrices([], { A: '120' }, { A: 100 }))
      .toEqual({ ok: true, changed: { A: 120 } });
    expect(conflictingUnitPrices(
      { A: { name: 'A', amount: 150 }, B: { name: 'B', amount: 200 } },
      { A: 120, B: 250 },
      { A: 100, B: 200 },
    )).toEqual(['A']);
  });
});
