import { useQueries } from '@tanstack/react-query';
import type { Course, Enrollment, Instructor, Investor, Student } from '@/api/models';
import { useListStudentAlerts } from '@/api/endpoints/alerts/alerts';
import { getGetCourseQueryOptions } from '@/api/endpoints/courses/courses';
import { getGetEnrollmentProgressQueryOptions } from '@/api/endpoints/enrollments/enrollments';
import { getExamHistoryQueryOptions } from '@/api/endpoints/examination/examination';
import { getGetInstructorQueryOptions } from '@/api/endpoints/instructors/instructors';
import { getGetInvestorQueryOptions } from '@/api/endpoints/investors/investors';
import { getGetStudentQueryOptions } from '@/api/endpoints/students/students';
import { toApiError } from '@/lib/api-error';
import { remainingText } from './exam-outlook';

export interface EnrollmentListDetail {
  /** Lấy từ danh sách thì chỉ có mã và họ tên. */
  student?: Student;
  course?: Course;
  investor?: Investor;
  /** Đầu mối nộp hồ sơ; chưa ghi thì là đầu mối theo lịch DAT, rồi tới giáo viên phụ trách. */
  contact?: Pick<Instructor, 'full_name' | 'phone' | 'has_zalo'>;
  theory: string;
  dat: string;
  graduation?: 'PASS' | 'FAIL' | 'ABSENT';
  remaining: string;
  /** undefined = không có quyền hoặc chưa tải được. */
  alerts?: number;
}

const unique = (ids: Array<string | null | undefined>) => [...new Set(ids.filter((id): id is string => !!id))];
/** Máy chủ giới hạn số lời gọi; bị chặn (429) thì chờ rồi thử lại thay vì để trống cột. */
export const retryRateLimited = (failures: number, error: unknown) => failures < 6 && toApiError(error).status === 429;
const retryDelay = (attempt: number) => Math.min(2_000 * 2 ** attempt, 20_000) + Math.random() * 1_000;
const options = (enabled: boolean) => ({ query: { enabled, retry: retryRateLimited, retryDelay, staleTime: 60_000 } });

/** Tên đầu mối nạp từ lịch DAT (progress.dat_schedule.source_name). */
export function datSourceName(row: Enrollment): string | undefined {
  const schedule = (row.progress as Record<string, unknown> | undefined)?.dat_schedule as { source_name?: unknown } | undefined;
  return typeof schedule?.source_name === 'string' && schedule.source_name ? schedule.source_name : undefined;
}

export function ratio(actual?: number, required?: number, unit = ''): string {
  if (actual == null && required == null) return '—';
  return `${(actual ?? 0).toLocaleString('vi-VN')} / ${required == null ? '—' : required.toLocaleString('vi-VN')}${unit}`;
}

/** Dữ liệu cho các cột tổng hợp của bảng Học viên, chỉ tải cho trang đang xem và theo quyền. */
export function useEnrollmentListDetails(rows: readonly Enrollment[], perms: ReadonlySet<string>) {
  const studentIds = unique(rows.map((row) => (row.student_name ? undefined : row.student_id)));
  const courseIds = unique(rows.map((row) => row.course_id));
  const investorIds = unique(rows.map((row) => row.investor_id));
  const contactId = (row: Enrollment) => row.contact_instructor_id ?? (datSourceName(row) ? undefined : row.instructor_id);
  const contactIds = unique(rows.map(contactId));
  const ids = unique(rows.map((row) => row.id));
  const canExam = perms.has('exam:read');

  const students = useQueries({ queries: studentIds.map((id) => getGetStudentQueryOptions(id, options(perms.has('student:read')))) });
  const courses = useQueries({ queries: courseIds.map((id) => getGetCourseQueryOptions(id, options(perms.has('course:read')))) });
  const investors = useQueries({ queries: investorIds.map((id) => getGetInvestorQueryOptions(id, options(perms.has('investor:read')))) });
  const contacts = useQueries({ queries: contactIds.map((id) => getGetInstructorQueryOptions(id, options(perms.has('instructor:read')))) });
  const progress = useQueries({ queries: ids.map((id) => getGetEnrollmentProgressQueryOptions(id, options(true))) });
  const exams = useQueries({ queries: ids.map((id) => getExamHistoryQueryOptions(id, options(canExam))) });
  const alerts = useListStudentAlerts(undefined, options(ids.length > 0 && perms.has('alert:read')));
  const counts = alerts.data?.data?.student_counts;

  const pick = <T,>(keys: string[], results: Array<{ data?: { data?: T } }>, id?: string | null) =>
    id ? results[keys.indexOf(id)]?.data?.data : undefined;

  return new Map(
    rows.flatMap((row): Array<[string, EnrollmentListDetail]> => {
      if (!row.id) return [];
      const domains = pick(ids, progress, row.id)?.domains;
      const history = pick(ids, exams, row.id) ?? [];
      return [[row.id, {
        student: row.student_name
          ? { code: row.student_code, full_name: row.student_name }
          : pick(studentIds, students, row.student_id),
        course: pick(courseIds, courses, row.course_id),
        investor: pick(investorIds, investors, row.investor_id),
        contact: pick(contactIds, contacts, contactId(row))
          ?? (row.contact_instructor_id ? undefined : datSourceName(row) ? { full_name: datSourceName(row) } : undefined),
        theory: ratio(domains?.theory?.actual_hours, domains?.theory?.required_hours, ' giờ'),
        dat: ratio(domains?.dat_km?.actual_km, domains?.dat_km?.required_km),
        graduation: history.find((item) => item.session_type === 'GRADUATION' && item.result_status)?.result_status,
        remaining: remainingText(history),
        alerts: counts && row.student_id ? (counts[row.student_id] ?? 0) : undefined,
      }]];
    }),
  );
}
