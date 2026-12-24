import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { FinanceOverviewPage } from '@/components/features/admin/finance/overview/FinanceOverviewPage';
import { SchoolFinanceReportPage } from '@/components/features/admin/finance/reports/SchoolFinancePages';

const mock = vi.hoisted(() => ({ role: 'SYSTEM_ADMIN', permissions: new Set<string>(), response: {} as Record<string, unknown>, period: 'year', copied: undefined as (() => Promise<string[][]>) | undefined }));
vi.mock('react', async load => {
  const original = await load<typeof import('react')>();
  return { ...original, useState: (initial: unknown) => original.useState(initial === 'year' ? mock.period : initial) };
});
vi.mock('@/stores/auth', () => ({ useAuthStore: Object.assign((select: (state: unknown) => unknown) => select({ user: { role: mock.role }, permissions: mock.permissions }), { getState: () => ({ status: 'idle' }) }) }));
vi.mock('@/auth/permissions', async load => ({ ...await load<typeof import('@/auth/permissions')>(), canAccessUserPage: () => mock.role === 'SYSTEM_ADMIN' }));
vi.mock('@/auth/org-meta', async load => ({ ...await load<typeof import('@/auth/org-meta')>(), useOrgModel: () => 'SCHOOL_ATTACHED' }));
vi.mock('@/api/endpoints/finance/finance', () => ({ usePeriodFinanceReport: () => mock.response, useGetBudgetReport: () => ({ isPending: false }) }));
vi.mock('@/api/admissions', () => ({ usePublicAdmissionCatalog: () => ({ data: { data: { center: { name: 'Trung tâm Mẫu', parent_org: 'Sở Mẫu' } } } }) }));
vi.mock('@/components/features/admin/finance/overview/FinanceOverviewDetails', () => ({ FinanceOverviewDetails: () => <h2>Chi tiết phân tích tài chính</h2> }));
vi.mock('@/components/shared/CopyTableButton', () => ({ CopyTableButton: ({ rows, label }: { rows: () => Promise<string[][]>; label: string }) => { mock.copied = rows; return <button>{label}</button>; } }));

const periods = Array.from({ length: 12 }, (_, i) => {
  const amount = (i + 1) * 1000;
  return { label: `Tháng ${i + 1}`, revenue: amount * 4, expense: amount * 2, net_operating: amount * 2, revenue_by_category: { OTHER_INCOME: amount * 4 }, expense_by_category: { PAYROLL_SALARY: amount * 2 }, pass_through_in: amount, pass_through_out: amount / 2, pass_through_items: [{ kind: 'EXAM', collected: amount, remitted: amount / 2 }] };
});
const report = { granularity: 'month', periods, operating_revenue: 312000, operating_expense: 156000, operating_net: 156000, compare_revenue: 0, compare_expense: 0, compare_net: 0, receivable_debt: 123456, receivable_debtor_count: 1, receivables_by_investor: [{ investor_id: 'i1', investor_code: 'DT1', full_name: 'Đối tác Riêng', amount: 123456 }], activity: {}, pass_through_items: [] };
const overview = () => renderToStaticMarkup(<MemoryRouter><FinanceOverviewPage path={page => `/${page}`} /></MemoryRouter>);
const paper = () => renderToStaticMarkup(<SchoolFinanceReportPage />);
const numeric = (str: string) => Number(str.replace(/[^\d]/g, ''));

describe('Tổng quan tài chính và biểu báo cáo', () => {
  it('hiện các khối, liên kết chờ duyệt và so sánh khi năm trước bằng 0', () => {
    mock.role = 'SYSTEM_ADMIN';
    mock.permissions = new Set(['finance:read', 'finance:write', 'voucher:read']);
    mock.response = { data: { data: report } };
    const html = overview();
    for (const text of ['approval_status=PENDING', 'Cơ cấu doanh thu', 'Cơ cấu chi phí', 'Thu hộ và nộp hộ', 'Hoạt động', 'Đối tác Riêng', 'Năm trước chưa có số liệu', 'Ngân sách cần chú ý', 'Chi tiết phân tích tài chính']) expect(html).toContain(text);
    expect(html).not.toMatch(/Infinity|NaN/);
  });

  it('chỉ hiện tổng nợ cho người xem tổng hợp và xử lý danh sách null', () => {
    mock.role = 'BOARD_MEMBER';
    mock.permissions = new Set(['finance:read']);
    for (const debts of [report.receivables_by_investor, null]) {
      mock.response = { data: { data: { ...report, receivables_by_investor: debts } } };
      const html = overview();
      expect(html).toContain('123.456');
      expect(html).not.toContain('Đối tác Riêng');
    }
    mock.response = { isError: true };
    expect(overview()).toContain('Chưa có dữ liệu');
    expect(overview()).not.toMatch(/>0\s*[đ₫]/);
  });

  it.each([['year', 78000], ['q1', 6000], ['m2', 2000]])('khớp biểu và Excel cho kỳ %s', async (period, amount) => {
    mock.permissions = new Set(['finance:read', 'data:export', 'setting:read']);
    mock.period = period;
    mock.response = { isSuccess: true, data: { data: report } };
    const html = paper();
    expect(html).toContain('Trung tâm Mẫu');
    expect(html).toContain('Công nợ phải thu từ nhà đầu tư (tính đến ngày lập)');
    const rows = await mock.copied!();
    let details = 0;
    const totals = [];
    for (const [label, value] of rows) {
      expect(html).toContain(label);
      if (value) expect(html).toContain(value);
      if (!value) details = 0;
      else if (label === 'Cộng') {
        expect(numeric(value)).toBe(details);
        totals.push(details);
      } else if (!/^(III|VI)\./.test(label)) details += numeric(value);
      else if (label.startsWith('VI.')) expect(numeric(value)).toBe(123456);
    }
    expect(totals).toEqual([amount * 4, amount * 2, amount, amount / 2]);
  });

  it('hiện hai tên ở đầu biểu với tài khoản Hội đồng không có quyền đọc cấu hình', () => {
    mock.role = 'BOARD_MEMBER';
    mock.permissions = new Set(['finance:read']);
    mock.period = 'year';
    mock.response = { isSuccess: true, data: { data: report } };
    const html = paper();
    expect(html).toMatch(/Sở Mẫu.*Trung tâm Mẫu.*BÁO CÁO THU CHI/);
  });

  it('ẩn nút xuất và giữ trạng thái thiếu nợ', () => {
    mock.permissions = new Set(['finance:read']);
    mock.response = { isSuccess: true, data: { data: { ...report, receivable_debt: null } } };
    const html = paper();
    expect(html).toContain('Chưa có dữ liệu');
    expect(html).not.toMatch(/In báo cáo|Sao chép sang Excel/);
  });
});
