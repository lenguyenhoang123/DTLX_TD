import type { Course } from '@/api/models';

const COURSE_TIME_ZONE = 'Asia/Ho_Chi_Minh';
const URL_COURSE_PARAMS = ['course_id', 'courseId', 'course'] as const;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export type AllocationCourseOption = Pick<
  Course,
  'id' | 'status' | 'start_date' | 'created_at'
>;

/** Hôm nay dạng YYYY-MM-DD theo giờ Việt Nam. */
export function todayInVietnam(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: COURSE_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

function dateOnly(value?: string | null): string {
  const date = (value ?? '').trim().slice(0, 10);
  return DATE_ONLY.test(date) && Number.isFinite(Date.parse(`${date}T00:00:00Z`))
    ? date
    : '';
}

function timestamp(value?: string | null): number {
  if (!value) return Number.NEGATIVE_INFINITY;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : Number.NEGATIVE_INFINITY;
}

function newestFirst(a: AllocationCourseOption, b: AllocationCourseOption): number {
  const createdA = timestamp(a.created_at);
  const createdB = timestamp(b.created_at);
  if (createdA !== createdB) return createdB - createdA;
  const startA = dateOnly(a.start_date);
  const startB = dateOnly(b.start_date);
  if (startA !== startB) return startB.localeCompare(startA);
  return 0;
}

/**
 * Chọn khoá mặc định trong danh sách đã tải:
 * 1. Khoá OPEN chưa khai giảng có ngày khai giảng gần nhất.
 * 2. Nếu không có, khoá OPEN mới nhất.
 * 3. Không có khoá OPEN nào thì trả về rỗng để người dùng tự chọn.
 */
export function pickDefaultCourse(
  courses: readonly AllocationCourseOption[],
  today: string = todayInVietnam(),
): string {
  const open = courses
    .map((course, index) => ({ course, index }))
    .filter(
      (entry): entry is { course: AllocationCourseOption & { id: string }; index: number } =>
        !!entry.course.id && entry.course.status === 'OPEN',
    );
  if (open.length === 0) return '';

  const upcoming = open
    .map((entry) => ({ ...entry, start: dateOnly(entry.course.start_date) }))
    .filter((entry) => !!entry.start && entry.start > today)
    .sort(
      (a, b) =>
        a.start.localeCompare(b.start) ||
        newestFirst(a.course, b.course) ||
        a.index - b.index,
    );
  if (upcoming.length > 0) return upcoming[0].course.id;

  const newest = [...open].sort(
    (a, b) => newestFirst(a.course, b.course) || a.index - b.index,
  );
  return newest[0]?.course.id ?? '';
}

/** Đọc mã khoá từ URL; các tham số hỗ trợ theo thứ tự ưu tiên cố định. */
export function readUrlCourseId(
  searchParams: Pick<URLSearchParams, 'get'>,
): string {
  for (const param of URL_COURSE_PARAMS) {
    const value = searchParams.get(param)?.trim();
    if (value) return value;
  }
  return '';
}

/**
 * URL thắng mặc định; sau khi người dùng tự đổi khoá thì lựa chọn đó thắng tất cả.
 * manualCourseId = null nghĩa là người dùng chưa chọn (kể cả chuỗi rỗng là đã chủ động bỏ chọn).
 */
export function resolveAllocationCourseId(input: {
  manualCourseId: string | null;
  urlCourseId?: string | null;
  courses: readonly AllocationCourseOption[];
  today?: string;
}): string {
  if (input.manualCourseId !== null) return input.manualCourseId;
  const fromUrl = input.urlCourseId?.trim();
  if (fromUrl) return fromUrl;
  return pickDefaultCourse(input.courses, input.today);
}
