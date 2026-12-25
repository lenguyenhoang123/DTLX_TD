import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Report1Tab } from '@/components/features/admin/courses/report1/Report1Tab';
import { Report2Page } from '@/components/features/admin/graduation/report2/Report2Page';

const mocks = vi.hoisted(() => ({
  permissions: new Set<string>(),
  role: 'TRAINING_DIRECTOR',
  report1Export: vi.fn(),
  report1Data: { data: { total_students: 2, complete_count: 1, incomplete_count: 1, students: [{ enrollment_id: 'e1', student_code: 'HV1', full_name: 'Học viên', missing: ['documents'], complete: false }] } },
  report2: { data: { total: 3, eligible_count: 2, sent_count: 1, entries: [] } },
}));

vi.mock('@/stores/auth', () => ({
  useAuthStore: (select: (state: unknown) => unknown) => select({ permissions: mocks.permissions, user: { role: mocks.role } }),
}));
vi.mock('@/auth/permissions', () => ({
  hasAnyPermission: (perms: Set<string>, values: string[]) => values.some((value) => perms.has(value)),
  hasPermission: (perms: Set<string>, value: string) => perms.has(value),
  isAggregateOnlyRole: () => false,
  isEntityScopedRole: (role?: string) => role === 'INVESTOR',
}));
vi.mock('@/api/endpoints/report1/report1', () => ({
  usePreviewReport1: () => ({ data: mocks.report1Data, isPending: false, isError: false }),
  useSubmitReport1: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useApproveReport1: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useFileReport1: () => ({ mutateAsync: vi.fn(), isPending: false }),
  report1ExportData: mocks.report1Export,
}));
vi.mock('@/api/endpoints/report2/report2', () => ({
  usePreviewReport2: () => ({ data: mocks.report2, isPending: false, isError: false, refetch: vi.fn() }),
  useSubmitReport2: () => ({ mutateAsync: vi.fn(), isPending: false }),
  report2ExportData: vi.fn(),
}));
vi.mock('@/components/features/admin/graduation/useCoursePicker', () => ({
  useCoursePicker: () => ({ courseId: 'course-id-12345678', picker: <div>Khoá học</div>, courses: { data: { data: [{ id: 'course-id-12345678', code: 'K01' }] } } }),
}));

describe('tải báo cáo theo quyền', () => {
  beforeEach(() => {
    mocks.permissions = new Set(['report:read', 'report:download', 'course:read', 'enrollment:write', 'report:approve']);
    mocks.role = 'TRAINING_DIRECTOR';
    mocks.report1Export.mockReset();
  });

  it('Báo cáo 1 chỉ hiện hồ sơ thiếu và nút tải cho Phòng Đào tạo, không tải khi mở trang', () => {
    const html = renderToStaticMarkup(<Report1Tab course={{ id: 'c1', code: 'K01' } as never} />);
    expect(html).toContain('Tải Báo cáo 1');
    expect(html).toContain('Hồ sơ còn thiếu');
    expect(html).not.toContain('Chưa có tên trung tâm');
    expect(html).not.toContain('Xem trước Báo cáo 1');
    expect(html).not.toContain('Sao chép sang Excel');
    expect(mocks.report1Export).not.toHaveBeenCalled();
  });

  it('ẩn nút tải Báo cáo 1 với bộ phận hồ sơ', () => {
    mocks.role = 'DOCUMENT_STAFF';
    mocks.permissions.delete('report:download');
    const html = renderToStaticMarkup(<Report1Tab course={{ id: 'c1', code: 'K01' } as never} />);
    expect(html).not.toContain('Tải Báo cáo 1');
    expect(html).toContain('Chỉ Phòng Đào tạo và Ban lãnh đạo tải được Báo cáo 1.');
  });

  it('Báo cáo 2 không hiện bảng khi người dùng không được ghi nhận', () => {
    mocks.role = 'INVESTOR';
    const html = renderToStaticMarkup(<Report2Page />);
    expect(html).toContain('3 học viên');
    expect(html).not.toContain('Số CC');
    expect(html).not.toContain('Khoá chưa có học viên.');
  });
});
