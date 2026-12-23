import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PUBLIC_ADMISSION_CATALOG_KEY } from '@/api/admissions';
import type { UserRole } from '@/api/models';
import { AdminShell } from '@/components/layout/AdminShell';
import { useLiveSidebarCounts } from '@/components/features/training/use-sidebar-counts';

const queries = vi.hoisted(() => ({
  student: vi.fn(),
  resource: vi.fn(),
  admission: vi.fn(),
  finance: vi.fn(),
  voucher: vi.fn(),
  investor: vi.fn(),
}));
vi.mock('@/api/admissions', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/api/admissions')>(),
  useListOnlineAdmissions: queries.admission,
}));
vi.mock('@/api/endpoints/alerts/alerts', () => ({
  useListStudentAlerts: queries.student,
  useGetResourceAlerts: queries.resource,
}));
vi.mock('@/api/endpoints/finance/finance', () => ({
  useListFinancialAlerts: queries.finance,
  useListVouchers: queries.voucher,
}));
vi.mock('@/api/endpoints/investors/investors', () => ({ useGetInvestorOverview: queries.investor }));
vi.mock('@/auth/org-meta', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/auth/org-meta')>(),
  useOrgMetaData: () => undefined,
}));

function shell(preview: boolean, permissions: string[] = [], role?: UserRole) {
  function Workspace() {
    const counts = useLiveSidebarCounts({
      enabled: !preview,
      user: role ? { role } : undefined,
      permissions: new Set(permissions),
      listed: () => true,
    });
    return (
      <AdminShell
        groups={[{ title: 'Hồ sơ', items: [
          { id: 'alerts', label: 'Cảnh báo hồ sơ', to: '/alerts', icon: FileText, count: counts.alerts },
          { id: 'finance-alerts', label: 'Cảnh báo tài chính', to: '/finance-alerts', icon: FileText, count: counts['finance-alerts'] },
          { id: 'vouchers', label: 'Duyệt chi', to: '/vouchers', icon: FileText, count: counts.vouchers },
        ] }]}
        home="/overview" title="Tổng quan" group="Quản trị"
        preview={preview} identity={{ name: 'Người dùng', role: 'Giám đốc' }}
        signOut={<button type="button">Đăng xuất</button>}
      >
        Nội dung
      </AdminShell>
    );
  }
  const client = new QueryClient();
  client.setQueryData(PUBLIC_ADMISSION_CATALOG_KEY, {
    data: { center: { center_name: 'Trung tâm thử nghiệm', address: 'Địa chỉ thử nghiệm', hotline_primary: '0123456789' } },
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <StaticRouter location="/overview"><Workspace /></StaticRouter>
    </QueryClientProvider>,
  );
}

describe('Khung quản trị', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    queries.student.mockReturnValue({ data: { data: { groups: { documents: [{ severity: 'GAP' }, { severity: 'CHU_Y' }] } } } });
    queries.finance.mockReturnValue({ data: { data: [{}, {}] } });
    for (const key of ['resource', 'voucher', 'admission', 'investor'] as const) {
      queries[key].mockReturnValue({});
    }
  });

  it('mở đúng luồng đổi mật khẩu và dùng thông tin trung tâm trong chân trang', () => {
    const html = shell(false);
    expect(html).toMatch(/href="\/change-password"[^>]*>Đổi mật khẩu<\/a>/);
    expect(html).toMatch(/<footer[^>]*>.*Trung tâm thử nghiệm.*Địa chỉ thử nghiệm.*0123456789.*Dữ liệu lưu trên máy chủ của trung tâm\./);
  });

  it('hiện nhãn xem thử và lời giải thích trong chân trang', () => {
    const html = shell(true);
    expect(html).toMatch(/ops-preview-indicator[^>]*>.*Bản xem thử/);
    expect(html).toMatch(/<footer[^>]*>.*Bản chạy thử – dữ liệu minh hoạ/);
    expect(html).not.toContain('Đổi mật khẩu');
    expect(queries.student).toHaveBeenCalledWith(undefined, { query: { enabled: false } });
  });

  it('đếm cảnh báo gấp và tài chính, bỏ badge 0 và tắt truy vấn thiếu quyền', () => {
    expect(shell(false, ['alert:read', 'student:read', 'finance:read', 'finance:hub'])).toMatch(
      /ops-nav-count">1<\/b>.*ops-nav-count">2<\/b>/,
    );
    expect(shell(false)).not.toContain('ops-nav-count');
    expect(queries.student).toHaveBeenLastCalledWith(undefined, { query: { enabled: false } });
    expect(queries.finance).toHaveBeenLastCalledWith({ query: { enabled: false } });
    expect(queries.voucher).toHaveBeenLastCalledWith(expect.anything(), { query: { enabled: false } });
    expect(queries.admission).toHaveBeenLastCalledWith({ per_page: 1 }, false);
  });

  it('đếm cảnh báo tài chính theo quyền của trang dù thiếu quyền cảnh báo hồ sơ', () => {
    expect(shell(false, ['finance:read', 'finance:hub'], 'ACCOUNTANT')).toContain('ops-nav-count">2</b>');
    expect(queries.finance).toHaveBeenLastCalledWith({ query: { enabled: true } });
    expect(queries.student).toHaveBeenLastCalledWith(undefined, { query: { enabled: false } });

    shell(false, ['finance:read'], 'ACCOUNTANT');
    expect(queries.finance).toHaveBeenLastCalledWith({ query: { enabled: false } });
    shell(false, ['finance:read', 'finance:hub'], 'INVESTOR');
    expect(queries.finance).toHaveBeenLastCalledWith({ query: { enabled: false } });
  });

  it.each(['BOARD_CHAIRMAN', 'BOARD_MEMBER'] as const)('tắt truy vấn và số đếm duyệt chi cho %s', (role) => {
    queries.voucher.mockReturnValue({ data: { meta: { total: 7 } } });
    expect(shell(false, ['finance:read', 'finance:approve'], role)).not.toContain('ops-nav-count');
    expect(queries.voucher).toHaveBeenLastCalledWith({ approvable: true, per_page: 1 }, { query: { enabled: false } });
  });

  it('chỉ hỏi tổng số phiếu chi người dùng được duyệt', () => {
    queries.voucher.mockReturnValue({ data: { meta: { total: 7 } } });
    expect(shell(false, ['finance:read', 'finance:approve'], 'DIRECTOR')).toContain('ops-nav-count">7</b>');
    expect(queries.voucher).toHaveBeenLastCalledWith({ approvable: true, per_page: 1 }, { query: { enabled: true } });
  });
});
