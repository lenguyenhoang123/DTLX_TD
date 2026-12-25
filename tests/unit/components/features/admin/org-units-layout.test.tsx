import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import OrgUnitsPage from '@/components/features/admin/governance/OrgUnitsPage';

vi.mock('@/api/admissions', () => ({ usePublicAdmissionCatalog: () => ({ data: undefined }) }));

const mocks = vi.hoisted(() => ({
  permissions: new Set<string>(),
  units: undefined as Record<string, unknown>[] | undefined,
}));

vi.mock('@/stores/auth', () => {
  const state = () => ({ permissions: mocks.permissions, user: { role: 'SYSTEM_ADMIN' } });
  const useAuthStore = (selector: (s: ReturnType<typeof state>) => unknown) => selector(state());
  return { useAuthStore: Object.assign(useAuthStore, { getState: state }) };
});
vi.mock('@/api/endpoints/users/users', () => ({ useListUsers: () => ({}) }));
vi.mock('@/api/endpoints/governance/governance', () => {
  const mutation = () => ({ isPending: false, mutate: vi.fn(), mutateAsync: vi.fn() });
  return {
    useListOrgUnits: () => ({
      isPending: !mocks.units,
      isSuccess: !!mocks.units,
      isError: false,
      data: mocks.units ? { data: mocks.units } : undefined,
    }),
    useAddMember: mutation,
    useCreateOrgUnit: mutation,
    useDeleteOrgUnit: mutation,
    useRemoveMember: mutation,
    useUpdateMember: mutation,
    useUpdateOrgUnit: mutation,
  };
});

const unit = (id: string, name: string, kind: string) => ({
  id, name, kind, code: id, display_order: 0, is_active: true, member_count: 0, members: [],
});
const SCHOOL = [unit('HDT', 'Hội đồng trường', 'BOARD'), unit('TT', 'Trung tâm Đào tạo lái xe', 'CENTER')];

describe('Cơ cấu tổ chức: mọi tài khoản cùng một giao diện', () => {
  beforeEach(() => {
    mocks.permissions = new Set(['org:read', 'org:manage']);
    mocks.units = SCHOOL;
  });

  it('quản trị hệ thống thấy sơ đồ như vai trò của trường và vẫn quản lý được', () => {
    const admin = renderToStaticMarkup(<OrgUnitsPage />);
    expect(admin).toBe(renderToStaticMarkup(<OrgUnitsPage school />));
    expect(admin).toContain('Khối trung tâm và cơ sở');
    expect(admin).toContain('Cập nhật nhân sự');
    expect(admin).toContain('Quản lý phân cấp');
    expect(admin).toContain('Xem danh sách đơn vị và phân công nhân sự');
  });

  it('trung tâm độc lập không có Hội đồng trường vẫn giữ bảng đơn vị', () => {
    mocks.units = [unit('TT', 'Trung tâm A', 'CENTER')];
    const html = renderToStaticMarkup(<OrgUnitsPage />);
    expect(html).not.toContain('HỘI ĐỒNG TRƯỜNG');
    expect(html).toContain('Thêm đơn vị');
  });

  it('đang tải thì chưa vẽ bảng, tránh nháy giao diện', () => {
    mocks.units = undefined;
    const html = renderToStaticMarkup(<OrgUnitsPage />);
    expect(html).toContain('Đang tải cơ cấu');
    expect(html).not.toContain('Thêm đơn vị');
  });
});
