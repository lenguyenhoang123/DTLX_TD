import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  permissions: new Set<string>(),
  listRecord: vi.fn(),
  important: vi.fn(),
  review: vi.fn(),
}));

vi.mock('@/stores/auth', () => {
  const session = () => ({
    status: 'authenticated',
    user: { id: 'u1', role: 'PRINCIPAL' },
    permissions: mocks.permissions,
  });
  const useAuthStore = (selector: (s: unknown) => unknown) => selector(session());
  useAuthStore.getState = session;
  return { useAuthStore };
});

vi.mock('@/api/endpoints/settings/settings', () => ({
  useListRecordAuditLogs: (
    entityType: string,
    entityId: string,
    params: unknown,
    options: { query?: { enabled?: boolean } },
  ) => {
    mocks.listRecord({ entityType, entityId, params, options });
    return {
      data: { data: [], meta: { total_pages: 1 } },
      isPending: false,
      isError: false,
      isFetching: false,
      error: null,
      refetch: vi.fn(),
    };
  },
  useListImportantAuditLogs: (params: unknown, options: unknown) => {
    mocks.important({ params, options });
    return {
      data: {
        data: {
          items: [
            {
              id: 'a1',
              at: '2026-12-22T07:20:00Z',
              user_name: 'An',
              role: 'PRINCIPAL',
              action: 'UPDATE',
              entity_type: 'students',
              changes: [{ field: 'full_name', old: 'A', new: 'B' }],
            },
          ],
          total_unreviewed: 1,
        },
      },
      isPending: false,
      isError: false,
      error: null,
    };
  },
  useReviewAuditLogs: () => ({ mutateAsync: mocks.review, isPending: false }),
}));

import { RecordHistoryTab } from '@/components/features/admin/operations/audit/RecordHistoryTab';
import { ImportantChangesCard } from '@/components/features/admin/operations/audit/ImportantChangesCard';

const render = (node: React.ReactNode) =>
  renderToStaticMarkup(<MemoryRouter>{node}</MemoryRouter>);

beforeEach(() => {
  mocks.permissions = new Set();
  mocks.listRecord.mockClear();
  mocks.important.mockClear();
});

describe('YC-22 P2b — nối tab Lịch sử và khối quan trọng', () => {
  it('tab Lịch sử chỉ gọi API khi tab được mở', () => {
    render(<RecordHistoryTab entityType="students" entityId="s1" enabled={false} />);
    expect(mocks.listRecord.mock.calls.at(-1)?.[0].options.query.enabled).toBe(false);
    render(<RecordHistoryTab entityType="students" entityId="s1" enabled />);
    expect(mocks.listRecord.mock.calls.at(-1)?.[0].options.query.enabled).toBe(true);
  });

  it('khối Thay đổi quan trọng ẩn khi không có quyền xem nhật ký', () => {
    const html = render(<ImportantChangesCard />);
    expect(html).toBe('');
  });

  it('có quyền thì hiện số chưa xem và dòng mới nhất', () => {
    mocks.permissions = new Set(['audit:read']);
    const html = render(<ImportantChangesCard />);
    expect(html).toContain('Thay đổi quan trọng gần đây');
    expect(html).toContain('1 chưa xem');
    expect(html).toContain('Họ tên: A → B');
  });
});
