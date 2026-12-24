import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Course, QuotaAllocation, QuotaPreview } from '@/api/models';
import { QuotaTab } from '@/components/features/admin/courses/quota/QuotaTab';
import AllocationPage from '@/components/features/admin/AllocationPage';
import {
  pickDefaultCourse,
  readUrlCourseId,
  resolveAllocationCourseId,
  todayInVietnam,
  type AllocationCourseOption,
} from '@/components/features/admin/courses/quota/allocation-course-selection';
import {
  extractQuotaListExtras,
  isQuotaListPaginated,
  summarizeQuotaAllocations,
} from '@/components/features/admin/courses/quota/quota-allocation-summary';

const mock = vi.hoisted(() => ({
  permissions: new Set(['quota:lock']),
  user: { role: 'DIRECTOR' },
  preview: undefined as QuotaPreview | undefined,
  locked: [] as QuotaAllocation[],
  lockedExtra: {} as { meta?: unknown; totals?: Record<string, number> },
  courses: [] as Course[],
  courseDetails: {} as Record<string, Course>,
  selectedCourseIds: [] as string[],
}));

vi.mock('@/stores/auth', () => ({
  useAuthStore: (select: (state: { permissions: Set<string> }) => unknown) => select(mock),
}));

vi.mock('@/api/endpoints/quota/quota', () => ({
  getListQuotaAllocationsQueryKey: () => [],
  getPreviewQuotaAllocationQueryKey: () => [],
  usePreviewQuotaAllocation: () => ({
    data: mock.preview ? { data: mock.preview } : undefined,
    isPending: false,
    isError: false,
  }),
  useListQuotaAllocations: () => ({
    data: { data: mock.locked, ...mock.lockedExtra },
    isSuccess: true,
    isPending: false,
  }),
  useConfirmQuotaAllocation: () => ({ isPending: false }),
}));

vi.mock('@/api/endpoints/courses/courses', () => ({
  getGetCourseQueryKey: () => [],
  getListCoursesQueryKey: () => [],
  useUpdateCourse: () => ({ isPending: false }),
  useListCourses: () => ({
    data: { data: mock.courses },
    isPending: false,
    isError: false,
    error: null,
  }),
  useGetCourse: (id: string) => {
    if (id) mock.selectedCourseIds.push(id);
    const found = mock.courseDetails[id];
    return {
      data: found ? { data: found } : undefined,
      isPending: false,
      isError: false,
      error: null,
    };
  },
}));

vi.mock('@/api/endpoints/instructors/instructors', () => ({
  useListInstructors: () => ({
    data: { data: [] },
    isPending: false,
    isError: false,
    error: null,
  }),
}));

const points_by_class = [
  { license_class: 'B', instructors: 2, coefficient: 5, points: 10, uses_default_coefficient: true },
  { license_class: 'C', instructors: 1, coefficient: 8, points: 8, uses_default_coefficient: true },
];

function stripHtml(html: string): string {
  return html
    .replace(/<!--.*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:)\]])/g, '$1')
    .replace(/(\(\s+|\[\s+)/g, (match) => match[0])
    .trim();
}

function footerOf(html: string): string {
  return html.match(/<tfoot>[\s\S]*?<\/tfoot>/)?.[0] ?? '';
}

function sectionOf(html: string, tag: 'tbody'): string {
  return html.match(new RegExp(`<${tag}>[\\s\\S]*?<\\/${tag}>`))?.[0] ?? '';
}

function shiftDate(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function allocationCourse(
  id: string,
  overrides: Partial<AllocationCourseOption> = {},
): AllocationCourseOption {
  return {
    id,
    status: 'OPEN',
    start_date: null,
    created_at: undefined,
    ...overrides,
  };
}

function courseRecord(id: string, overrides: Partial<Course> = {}): Course {
  return {
    id,
    code: id.toUpperCase(),
    name: `Khoá ${id}`,
    status: 'OPEN',
    target_students: 25,
    quota_locked: false,
    ...overrides,
  };
}

function renderAllocationPage(entry: string): string {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[entry]}>
      <AllocationPage />
    </MemoryRouter>,
  );
}

