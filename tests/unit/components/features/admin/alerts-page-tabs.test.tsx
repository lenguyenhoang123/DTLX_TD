import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AlertsPage from '@/components/features/admin/AlertsPage';
import { ViolationsPage } from '@/components/features/admin/operations/violations/ViolationsPage';

const mocks = vi.hoisted(() => ({ student: vi.fn(), resource: vi.fn(), governance: vi.fn(), violations: vi.fn(), listStudents: vi.fn() }));
const auth = vi.hoisted(() => ({ permissions: new Set(['alert:read', 'student:read', 'data:import', 'resolution:read']), user: { role: 'SYSTEM_ADMIN' } }));
vi.mock('@/api/endpoints/alerts/alerts', () => ({ useListStudentAlerts: mocks.student, useGetResourceAlerts: mocks.resource }));
vi.mock('@/api/endpoints/governance/governance', () => ({ useAlerts: mocks.governance }));
vi.mock('@/api/endpoints/students/students', () => ({ useListStudents: mocks.listStudents }));
vi.mock('@/api/endpoints/courses/courses', () => ({ useListCourses: () => ({ data: { data: [] } }) }));
vi.mock('@/stores/auth', () => ({ useAuthStore: (select: (state: typeof auth) => unknown) => select(auth) }));
vi.mock('@/components/features/admin/ImportDataDialog', () => ({ default: () => <button>Nhập danh sách vi phạm</button> }));
vi.mock('@/components/features/admin/operations/violations/StudentViolationDetail', () => ({ StudentViolationDetail: () => null }));
vi.mock('@/components/features/admin/operations/violations/C08ImportCard', () => ({ C08ImportCard: () => null }));

function renderAlerts() {
  const client = new QueryClient();
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/alerts?group=c08_violations']}><AlertsPage /></MemoryRouter>
    </QueryClientProvider>,
  );
}

function renderStandaloneViolations() {
  const client = new QueryClient();
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter><ViolationsPage list={{} as never} q={{ isPending: true } as never} /></MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Nhãn tab cảnh báo', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.resource.mockReturnValue({ isPending: true });
    mocks.student.mockReturnValue({ isPending: true });
    mocks.governance.mockReturnValue({ isPending: true });
    mocks.listStudents.mockReturnValue({ isPending: true });
    mocks.violations.mockReturnValue({});
  });

  it('không hiện số khi truy vấn chưa có dữ liệu', () => {
    const html = renderAlerts();
    expect(html).toMatch(/Học viên<\/button>/);
    expect(html).toMatch(/Phương tiện &amp; Giáo viên<\/button>/);
    expect(html).toMatch(/Quản trị<\/button>/);
  });

  it('hiện số khi truy vấn đã tải xong', () => {
    mocks.student.mockReturnValue({ data: { data: { summary: { c08_violations: 3 }, groups: {} } } });
    mocks.resource.mockReturnValue({ data: { data: { counts: { vehicle_permit: 2 } } } });
    mocks.governance.mockReturnValue({ data: { data: { counts: { task: 1 } } } });
    const html = renderAlerts();
    expect(html).toContain('Học viên (3)');
    expect(html).toContain('Phương tiện &amp; Giáo viên (2)');
    expect(html).toContain('Quản trị (1)');
  });

  it('không hiện số khi truy vấn lỗi', () => {
    mocks.student.mockReturnValue({ isError: true, error: new Error('lỗi') });
    mocks.resource.mockReturnValue({ isError: true, error: new Error('lỗi') });
    mocks.governance.mockReturnValue({ isError: true, error: new Error('lỗi') });
    const html = renderAlerts();
    expect(html).toMatch(/Học viên<\/button>/);
    expect(html).toMatch(/Phương tiện &amp; Giáo viên<\/button>/);
    expect(html).toMatch(/Quản trị<\/button>/);
  });

  it('khi chọn C08 chỉ có một nút nhập vi phạm', () => {
    mocks.student.mockReturnValue({ data: { data: { summary: {}, groups: {} } } });
    mocks.resource.mockReturnValue({ data: { data: { counts: {} } } });
    const html = renderAlerts();
    expect(html).toContain('Nhập danh sách vi phạm');
    expect((html.match(/Nhập danh sách vi phạm/g) ?? []).length).toBe(1);
  });

  it('vẫn hiện nút nhập khi trang vi phạm được dùng riêng', () => {
    expect(renderStandaloneViolations()).toContain('Nhập danh sách vi phạm');
  });
});
