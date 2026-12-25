import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CalendarDays, Wallet, Workflow } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Loading } from '@/components/shared/Feedback';
import { isAggregateOnlyRole, roleScopeKind } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { useDashboardMe } from '@/api/endpoints/dashboard/dashboard';
import { MetricCard as StatCard } from '@/components/features/admin/MetricCard';
import { PipelineOverview } from '@/components/features/admin/PipelineOverview';
import { WORKFLOW_STEP_LABELS } from '@/lib/workflow-steps';
import { fmtMoney } from '@/components/features/admin/format';
import { panel } from '@/components/features/admin/finance/finance-panel';
import { LiveCenterFlowOverview } from './CenterFlowOverview';

/** Trang Tổng quan — aggregate qua dashboard endpoints, không tải
 * dữ liệu thô về tính; lỗi API → panel lỗi, không số liệu giả. */

export function OverviewPage({ path, pageAccessible }: {
  path: (p: string) => string;
  pageAccessible: (p: string) => boolean;
}) {
  const user = useAuthStore((s) => s.user);
  const perms = useAuthStore((s) => s.permissions);
  const query = useDashboardMe();
  const d = query.data?.data;
  if (query.isPending) return <Loading />;
  if (query.isError)
    return (
      <div role="alert" className={panel}>
        <p className="text-sm">Không tải được dữ liệu tổng quan.</p>
        <Button className="mt-3" onClick={() => query.refetch()}>
          Thử lại
        </Button>
      </div>
    );
  const res = d && 'resources' in d ? d.resources : undefined;
  const t = d && 'training' in d ? d.training : undefined;
  // Hội đồng cũng có số lưu lượng tổng, nhưng không có khối nguồn lực của trang này.
  const flow = d && 'resources' in d ? d.flow : undefined;
  const counts = t?.by_workflow_step ?? (d && 'by_workflow_step' in d ? d.by_workflow_step : undefined);
  // CN-B03 — tài khoản nội bộ có khối lưu lượng: bố cục theo HTML mẫu.
  const aggregate = isAggregateOnlyRole(user?.role);
  if (flow || (!aggregate && !roleScopeKind(user?.role)))
    return (
      <div className="space-y-5">
        {flow ? <LiveCenterFlowOverview
          flow={flow}
          vehiclesTotal={res?.vehicles_total}
          instructorsActive={res?.instructors_active}
          canAlerts={pageAccessible('alerts') && perms.has('alert:read')}
          canStudentAlerts={!aggregate && perms.has('student:read')}
          canWork={perms.has('dashboard:read')}
          canAllocation={pageAccessible('allocation')}
          pageAccessible={pageAccessible}
          path={path}
        /> : (
          <section className={panel}>
            <h1 className="text-2xl font-semibold">Tổng quan trung tâm</h1>
            <p className="mt-2 text-sm text-muted-foreground">Chưa có dữ liệu nguồn lực và lưu lượng.</p>
          </section>
        )}
        {t?.by_workflow_step && (
          <PipelineOverview
            title="Tiến độ ghi danh theo 9 bước quy trình"
            labels={WORKFLOW_STEP_LABELS}
            counts={t.by_workflow_step}
          />
        )}
      </div>
    );
  return (
    <div className="space-y-5">
      <header className="ops-command-hero">
        <div>
          <span className="ops-command-hero-eyebrow">
            <i /> BÀN ĐIỀU HÀNH TRUNG TÂM
          </span>
          <h1>Tổng quan điều hành</h1>
          <p>Theo dõi thời gian thực nguồn lực, hồ sơ học viên và tình hình đào tạo của trung tâm.</p>
        </div>
        <div className="ops-command-hero-actions">
          <span className="ops-date">
            <CalendarDays size={15} />
            {new Date().toLocaleDateString('vi-VN')}
          </span>
        </div>
      </header>
      <div className="ops-dashboard-section">
        <h2>Nguồn lực và hoạt động</h2>
        <div className="ops-metric-grid">
          {res && (
            <>
              <StatCard
                className="ops-metric-featured"
                label="Nhà đầu tư"
                value={res.investors_total ?? '—'}
                hint={`${res.investors_active ?? 0} đang hợp tác`}
              />
              <StatCard
                label="Xe tập lái"
                value={res.vehicles_total ?? '—'}
                hint={`${res.vehicles_active ?? 0} hoạt động · ${res.vehicles_expiring ?? 0} sắp hết hạn`}
                warn={(res.vehicles_expiring ?? 0) > 0}
              />
              <StatCard
                label="Giáo viên"
                value={res.instructors_total ?? '—'}
                hint={`${res.instructors_active ?? 0} hoạt động · ${res.instructor_certs_expiring ?? 0} chứng chỉ sắp hết hạn`}
                warn={(res.instructor_certs_expiring ?? 0) > 0}
              />
            </>
          )}
          {t && (
            <>
              <StatCard
                label="Khóa học"
                value={t.courses_active ?? '—'}
                hint={`tổng ${t.courses_total ?? 0}`}
              />
              <StatCard
                label="Học viên"
                value={t.students_total ?? '—'}
                hint={`${t.enrollments_total ?? 0} lượt ghi danh`}
              />
              <StatCard
                label="Hồ sơ thiếu"
                value={t.dossier_incomplete ?? 0}
                warn={(t.dossier_incomplete ?? 0) > 0}
              />
              <StatCard
                label="Khám sức khoẻ hết hạn"
                value={t.health_check_expired ?? 0}
                warn={(t.health_check_expired ?? 0) > 0}
              />
            </>
          )}
          {d && 'vehicles' in d && d.vehicles && (
            <StatCard
              label="Xe của nhóm"
              value={d.vehicles.vehicles_total ?? '—'}
              hint={`${d.vehicles.vehicles_active ?? 0} hoạt động`}
            />
          )}
          {d && 'students' in d && d.students != null && <StatCard label="Học viên nhóm" value={d.students} />}
          {d && 'enrollments' in d && d.enrollments != null && <StatCard label="Lượt ghi danh" value={d.enrollments} />}
          {d && 'submissions' in d && d.submissions != null && (
            <StatCard
              label="Phiếu nộp"
              value={d.submissions}
              hint={`còn nợ ${fmtMoney(d.submissions_outstanding)}`}
            />
          )}
          {d && 'assigned_students' in d && d.assigned_students != null && (
            <StatCard label="HV phụ trách" value={d.assigned_students} />
          )}
          {d && 'upcoming_sessions_7d' in d && d.upcoming_sessions_7d != null && (
            <StatCard label="Buổi dạy 7 ngày tới" value={d.upcoming_sessions_7d} />
          )}
          {d && 'candidates' in d && d.candidates != null && <StatCard label="Lượt thi" value={d.candidates} />}
          {d && 'fee_amount' in d && d.fee_amount != null && (
            <StatCard
              label="Lệ phí"
              value={`${fmtMoney(d.fee_paid)} / ${fmtMoney(d.fee_amount)}`}
              hint={`còn nợ ${fmtMoney(d.fee_debt)}`}
              warn={(d.fee_debt ?? 0) > 0}
            />
          )}
        </div>
      </div>
      {counts && (
        <PipelineOverview
          title="Tiến độ ghi danh theo 9 bước quy trình"
          labels={WORKFLOW_STEP_LABELS}
          counts={counts}
        />
      )}
      <div className="ops-quick-pills">
        {pageAccessible('alerts') && <Link className="ops-quick-pill" to={path('alerts')}>
          <AlertTriangle size={16} />
          Cảnh báo hồ sơ
          <ArrowRight size={14} className="opacity-60" />
        </Link>}
        {pageAccessible('finance') && <Link className="ops-quick-pill" to={path('finance')}>
          <Wallet size={16} />
          Tổng quan tài chính
          <ArrowRight size={14} className="opacity-60" />
        </Link>}
        {pageAccessible('workflow') && <Link className="ops-quick-pill" to={path('workflow')}>
          <Workflow size={16} />
          Quy trình khoá học
          <ArrowRight size={14} className="opacity-60" />
        </Link>}
      </div>
    </div>
  );
}