describe('QuotaTab', () => {
  beforeEach(() => {
    mock.permissions = new Set(['quota:lock']);
    mock.user = { role: 'DIRECTOR' };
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
    mock.lockedExtra = {};
    mock.courses = [];
    mock.courseDetails = {};
    mock.selectedCourseIds = [];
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

  it('hiển thị công thức bằng số liệu thật và ghi chú làm tròn/xe hết hạn dưới bảng', () => {
    mock.preview = {
      target_students: 25,
      total_points: 33,
      allocations: [
        { investor_id: 'A', code: 'NDT-A', points: 18, prev_remainder: 0.15, allocated_slots: 13 },
        { investor_id: 'B', code: 'NDT-B', points: 10, prev_remainder: 0, allocated_slots: 7 },
      ],
    };
    const html = renderToStaticMarkup(<QuotaTab course={{ id: 'course', target_students: 25 }} />);
    const text = stripHtml(html);
    expect(text).toContain(
      'Công thức phân bổ: (Điểm nhà đầu tư × 25 / 33) + Phần lẻ khoá trước',
    );
    expect(text).toContain('Suất lấy phần nguyên, phần lẻ chuyển sang kỳ sau');
    expect(text).toContain(
      'Áp dụng: NDT-A: (18 × 25 / 33) + 0,15; NDT-B: (10 × 25 / 33) + 0',
    );
    expect(text).toContain('Quy tắc làm tròn:');
    expect(text).toContain('bỏ phần dư dưới 0,01, không làm tròn lên');
    expect(text).toContain('Xe hết hạn giấy phép:');
    expect(text).toContain(
      'giấy phép hết hạn trước ngày hôm nay không được tính điểm',
    );
    expect(text).toContain('Xe còn hạn đến hết ngày hôm nay vẫn được tính');
    expect(html.indexOf('Xe hết hạn giấy phép')).toBeGreaterThan(html.indexOf('</table>'));
  });

  it('báo Chưa đủ dữ liệu để tính và không có NaN/Infinity khi tổng điểm bằng 0 hoặc thiếu', () => {
    for (const total_points of [0, undefined]) {
      mock.preview = {
        target_students: 25,
        total_points,
        allocations: [
          { investor_id: 'A', points: total_points ?? 0, allocated_slots: 0, prev_remainder: 0 },
        ],
      };
      const html = renderToStaticMarkup(<QuotaTab course={{ id: 'course', target_students: 25 }} />);
      expect(html).toContain('Chưa đủ dữ liệu để tính');
      expect(html).toContain('Suất lấy phần nguyên, phần lẻ chuyển sang kỳ sau');
      expect(html).not.toContain('NaN');
      expect(html).not.toContain('Infinity');
    }
  });

  it('hiển thị dòng tổng cộng đúng khi có đủ danh sách nhà đầu tư', () => {
    mock.preview = {
      target_students: 25,
      total_points: 33,
      allocations: [
        { investor_id: 'A', points: 18, allocated_slots: 13, submitted_slots: 10 },
        { investor_id: 'B', points: 15, allocated_slots: 7, submitted_slots: 12 },
      ],
    };
    const html = renderToStaticMarkup(<QuotaTab course={{ id: 'course', target_students: 25 }} />);
    const footer = footerOf(html);
    expect(footer).toContain('Tổng cộng');
    expect(footer).toContain('>33</td>');
    expect(footer).toContain('>20</td>');
    expect(footer).toContain('>22</td>');
    expect(footer).toContain('Vượt 2');
    expect(footer).toContain('ops-status bad');
  });

  it('dùng tổng máy chủ khi danh sách phân trang và bỏ trống số liệu bị thiếu', () => {
    mock.locked = [
      { id: 'a', investor_code: 'A', points: 18, allocated_slots: 13, submitted_slots: 10 },
      { id: 'b', investor_code: 'B', points: 10, allocated_slots: 7, submitted_slots: 8 },
    ];
    mock.lockedExtra = {
      meta: { page: 1, per_page: 2, total: 5, total_pages: 3 },
      totals: { total_points: 90, allocated_slots: 40, submitted_slots: 45 },
    };
    const render = () =>
      renderToStaticMarkup(
        <QuotaTab course={{ id: 'course', quota_locked: true, target_students: 25 }} />,
      );

    const html = render();
    const footer = footerOf(html);
    expect(footer).toContain('>90</td>');
    expect(footer).toContain('>40</td>');
    expect(footer).toContain('>45</td>');
    expect(footer).toContain('Vượt 5');
    expect(footer).not.toContain('>28</td>');
    expect(footer).not.toContain('>20</td>');
    expect(footer).not.toContain('>18</td>');

    mock.lockedExtra = { meta: { page: 2, per_page: 2, total: 5, total_pages: 3 } };
    const missingFooter = footerOf(render());
    expect(missingFooter).not.toContain('>28</td>');
    expect(missingFooter).not.toContain('>20</td>');
    expect(missingFooter).not.toContain('>18</td>');
    expect(missingFooter).toContain('—');

    const extras = extractQuotaListExtras({ data: mock.locked, ...mock.lockedExtra });
    expect(isQuotaListPaginated(mock.locked.length, extras.meta)).toBe(true);
    expect(
      summarizeQuotaAllocations({
        rows: mock.locked,
        fullList: false,
        serverTotals: extras.totals,
      }).allocatedSlots,
    ).toBeNull();
  });

  it('không cộng số liệu khi tài khoản chỉ thấy một phần danh sách nhà đầu tư', () => {
    mock.user = { role: 'INVESTOR' };
    mock.locked = [
      { id: 'a', investor_code: 'A', points: 18, allocated_slots: 13, submitted_slots: 10 },
      { id: 'b', investor_code: 'B', points: 10, allocated_slots: 7, submitted_slots: 8 },
    ];
    const footer = footerOf(
      renderToStaticMarkup(
        <QuotaTab course={{ id: 'course', quota_locked: true, target_students: 25 }} />,
      ),
    );
    expect(footer).not.toContain('>28</td>');
    expect(footer).not.toContain('>20</td>');
    expect(footer).not.toContain('>18</td>');
    expect(footer).toContain('—');
  });

  it('giữ cảnh báo đỏ khi đã nộp vượt được nộp, kể cả dòng tổng', () => {
    mock.locked = [
      { id: 'a', investor_code: 'A', points: 10, allocated_slots: 5, submitted_slots: 8 },
      { id: 'b', investor_code: 'B', points: 5, allocated_slots: 5, submitted_slots: 5 },
    ];
    const html = renderToStaticMarkup(
      <QuotaTab course={{ id: 'course', quota_locked: true, target_students: 10 }} />,
    );
    expect(sectionOf(html, 'tbody')).toContain('ops-status bad');
    expect(sectionOf(html, 'tbody')).toContain('Vượt 3');
    expect(footerOf(html)).toContain('ops-status bad');
    expect(footerOf(html)).toContain('Vượt 3');
  });
});

describe('AllocationPage — tự chọn khoá mặc định', () => {
  beforeEach(() => {
    mock.permissions = new Set(['quota:lock']);
    mock.user = { role: 'DIRECTOR' };
    mock.preview = undefined;
    mock.locked = [];
    mock.lockedExtra = {};
    mock.courses = [];
    mock.courseDetails = {};
    mock.selectedCourseIds = [];
  });

  it('chọn khoá OPEN chưa khai giảng có ngày khai giảng gần nhất', () => {
    const today = '2026-12-24';
    const courses = [
      allocationCourse('far', { start_date: '2027-03-01' }),
      allocationCourse('near', { start_date: '2027-01-05' }),
      allocationCourse('today', { start_date: today }),
      allocationCourse('closed', { status: 'CLOSED', start_date: '2026-12-30' }),
    ];
    expect(pickDefaultCourse(courses, today)).toBe('near');
  });

  it('chọn khoá OPEN mới nhất khi không còn khoá OPEN chưa khai giảng', () => {
    const today = '2026-12-24';
    const courses = [
      allocationCourse('newest', {
        start_date: '2026-01-01',
        created_at: '2026-11-01T00:00:00Z',
      }),
      allocationCourse('older', {
        start_date: '2026-10-01',
        created_at: '2026-01-01T00:00:00Z',
      }),
      allocationCourse('closed', {
        status: 'CLOSED',
        start_date: '2027-01-01',
        created_at: '2026-12-20T00:00:00Z',
      }),
    ];
    expect(pickDefaultCourse(courses, today)).toBe('newest');
  });

  it('để trống để người dùng tự chọn khi không có khoá OPEN', () => {
    const courses = [
      allocationCourse('closed', { status: 'CLOSED', start_date: '2027-01-05' }),
      allocationCourse('other', { status: undefined, start_date: '2027-01-06' }),
    ];
    expect(pickDefaultCourse(courses, '2026-12-24')).toBe('');
    expect(pickDefaultCourse([], '2026-12-24')).toBe('');
  });

  it('ưu tiên tham số khoá trên URL và không ghi đè sau khi người dùng đổi khoá', () => {
    const courses = [
      allocationCourse('auto', { start_date: '2099-01-01' }),
      allocationCourse('other', { start_date: '2099-02-01' }),
    ];
    expect(readUrlCourseId(new URLSearchParams('course=url-course'))).toBe('url-course');
    expect(readUrlCourseId(new URLSearchParams('course_id=url-1&course=url-2'))).toBe('url-1');
    expect(readUrlCourseId(new URLSearchParams(''))).toBe('');

    expect(
      resolveAllocationCourseId({
        manualCourseId: null,
        urlCourseId: '',
        courses,
        today: '2026-12-24',
      }),
    ).toBe('auto');
    expect(
      resolveAllocationCourseId({
        manualCourseId: null,
        urlCourseId: 'url-course',
        courses,
        today: '2026-12-24',
      }),
    ).toBe('url-course');
    expect(
      resolveAllocationCourseId({
        manualCourseId: 'other',
        urlCourseId: 'url-course',
        courses,
        today: '2026-12-24',
      }),
    ).toBe('other');
    expect(
      resolveAllocationCourseId({
        manualCourseId: '',
        urlCourseId: 'url-course',
        courses,
        today: '2026-12-24',
      }),
    ).toBe('');
  });

  it('AllocationPage tự chọn khoá OPEN chưa khai giảng gần nhất khi mở trang', () => {
    const today = todayInVietnam();
    const near = courseRecord('near', { start_date: shiftDate(today, 5) });
    const far = courseRecord('far', { start_date: shiftDate(today, 20) });
    mock.courses = [far, near];
    mock.courseDetails = { far, near };

    const html = renderAllocationPage('/allocation');
    expect(mock.selectedCourseIds).toEqual(['near']);
    expect(html).toMatch(/value="near"[^>]*selected/);
  });

  it('AllocationPage ưu tiên khoá trên URL hơn khoá tự chọn', () => {
    const today = todayInVietnam();
    const auto = courseRecord('auto', { start_date: shiftDate(today, 1) });
    const fromUrl = courseRecord('from-url', { status: 'CLOSED', quota_locked: true });
    mock.courses = [auto, fromUrl];
    mock.courseDetails = { auto, 'from-url': fromUrl };

    const html = renderAllocationPage('/allocation?course=from-url');
    expect(mock.selectedCourseIds).toEqual(['from-url']);
    expect(html).toMatch(/value="from-url"[^>]*selected/);
  });
});
