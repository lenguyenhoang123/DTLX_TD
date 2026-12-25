import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getGetCourseQueryKey } from '@/api/endpoints/courses/courses';
import { CourseDetail } from '@/components/features/admin/courses/CourseDetail';

const { auth, request } = vi.hoisted(() => ({
  auth: { permissions: new Set<string>() },
  request: vi.fn(),
}));
vi.mock('@/stores/auth', () => ({
  useAuthStore: (select: (state: typeof auth) => unknown) => select(auth),
}));
vi.mock('@/api/mutator/custom-instance', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/api/mutator/custom-instance')>(),
  customInstance: request,
}));

const COURSE_ID = 'course-1';
const COURSE_CODE = '12345K000001';
const ASSIGN_LABEL = 'Cấp mã chính thức';

function renderCourse(client: QueryClient, officialCode?: string) {
  client.setQueryData(getGetCourseQueryKey(COURSE_ID), {
    data: { id: COURSE_ID, code: 'B-2026-K01', official_code: officialCode },
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <CourseDetail courseId={COURSE_ID} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  auth.permissions = new Set(['course:manage', 'enrollment:read', 'student:read']);
  request.mockReset();
});

describe('nút cấp mã chính thức trong chi tiết khóa', () => {
  it('hiện ngay cho người quản lý khi khóa chưa có mã', () => {
    expect(renderCourse(new QueryClient())).toContain(ASSIGN_LABEL);
    expect(request).not.toHaveBeenCalled();
  });

  it('ẩn nút nếu không có quyền quản lý khóa', () => {
    auth.permissions.delete('course:manage');
    expect(renderCourse(new QueryClient())).not.toContain(ASSIGN_LABEL);
  });

  it('khóa đã có mã thì nút cấp mã cho học viên còn thiếu, không tải từng hồ sơ học viên', () => {
    const html = renderCourse(new QueryClient(), COURSE_CODE);
    expect(html).toContain('Cấp mã cho học viên còn thiếu');
    expect(html).not.toContain(ASSIGN_LABEL);
    expect(request).not.toHaveBeenCalled();
  });
});
