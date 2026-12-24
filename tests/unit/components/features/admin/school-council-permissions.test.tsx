import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { resolvePermissions, routeAccessibleForRole } from '@/auth/permissions';
import { RoleChip } from '@/components/layout/RoleChip';
import { groupMenuItems } from '@/components/layout/admin-navigation';
import { DemoAllocation } from '@/components/features/training/TrainingPreview';
import RecordPage from '@/components/features/training/RecordPage';
import { RESOLUTIONS_MODULE } from '@/components/features/training/modules';
import SchoolCouncilPage from '@/components/features/admin/governance/SchoolCouncilPage';
import { emptyTrainingSnapshot } from '@/components/features/training/training-repository';

const auth = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/stores/auth', () => ({
  useAuthStore: (select: (state: typeof auth) => unknown) => select(auth),
}));
vi.mock('@/components/features/admin/governance/SchoolCouncilSummary', () => ({ default: () => null }));
vi.mock('@/components/shared/ServerTable', () => ({
  ServerTable: ({ data, columns }: {
    data: readonly unknown[];
    columns: readonly { id: string; cell: (row: unknown) => ReactNode }[];
  }) => columns.find(({ id }) => id === 'edit')?.cell(data[0]) ?? null,
}));
vi.mock('@/api/endpoints/governance/governance', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/api/endpoints/governance/governance')>(),
  useListResolutions: () => ({
    data: { data: [{ id: '1', number: 'NQ-01', title: 'Nghị quyết mẫu', status: 'ISSUED' }] },
  }),
}));

function renderDemo(child: ReactNode) {
  const client = new QueryClient();
  client.setQueryData(['training', 'snapshot', 'demo'], {
    ...emptyTrainingSnapshot,
    records: {
      ...emptyTrainingSnapshot.records,
      resolutions: [{ id: '1', values: { code: 'NQ-01', title: 'Nghị quyết mẫu' } }],
    },
  });
  return renderToStaticMarkup(<MemoryRouter><QueryClientProvider client={client}>{child}</QueryClientProvider></MemoryRouter>);
}

describe('Quyền chỉ xem theo YC-06', () => {
  it.each([
    ['BOARD_CHAIRMAN', 'Chủ tịch Hội đồng trường', true],
    ['BOARD_MEMBER', 'Thành viên Hội đồng trường', true],
    ['DIRECTOR', 'Giám đốc Trung tâm ĐTLX', false],
  ] as const)('hiện đúng nhãn vai trò cho %s', (role, label, readOnly) => {
    const html = renderToStaticMarkup(<RoleChip role={role} label={label} />);
    expect(html).toContain(label);
    expect(html.includes('· chỉ xem')).toBe(readOnly);
  });

  it.each(['BOARD_CHAIRMAN', 'BOARD_MEMBER'] as const)('giới hạn thao tác ghi cho %s', (role) => {
    const permissions = resolvePermissions(role, ['quota:lock', 'document:write', 'board:approve_large', 'resolution:manage']);
    expect(permissions.has('document:write')).toBe(false);
    expect(permissions.has('board:approve_large')).toBe(false);
    expect(routeAccessibleForRole(role, permissions, 'alerts')).toBe(false);
    expect(renderDemo(<DemoAllocation permissions={permissions} />)).not.toContain('>Chốt phân bổ</button>');

    auth.permissions = new Set(permissions);
    const canRecord = role === 'BOARD_CHAIRMAN';
    const live = renderDemo(<SchoolCouncilPage />);
    expect(live.includes('Ghi nghị quyết')).toBe(canRecord);
    expect(live.includes('>Sửa</button>')).toBe(canRecord);
    expect(live).not.toContain('Ghi kết quả');
    const demo = renderDemo(<RecordPage module={RESOLUTIONS_MODULE} readOnly
      canCreate={canRecord} canEdit={canRecord} />);
    expect(demo.includes('Ghi nghị quyết')).toBe(canRecord);
    expect(demo.includes('aria-label="Chỉnh sửa"')).toBe(canRecord);
    expect(demo).not.toContain('aria-label="Xoá"');
  });

  it('giữ thao tác Chốt phân bổ cho vai trò có quyền', () => {
    expect(renderDemo(<DemoAllocation permissions={resolvePermissions('DIRECTOR', [])} />))
      .toContain('>Chốt phân bổ</button>');
  });
});

it('giữ đúng thứ tự menu trường, chỉ gom các mục liền nhau cùng nhóm', () => {
  const entries = [
    { group: 'Tài chính', label: 'Duyệt chi' },
    { group: 'Đào tạo', label: 'Khoá học' },
    { group: 'Tài chính', label: 'Ngân sách' },
    { group: 'Đào tạo', label: 'Lưu lượng' },
  ];
  expect(groupMenuItems(entries, ({ label }) => label)).toEqual([
    { title: 'Tài chính', items: ['Duyệt chi'] },
    { title: 'Đào tạo', items: ['Khoá học'] },
    { title: 'Tài chính', items: ['Ngân sách'] },
    { title: 'Đào tạo', items: ['Lưu lượng'] },
  ]);
  expect(groupMenuItems([entries[0], entries[2]], ({ label }) => label)).toEqual([
    { title: 'Tài chính', items: ['Duyệt chi', 'Ngân sách'] },
  ]);
});
