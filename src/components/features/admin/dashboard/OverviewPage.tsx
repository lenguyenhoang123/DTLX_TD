import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CalendarDays, Wallet, Workflow } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Loading } from '@/components/shared/Feedback';
import { canAccessUserPage } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { useDashboardMe } from '@/api/endpoints/dashboard/dashboard';
import { MetricCard as StatCard } from '@/components/features/admin/MetricCard';
import { PipelineOverview } from '@/components/features/admin/PipelineOverview';
import { WORKFLOW_STEP_LABELS } from '@/lib/workflow-steps';
import { fmtMoney } from '@/components/features/admin/format';
import { panel } from '@/components/features/admin/finance/finance-panel';

interface AnyDashboard {
  resources?: {
    investors_total?: number;
    investors_active?: number;
    vehicles_total?: number;
    vehicles_active?: number;
    vehicles_expiring?: number;
    instructors_total?: number;
    instructors_active?: number;
    instructor_certs_expiring?: number;
  };
  training?: {
    courses_total?: number;
    courses_active?: number;
    students_total?: number;
    enrollments_total?: number;
    by_workflow_step?: Record<string, number>;
    dossier_incomplete?: number;
    health_check_expired?: number;
  };
  // InvestorDashboard
  vehicles?: { vehicles_total?: number; vehicles_active?: number; vehicles_expiring?: number };
  students?: number;
  enrollments?: number;
  submissions?: number;
  submissions_expected?: number;
  submissions_paid?: number;
  submissions_outstanding?: number;
  // TeacherDashboard
  assigned_students?: number;
  upcoming_sessions_7d?: number;
  by_workflow_step?: Record<string, number>;
  // StudentDashboard
  step_min?: number;
  step_max?: number;
  candidates?: number;
  fee_amount?: number;
  fee_paid?: number;
  fee_debt?: number;
}

/** Trang Tổng quan — aggregate qua dashboard endpoints, không tải
 * dữ liệu thô về tính; lỗi API → panel lỗi, không số liệu giả. */

export function OverviewPage({ path }: { path: (p: string) => string }) {
  const user = useAuthStore((s) => s.user);
  const perms = useAuthStore((s) => s.permissions);
  const query = useDashboardMe();
  const d = (query.data?.data ?? {}) as AnyDashboard;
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
  const res = d.resources;
  const t = d.training;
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
          {d.vehicles && (
            <StatCard
              label="Xe của nhóm"
              value={d.vehicles.vehicles_total ?? '—'}
              hint={`${d.vehicles.vehicles_active ?? 0} hoạt động`}
            />
          )}
          {d.students != null && <StatCard label="Học viên nhóm" value={d.students} />}
          {d.enrollments != null && <StatCard label="Lượt ghi danh" value={d.enrollments} />}
          {d.submissions != null && (
            <StatCard
              label="Phiếu nộp"
              value={d.submissions}
              hint={`còn nợ ${fmtMoney(d.submissions_outstanding)}`}
            />
          )}
          {d.assigned_students != null && (
            <StatCard label="HV phụ trách" value={d.assigned_students} />
          )}
          {d.upcoming_sessions_7d != null && (
            <StatCard label="Buổi dạy 7 ngày tới" value={d.upcoming_sessions_7d} />
          )}
          {d.candidates != null && <StatCard label="Lượt thi" value={d.candidates} />}
          {d.fee_amount != null && (
            <StatCard
              label="Lệ phí"
              value={`${fmtMoney(d.fee_paid)} / ${fmtMoney(d.fee_amount)}`}
              hint={`còn nợ ${fmtMoney(d.fee_debt)}`}
              warn={(d.fee_debt ?? 0) > 0}
            />
          )}
        </div>
      </div>
      {(t?.by_workflow_step || d.by_workflow_step) && (
        <PipelineOverview
          title="Tiến độ ghi danh theo 9 bước quy trình"
          labels={WORKFLOW_STEP_LABELS}
          counts={t?.by_workflow_step ?? d.by_workflow_step}
        />
      )}
      <div className="ops-quick-pills">
        {canAccessUserPage(user, 'alerts', perms) && <Link className="ops-quick-pill" to={path('alerts')}>
          <AlertTriangle size={16} />
          Cảnh báo hồ sơ
          <ArrowRight size={14} className="opacity-60" />
        </Link>}
        {canAccessUserPage(user, 'finance', perms) && <Link className="ops-quick-pill" to={path('finance')}>
          <Wallet size={16} />
          Tổng quan tài chính
          <ArrowRight size={14} className="opacity-60" />
        </Link>}
        {canAccessUserPage(user, 'workflow', perms) && <Link className="ops-quick-pill" to={path('workflow')}>
          <Workflow size={16} />
          Quy trình khoá học
          <ArrowRight size={14} className="opacity-60" />
        </Link>}
      </div>
    </div>
  );
}
