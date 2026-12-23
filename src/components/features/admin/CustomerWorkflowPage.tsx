import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { listCourses, getCourseStats } from '@/api/endpoints/courses/courses';
import { fetchLookupPages } from '@/hooks/use-paged-lookups';
import { Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { WORKFLOW_STEP_LABELS } from '@/lib/workflow-steps';
import { workflowOverview, WORKFLOW_RESPONSIBILITIES } from '@/lib/customer-workflow-overview';
import { ImportantChangesCard } from '@/components/features/admin/operations/audit/ImportantChangesCard';
import './customer-workflow.css';

const formatDate = (value?: string | null) => {
  const date = value?.slice(0, 10);
  return date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.split('-').reverse().join('/') : '—';
};

export function CustomerWorkflowPage({ path, canOpenStudents }: {
  path: (page: string) => string;
  canOpenStudents: boolean;
}) {
  const overview = useQuery({
    queryKey: ['/api/v1/courses', 'customer-workflow-overview'],
    queryFn: async ({ signal }) => {
      const { data: courses } = await fetchLookupPages(
        (page, per_page) => listCourses({ page, per_page }, undefined, signal),
        signal,
      );
      // Bounded concurrency; do not silently publish partial totals.
      const stats = [];
      for (let i = 0; i < courses.length; i += 4) {
        signal.throwIfAborted();
        const batch = await Promise.all(courses.slice(i, i + 4).map(async (course) => {
          if (!course.id) throw new Error('Khoá học thiếu mã định danh.');
          const result = await getCourseStats(course.id, undefined, signal);
          if (!result.data) throw new Error('Không nhận được thống kê khoá học.');
          return result.data;
        }));
        stats.push(...batch);
      }
      return workflowOverview(courses, stats);
    },
    retry: false,
    staleTime: 0,
    refetchOnMount: 'always',
  });
  const openStudents = (step: number, courseId?: string) => {
    const params = new URLSearchParams({ tab: 'enrollments', workflow_step: String(step) });
    if (courseId) params.set('course_id', courseId);
    return path('students') + '?' + params.toString();
  };
  return <div className="space-y-4">
    <ImportantChangesCard path={path} />
    <CourseWorkflowView
      overview={overview.data}
      loading={overview.isPending}
      error={overview.isError ? getErrorMessage(overview.error) : undefined}
      onRetry={() => void overview.refetch()}
      studentPath={canOpenStudents ? openStudents : undefined}
    />
  </div>;
}

export function CourseWorkflowView({
  overview,
  loading,
  error,
  onRetry,
  studentPath,
  onOpenStudents,
}: {
  overview?: ReturnType<typeof workflowOverview>;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  studentPath?: (step: number, courseId?: string) => string;
  onOpenStudents?: (step: number, courseId?: string) => void;
}) {
  const countControl = (content: React.ReactNode, label: string, step: number, className?: string, courseId?: string) => {
    if (studentPath) return <Link className={className} to={studentPath(step, courseId)} aria-label={label}>{content}</Link>;
    if (onOpenStudents) return <button className={className} type="button" onClick={() => onOpenStudents(step, courseId)} aria-label={label}>{content}</button>;
    return <span className={className}>{content}</span>;
  };
  return <section className="customer-workflow">
    <header className="ops-page-heading">
      <div><h1>Quy trình khoá học</h1><p>Mỗi học viên đi qua 9 bước, từ tiếp nhận hồ sơ đến khi được cấp giấy phép lái xe. {(studentPath || onOpenStudents) && 'Bấm vào số để xem danh sách.'}</p></div>
    </header>
    {loading ? <Loading label="Đang tải thống kê các khoá học..." /> :
      error || !overview ? <div role="alert" className="cw-card">
        <p>{error || 'Chưa có thống kê khoá học.'}</p>
        {onRetry && <button type="button" onClick={onRetry}>Thử lại</button>}
      </div> : <>
        <div className="cw-steps" aria-label="Tổng hợp 9 bước">
          {WORKFLOW_STEP_LABELS.map((label, i) => {
            const content = <><span className="cw-number">{i + 1}</span><strong>{label}</strong><b className="cw-count">{overview.totals[i]}</b><small>{WORKFLOW_RESPONSIBILITIES[i][0]}</small></>;
            return <span key={label}>{countControl(content, 'Xem học viên bước ' + (i + 1) + ': ' + label, i + 1, 'cw-step w-full text-left')}</span>;
          })}
        </div>
        <section className="cw-card"><h2>Theo khoá</h2><div className="cw-table-wrap"><table>
          <thead><tr><th>Khoá</th><th>Hạng</th><th>Khai giảng</th><th>Báo cáo 1</th>{WORKFLOW_STEP_LABELS.map((label, i) => <th className="cw-num" key={label} title={label}>{i + 1}</th>)}</tr></thead>
          <tbody>{overview.rows.map(({ course, values }) => <tr key={course.id}>
            <td><strong>{course.name ?? course.code}</strong></td><td>{course.license_class ?? '—'}</td><td>{formatDate(course.start_date)}</td>
            <td><span className={'cw-pill ' + (course.report1_status === 'FILED' ? 'cw-ok' : 'cw-warn')}>{course.report1_status === 'FILED' ? 'Đã gửi ' + formatDate(course.report1_submitted_at) : 'Chưa gửi'}</span></td>
            {values.map((count, i) => <td className="cw-num" key={i}>{count
              ? countControl(count, 'Xem học viên bước ' + (i + 1) + ' của khoá ' + (course.name ?? course.code), i + 1, studentPath || onOpenStudents ? 'text-primary underline' : undefined, course.id)
              : <span className="cw-muted">·</span>}</td>)}
          </tr>)}{!overview.rows.length && <tr><td colSpan={13} className="cw-muted">Không có khoá học đang hoạt động.</td></tr>}</tbody>
        </table></div></section>
      </>}
    <section className="cw-card"><h2>Việc của từng bước</h2><div className="cw-table-wrap"><table><thead><tr><th>Bước</th><th>Người phụ trách</th><th>Việc chính</th></tr></thead><tbody>
      {WORKFLOW_STEP_LABELS.map((label, i) => <tr key={label}><td><b>{i + 1}. {label}</b></td><td>{WORKFLOW_RESPONSIBILITIES[i][0]}</td><td>{WORKFLOW_RESPONSIBILITIES[i][1]}</td></tr>)}
    </tbody></table></div></section>
  </section>;
}
