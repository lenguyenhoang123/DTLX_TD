import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Field, Select } from '@/components/shared/Field';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { useGetCourseStats, useListCourses } from '@/api/endpoints/courses/courses';
import { MetricCard } from './MetricCard';
import { WORKFLOW_STEP_LABELS as STEP_LABELS } from '@/lib/workflow-steps';

/**
 * Quy trình khóa học — phân bố học viên theo workflow_step thật
 * (course stats). Chuyển bước qua nghiệp vụ (Báo cáo 1 / transition)
 * — giao diện không ghi trực tiếp.
 */
export function WorkflowPage({ path }: { path: (page: string) => string }) {
  const [courseId, setCourseId] = useState('');
  const courses = useListCourses({ per_page: 100 });
  const stats = useGetCourseStats(courseId, { query: { enabled: !!courseId } });
  const data = stats.data?.data;
  const max = Math.max(1, ...Object.values(data?.by_workflow_step ?? {}));

  return (
    <section className="space-y-5">
      <header className="ops-page-heading">
        <div>
          <span className="ops-eyebrow">PIPELINE 09 BƯỚC</span>
          <h1>Quy trình khóa học</h1>
          <p>
            Phân bố hồ sơ theo 9 bước nghiệp vụ của từng khoá — dữ liệu thời gian thực từ
            enrollment.
          </p>
        </div>
      </header>
      <div className="ops-dashboard-section">
        <Field label="Chọn khoá học cần phân tích" className="max-w-md">
          <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            <option value="">Chọn khoá…</option>
            {(courses.data?.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.name}
              </option>
            ))}
          </Select>
        </Field>
        {courses.isError && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {getErrorMessage(courses.error)}
          </p>
        )}
      </div>
      {!courseId ? (
        <div className="ops-panel">
          <EmptyState title="Chọn một khoá học để hiển thị phân bố 9 bước nghiệp vụ" />
        </div>
      ) : stats.isPending ? (
        <Loading label="Đang tải thống kê..." />
      ) : stats.isError || !data ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-destructive">
          {getErrorMessage(stats.error)}
        </p>
      ) : (
        <div className="space-y-5">
          <div className="ops-metric-grid">
            <MetricCard
              className="ops-metric-featured"
              label="Chỉ tiêu khoá học"
              value={data.target_students ?? '—'}
              hint="Số lượng học viên theo kế hoạch"
            />
            <MetricCard
              label="Đã ghi danh"
              value={data.enrolled_total ?? 0}
              hint="Tổng hồ sơ đang thuộc khoá"
            />
            <MetricCard
              label="Trạng thái lưu lượng"
              value={
                data.quota_locked
                  ? `${data.submitted_slots ?? 0} / ${data.allocated_slots ?? 0}`
                  : 'Chưa chốt'
              }
              hint={data.quota_locked ? 'Suất đã nộp trên tổng phân bổ' : 'Chờ chốt phân bổ lưu lượng'}
              warn={!data.quota_locked}
            />
          </div>
          <div className="ops-panel">
            <header className="ops-panel-head">
              <div>
                <h2>Ma trận tiến độ 9 bước</h2>
                <p>Nhấn vào từng dòng để mở danh sách hồ sơ tương ứng</p>
              </div>
              <Link to={path('students')} className="ops-panel-link">
                Hồ sơ học viên <ArrowRight size={14} />
              </Link>
            </header>
            <div className="ops-panel-body">
              {STEP_LABELS.map((label, i) => {
                const step = i + 1;
                const count = data.by_workflow_step?.[String(step)] ?? 0;
                return (
                  // ORM-073 — cả dòng bấm được: mở danh sách ghi danh
                  // lọc theo khóa + bước (trước chỉ bấm được vào con số).
                  <Link
                    key={step}
                    to={`${path('students')}?tab=enrollments&course_id=${courseId}&workflow_step=${step}`}
                    className="ops-stage-row"
                    aria-label={`Xem ${count} học viên ở bước ${step} — ${label}`}
                  >
                    <span className="ops-stage-index">{String(step).padStart(2, '0')}</span>
                    <span className="ops-stage-label">{label}</span>
                    <span
                      className="ops-stage-track"
                      role="progressbar"
                      aria-label={label}
                      aria-valuemin={0}
                      aria-valuemax={max}
                      aria-valuenow={count}
                    >
                      <i style={{ width: `${(count / max) * 100}%` }} />
                    </span>
                    <span className="text-right font-mono font-bold text-primary">{count}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
