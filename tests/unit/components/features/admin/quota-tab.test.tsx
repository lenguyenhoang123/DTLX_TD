import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { QuotaAllocation, QuotaPreview } from '@/api/models';
import { QuotaTab } from '@/components/features/admin/courses/quota/QuotaTab';

const mock = vi.hoisted(() => ({
  permissions: new Set(['quota:lock']),
  user: { role: 'DIRECTOR' },
  preview: undefined as QuotaPreview | undefined,
  locked: [] as QuotaAllocation[],
}));

vi.mock('@/stores/auth', () => ({
  useAuthStore: (select: (state: { permissions: Set<string> }) => unknown) => select(mock),
}));

vi.mock('@/api/endpoints/quota/quota', () => ({
  getListQuotaAllocationsQueryKey: () => [],
  getPreviewQuotaAllocationQueryKey: () => [],
  usePreviewQuotaAllocation: () => ({ data: { data: mock.preview } }),
  useListQuotaAllocations: () => ({ data: { data: mock.locked }, isSuccess: true }),
  useConfirmQuotaAllocation: () => ({ isPending: false }),
}));

vi.mock('@/api/endpoints/courses/courses', () => ({
  getGetCourseQueryKey: () => [],
  getListCoursesQueryKey: () => [],
  useUpdateCourse: () => ({ isPending: false }),
}));

const points_by_class = [
  { license_class: 'B', instructors: 2, coefficient: 5, points: 10, uses_default_coefficient: true },
  { license_class: 'C', instructors: 1, coefficient: 8, points: 8, uses_default_coefficient: true },
];

describe('QuotaTab', () => {
  beforeEach(() => {
    mock.preview = {
      target_students: 25,
      total_points: 33,
      uses_default_coefficients: true,
      allocations: [
        { investor_id: 'A', points: 18, allocated_slots: 13, points_by_class },
        { investor_id: 'B', points: 10, allocated_slots: 7 },
        { investor_id: 'C', points: 5, allocated_slots: 3 },
      ],
    };
    mock.locked = [];
  });

  it('shows the weighted points, class breakdown and two unallocated slots', () => {
    const html = renderToStaticMarkup(<QuotaTab course={{ id: 'course', target_students: 25 }} />);
    expect(html).toContain('Tổng điểm lưu lượng <b>33</b>');
    expect(html).toContain('Đang dùng hệ số mặc định, đổi tại Cài đặt → Hệ số lưu lượng');
    expect(html).toContain('B: 2 giáo viên × 5 · C: 1 giáo viên × 8');
    expect(html).toContain('Số suất chưa chia <b>2</b>');
    expect(html).not.toContain('Chưa cấu hình hệ số');
  });

  it('hides the notices when using configured coefficients and all slots are allocated', () => {
    mock.preview = {
      target_students: 25,
      uses_default_coefficients: false,
      allocations: [{ investor_id: 'A', points: 2.5, allocated_slots: 25 }],
    };
    const html = renderToStaticMarkup(<QuotaTab course={{ id: 'course', target_students: 25 }} />);
    expect(html).toContain('>2,5</td>');
    expect(html).not.toContain('Đang dùng hệ số mặc định');
    expect(html).not.toContain('Số suất chưa chia');
  });

  it('shows the saved breakdown after confirmation', () => {
    mock.locked = [{ id: 'locked', investor_code: 'A', points: 18, allocated_slots: 13, points_by_class }];
    const html = renderToStaticMarkup(<QuotaTab course={{ id: 'course', quota_locked: true, target_students: 15 }} />);
    expect(html).toContain('Đã chốt lưu lượng');
    expect(html).toContain('B: 2 giáo viên × 5 · C: 1 giáo viên × 8');
    expect(html).toContain('Số suất chưa chia <b>2</b>');
  });

  it('hides unallocated slots only from accounts that see part of the allocation', () => {
    mock.locked = [{ id: 'locked', investor_code: 'A', points: 18, allocated_slots: 13 }];
    const render = () =>
      renderToStaticMarkup(<QuotaTab course={{ id: 'course', quota_locked: true, target_students: 15 }} />);
    mock.permissions = new Set(['quota:read']);
    expect(render()).toContain('Số suất chưa chia <b>2</b>');
    mock.user = { role: 'INVESTOR' };
    expect(render()).not.toContain('Số suất chưa chia');
  });

  it('báo vượt, đã đủ và còn lại theo hiệu số đã nộp với được nộp', () => {
    mock.permissions = new Set(['quota:lock']);
    mock.user = { role: 'DIRECTOR' };
    mock.locked = [
      { id: 'a', investor_code: 'A', allocated_slots: 22, submitted_slots: 25 },
      { id: 'b', investor_code: 'B', allocated_slots: 10, submitted_slots: 10 },
      { id: 'c', investor_code: 'C', allocated_slots: 8, submitted_slots: 3 },
    ];
    const html = renderToStaticMarkup(
      <QuotaTab course={{ id: 'course', quota_locked: true, target_students: 40 }} />,
    );
    expect(html).toContain('Vượt 3');
    expect(html).toContain('Đã đủ');
    expect(html).toContain('Còn 5');
    expect(html).not.toContain('Còn nhận');
  });
});
