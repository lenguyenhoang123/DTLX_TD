import { useQueries } from '@tanstack/react-query';
import type { Student } from '@/api/models';
import { getListStudentEnrollmentsQueryOptions } from '@/api/endpoints/students/students';
import { getGetEnrollmentProgressQueryOptions } from '@/api/endpoints/enrollments/enrollments';
import { getExamHistoryQueryOptions } from '@/api/endpoints/examination/examination';
import { useListStudentAlerts } from '@/api/endpoints/alerts/alerts';
import { getGetInvestorQueryOptions } from '@/api/endpoints/investors/investors';
import { remainingText } from '../enrollments/exam-outlook';
import { ratio } from '../enrollments/use-enrollment-list-details';
import { stepLabel } from './student-shared';

const resultLabels: Record<string, string> = {
  PASS: 'Đạt', FAIL: 'Không đạt', ABSENT: 'Vắng', PENDING: 'Chờ kết quả',
};

export function useStudentListDetails(students: readonly Student[], permissions: ReadonlySet<string>) {
  const ids = students.flatMap((student) => student.id ? [student.id] : []);
  const canReadEnrollments = permissions.has('enrollment:read');
  const canReadExams = permissions.has('exam:read');
  const canReadInvestors = permissions.has('investor:read');
  const enrollments = useQueries({ queries: ids.map((id) =>
    getListStudentEnrollmentsQueryOptions(id, { sort: 'created_at', order: 'desc', per_page: 1 },
      { query: { enabled: canReadEnrollments, retry: false } }),
  ) });
  const records = enrollments.map((query) => canReadEnrollments ? query.data?.data?.[0] : undefined);
  const enrollmentIds = records.flatMap((record) => record?.id ? [record.id] : []);
  const progress = useQueries({ queries: enrollmentIds.map((id) =>
    getGetEnrollmentProgressQueryOptions(id, { query: { retry: false } }),
  ) });
  const exams = useQueries({ queries: enrollmentIds.map((id) =>
    getExamHistoryQueryOptions(id, {
      query: { enabled: canReadExams, retry: false },
    }),
  ) });
  const alerts = useListStudentAlerts(undefined, {
    query: { enabled: ids.length > 0 && permissions.has('alert:read'), retry: false },
  });
  const alertCounts = permissions.has('alert:read') ? alerts.data?.data?.student_counts : undefined;
  const investorIds = [...new Set(records.flatMap((record) => record?.investor_id ? [record.investor_id] : []))];
  const investors = useQueries({ queries: investorIds.map((id) =>
    getGetInvestorQueryOptions(id, {
      query: { enabled: canReadInvestors, retry: false },
    }),
  ) });
  const investorNames = new Map(investorIds.map((id, index) => {
    const row = canReadInvestors ? investors[index]?.data?.data : undefined;
    return [id, row?.full_name ?? row?.code] as const;
  }));
  const progressById = new Map(enrollmentIds.map((id, index) => [id, progress[index]?.data?.data] as const));
  const examsById = new Map(enrollmentIds.map((id, index) => [id, exams[index]?.data?.data] as const));

  return new Map(ids.map((id, index) => {
    const record = records[index];
    const view = progressById.get(record?.id ?? '');
    const theory = view?.domains?.theory;
    const dat = view?.domains?.dat_km;
    const history = canReadExams ? (examsById.get(record?.id ?? '') ?? []) : [];
    const graduation = history.find((row) => row.session_type === 'GRADUATION');
    const alertCount = alertCounts ? (alertCounts[id] ?? 0) : undefined;
    return [id, {
      course: record?.course_code ?? record?.course_name ?? '—',
      investor: record?.investor_id ? (investorNames.get(record.investor_id) ?? '—') : '—',
      step: record?.workflow_step ? stepLabel(record.workflow_step) : '—',
      theory: ratio(theory?.actual_hours, theory?.required_hours, ' giờ'),
      dat: ratio(dat?.actual_km, dat?.required_km, ' km'),
      graduation: resultLabels[graduation?.result_status ?? ''] ?? '—',
      remaining: remainingText(history),
      alerts: alertCount == null ? '—' : alertCount ? `${alertCount} cảnh báo` : 'Không có',
    }] as const;
  }));
}
