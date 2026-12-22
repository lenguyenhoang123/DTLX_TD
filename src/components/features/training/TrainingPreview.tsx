import { lazy, Suspense, useState } from 'react';
import { useOrgModel, ORG_MODEL_LABELS } from '@/auth/org-meta';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Users,
  BookOpen,
  CarFront,
  UserRoundCheck,
  ChartNoAxesColumnIncreasing,
  CalendarDays,
  FileText,
  History,
  ArrowUpRight,
  Info,
  CircleCheck,
  Clock3,
  Plus,
  LogOut,
  UserRound,
  ShieldCheck,
  Landmark,
  Building2,
  GraduationCap,
  FolderOpen,
  Wallet,
  Headset,
  UsersRound,
  Handshake,
  School,
  UserCog,
  NotebookPen,
  ClipboardCheck,
  ClipboardList,
  Stamp,
  type LucideIcon,
} from 'lucide-react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import {
  canAccessUserPage,
  defaultAdminPage,
  resolveAdminHomePage,
  hasPermission,
  isAggregateOnlyRole,
  isOrgLevelRole,
  routeAccessibleForRole,
  unavailableHtmlPage,
  resolvePermissions,
  ROLE_LABELS,
} from '@/auth/permissions';
import {
  useOrgMenu,
  useOrgAccessibleRoutes,
  useOrgPendingItems,
  useOrgHome,
  useOrgMetaReady,
} from '@/auth/org-meta';
import {
  useGetResourceAlerts,
  useListStudentAlerts,
} from '@/api/endpoints/alerts/alerts';
import { useListFinancialAlerts } from '@/api/endpoints/finance/finance';
import { realPages } from '@/lib/real-pages';
import { cn } from '@/lib/utils';
import { useTrainingSnapshot, useTrainingActions, useTrainingQuery } from './use-training';
import {
  AccountsPage,
  ReportOnePage,
  RelatedLinks,
  BatchWorkflowPage,
  CertificatePage,
} from './OperationsViews';
// Real (API-backed) pages are code-split per module so the admin shell
// doesn't ship every screen in one chunk (BC-07 §14 — bundle 538 kB
// trước tách). Mock/demo pages stay static: demo needs them upfront.
const AlertsPage = lazy(() => import('@/components/features/admin/AlertsPage'));
const AllocationPage = lazy(() => import('@/components/features/admin/AllocationPage'));
const CoursesPage = lazy(() => import('@/components/features/admin/CoursesPage'));
const InvestorsPage = lazy(() => import('@/components/features/admin/InvestorsPage'));
const InstructorsPage = lazy(() => import('@/components/features/admin/InstructorsPage'));
const SettingsPage = lazy(() => import('@/components/features/admin/SettingsPage'));
const StudentsPage = lazy(() => import('@/components/features/admin/StudentsPage'));
const OnlineAdmissionsPage = lazy(() => import('@/components/features/admin/students/admissions/OnlineAdmissionsPage'));
const TimetablePage = lazy(() => import('@/components/features/admin/scheduling/TimetablePage'));
const UsersPage = lazy(() => import('@/components/features/admin/UsersPage'));
const VehiclesPage = lazy(() => import('@/components/features/admin/VehiclesPage'));
const MaintenancePage = lazy(() => import('@/components/features/admin/vehicles/MaintenancePage'));
// V5.5 — Governance & configurable RBAC pages.
const OrgUnitsPage = lazy(() => import('@/components/features/admin/governance/OrgUnitsPage'));
const SchoolCouncilPage = lazy(() => import('@/components/features/admin/governance/SchoolCouncilPage'));
const ResolutionsPage = lazy(() =>
  import('@/components/features/admin/governance/ResolutionsPage'),
);
const TasksPage = lazy(() => import('@/components/features/admin/governance/TasksPage'));
const SchoolCenterPage = lazy(() =>
  import('@/components/features/admin/governance/SchoolManagementSummary').then((m) => ({
    default: m.SchoolCenterPage,
  })),
);
const GovernancePage = lazy(() =>
  import('@/components/features/admin/governance/GovernancePage'),
);
const AuditLogPage = lazy(() =>
  import('../admin/OperationsPages').then((m) => ({ default: m.AuditLogPage })),
);
const InspectionsPage = lazy(() =>
  import('../admin/OperationsPages').then((m) => ({ default: m.InspectionsPage })),
);
const ViolationsPage = lazy(() =>
  import('../admin/OperationsPages').then((m) => ({ default: m.ViolationsPage })),
);
const ExamSessionsPage = lazy(() =>
  import('@/components/features/admin/ExamsPages').then((m) => ({
    default: m.ExamSessionsPage,
  })),
);
const CertificatesPage = lazy(() =>
  import('@/components/features/admin/GraduationPages').then((m) => ({
    default: m.CertificatesPage,
  })),
);
const GraduationEligibilityPage = lazy(() =>
  import('@/components/features/admin/GraduationPages').then((m) => ({
    default: m.GraduationEligibilityPage,
  })),
);
const GraduationResultsPage = lazy(() =>
  import('@/components/features/admin/GraduationPages').then((m) => ({
    default: m.GraduationResultsPage,
  })),
);
const Report2Page = lazy(() =>
  import('@/components/features/admin/GraduationPages').then((m) => ({
    default: m.Report2Page,
  })),
);
const CandidateReportPage = lazy(() =>
  import('@/components/features/admin/reports/candidates/CandidateReportPage').then((m) => ({
    default: m.CandidateReportPage,
  })),
);
const WorkflowPage = lazy(() =>
  import('@/components/features/admin/WorkflowPage').then((m) => ({
    default: m.WorkflowPage,
  })),
);
const CustomerWorkflowPage = lazy(() =>
  import('@/components/features/admin/CustomerWorkflowPage').then((m) => ({
    default: m.CustomerWorkflowPage,
  })),
);
const InvoicesPage = lazy(() =>
  import('@/components/features/admin/BillingPages').then((m) => ({
    default: m.InvoicesPage,
  })),
);
const SubmissionsPage = lazy(() =>
  import('@/components/features/admin/BillingPages').then((m) => ({
    default: m.SubmissionsPage,
  })),
);
const YardBookingsPage = lazy(() =>
  import('@/components/features/admin/BillingPages').then((m) => ({
    default: m.YardBookingsPage,
  })),
);
const FinanceAlertsPage = lazy(() =>
  import('@/components/features/admin/FinancePages').then((m) => ({
    default: m.FinanceAlertsPage,
  })),
);
const FinanceOverviewPage = lazy(() =>
  import('@/components/features/admin/FinancePages').then((m) => ({
    default: m.FinanceOverviewPage,
  })),
);
const OverviewPage = lazy(() =>
  import('@/components/features/admin/FinancePages').then((m) => ({
    default: m.OverviewPage,
  })),
);
const ReconcilePage = lazy(() =>
  import('@/components/features/admin/FinancePages').then((m) => ({
    default: m.ReconcilePage,
  })),
);
const TransactionsPage = lazy(() =>
  import('@/components/features/admin/FinancePages').then((m) => ({
    default: m.TransactionsPage,
  })),
);
const VouchersPage = lazy(() =>
  import('@/components/features/admin/FinanceExtendedPages').then((m) => ({
    default: m.VouchersPage,
  })),
);
const PayrollPage = lazy(() =>
  import('@/components/features/admin/FinanceExtendedPages').then((m) => ({
    default: m.PayrollPage,
  })),
);
const BudgetsPage = lazy(() =>
  import('@/components/features/admin/FinanceExtendedPages').then((m) => ({
    default: m.BudgetsPage,
  })),
);
const SchoolFinanceOverviewPage = lazy(() =>
  import('@/components/features/admin/finance/reports/SchoolFinancePages').then((m) => ({
    default: m.SchoolFinanceOverviewPage,
  })),
);
const SchoolFinanceReportPage = lazy(() =>
  import('@/components/features/admin/finance/reports/SchoolFinancePages').then((m) => ({
    default: m.SchoolFinanceReportPage,
  })),
);
const FinanceReportsPage = lazy(() =>
  import('@/components/features/admin/FinanceExtendedPages').then((m) => ({
    default: m.FinanceReportsPage,
  })),
);
const DataHubPage = lazy(() => import('@/components/features/admin/DataHubPage'));
const DocumentsPage = lazy(() =>
  import('@/components/features/admin/DocumentsPages').then((m) => ({
    default: m.DocumentsPage,
  })),
);
const EvaluationsPage = lazy(() =>
  import('@/components/features/admin/DocumentsPages').then((m) => ({
    default: m.EvaluationsPage,
  })),
);
const QualityDashboardPage = lazy(() =>
  import('@/components/features/admin/DocumentsPages').then((m) => ({
    default: m.QualityDashboardPage,
  })),
);
const RegulationsPage = lazy(() =>
  import('@/components/features/admin/DocumentsPages').then((m) => ({
    default: m.RegulationsPage,
  })),
);
const MyCenterPage = lazy(() =>
  import('@/components/features/admin/PortalPages').then((m) => ({
    default: m.MyCenterPage,
  })),
);
const MyGroupPage = lazy(() =>
  import('@/components/features/admin/PortalPages').then((m) => ({
    default: m.MyGroupPage,
  })),
);
const MyLearningPage = lazy(() =>
  import('@/components/features/admin/PortalPages').then((m) => ({
    default: m.MyLearningPage,
  })),
);
const MyTeachingPage = lazy(() =>
  import('@/components/features/admin/PortalPages').then((m) => ({
    default: m.MyTeachingPage,
  })),
);
import { toast } from 'sonner';
import { MODULES, NAV_GROUPS, PAGE_MODULE_KEYS } from './modules';
import {
  allocationForCourse,
  getAlerts,
  investorPoints,
  trainingReady,
  STAGES,
  HANG,
  DEFAULT_PROGRAM,
  localDate,
} from './domain';
import RecordPage from './RecordPage';
import { AdminShell } from '@/components/layout/AdminShell';
import { adminNavigationIcons as navIcons } from '@/components/layout/admin-navigation';
import { adminPagePath, appRoutes } from '@/configs/app-routes';
import { customerMenuModel, htmlMenuForRole, permittedHtmlNavigation } from '@/configs/html-fidelity';
import { useLogout } from '@/hooks/use-auth';
import { useAuthStore } from '@/stores/auth';
import { usePreviewStore } from './preview-store';
import { UserRole } from '@/api/models';
type PageLink = (page: string) => string;
const panel = 'rounded-lg border bg-card p-4 sm:p-5';

function Overview({ path }: { path: PageLink }) {
  const { records, settings, audit } = useTrainingSnapshot();
  const alerts = getAlerts(records, localDate(), settings.warningDays);
  const points = records.investors.reduce(
    (n, i) => n + investorPoints(records, i.id, localDate(), settings.factors),
    0,
  );
  const total = records.students.length,
    bad = alerts.filter((a) => a.level === 'bad').length;
  const cards = [
    {
      label: 'Học viên',
      value: total,
      page: 'students',
      icon: Users,
      sub: 'Tổng số hồ sơ tiếp nhận',
      tone: '',
    },
    {
      label: 'Khoá học',
      value: records.courses.length,
      page: 'courses',
      icon: BookOpen,
      sub: records.courses.filter((c) => c.values.status === 'Đang học').length + ' khoá đang học',
      tone: '',
    },
    {
      label: 'Xe tập lái',
      value: records.vehicles.length,
      page: 'vehicles',
      icon: CarFront,
      sub: 'Tổng phương tiện quản lý',
      tone: 'green',
    },
    {
      label: 'Giáo viên',
      value: records.teachers.length,
      page: 'teachers',
      icon: UserRoundCheck,
      sub:
        records.teachers.filter((t) => t.values.status === 'Đang dạy').length +
        ' giáo viên đang dạy',
      tone: 'green',
    },
    {
      label: 'Điểm lưu lượng',
      value: points,
      page: 'allocation',
      icon: ChartNoAxesColumnIncreasing,
      sub: 'Theo điều kiện xe và giáo viên',
      tone: '',
    },
    {
      label: 'Việc cần xử lý',
      value: alerts.length,
      page: 'alerts',
      icon: AlertTriangle,
      sub: bad + ' cảnh báo quá hạn',
      tone: 'amber',
    },
  ];
  return (
    <div className="ops-dashboard">
      <header className="ops-command-hero">
        <div>
          <span className="ops-command-hero-eyebrow">
            <i /> BÀN ĐIỀU HÀNH TRUNG TÂM
          </span>
          <h1>Tổng quan điều hành</h1>
          <p>
            Giám sát toàn diện hồ sơ học viên, năng lực nguồn lực, điểm lưu lượng và tiến độ đào
            tạo theo thời gian thực.
          </p>
        </div>
        <div className="ops-command-hero-actions">
          <span className="ops-date">
            <CalendarDays size={15} />
            {new Date().toLocaleDateString('vi-VN')}
          </span>
          <Button asChild className="ops-hero-cta">
            <Link to={path('students')}>
              <Plus size={16} />
              Hồ sơ học viên
            </Link>
          </Button>
        </div>
      </header>
      <div className="ops-kpi-grid">
        {cards.map((c) => (
          <Link to={path(c.page)} key={c.page} className="ops-kpi">
            <div className="ops-kpi-top">
              <span className={cn('ops-kpi-icon', c.tone)}>
                <c.icon size={20} />
              </span>
              <ArrowUpRight size={17} />
            </div>
            <div>
              <p className="ops-kpi-label">{c.label}</p>
              <p className="ops-kpi-value">{c.value.toLocaleString('vi-VN')}</p>
              <p className="ops-kpi-sub">{c.sub}</p>
            </div>
          </Link>
        ))}
      </div>
      <div className="ops-two-col">
        <section className="ops-panel">
          <header className="ops-panel-head">
            <div>
              <h2>Tiến độ đào tạo</h2>
              <p>Phân bố học viên theo 9 bước nghiệp vụ</p>
            </div>
            <Link className="ops-panel-link" to={path('workflow')}>
              Quy trình <ArrowRight size={14} />
            </Link>
          </header>
          <div className="ops-panel-body">
            <div className="ops-stage-summary">
              <strong>{total}</strong> hồ sơ đang được quản lý
            </div>
            {STAGES.map((stage, i) => {
              const count = records.students.filter((s) => s.values.stage === stage).length;
              return (
                <div className="ops-stage-row" key={stage}>
                  <span className="ops-stage-index">{String(i + 1).padStart(2, '0')}</span>
                  <span className="ops-stage-label">{stage}</span>
                  <span
                    className="ops-stage-track"
                    role="progressbar"
                    aria-label={stage}
                    aria-valuemin={0}
                    aria-valuemax={Math.max(total, 1)}
                    aria-valuenow={count}
                  >
                    <i style={{ width: (total ? (100 * count) / total : 0) + '%' }} />
                  </span>
                  <b>{count}</b>
                </div>
              );
            })}
          </div>
        </section>
        <section className="ops-panel">
          <header className="ops-panel-head">
            <div>
              <h2>Cảnh báo cần xử lý</h2>
              <p>Hồ sơ và giấy tờ đến hạn</p>
            </div>
            <Link className="ops-panel-link" to={path('alerts')}>
              Tất cả <ArrowRight size={14} />
            </Link>
          </header>
          <div className="ops-panel-body">
            <div className="ops-alert-summary">
              <div>
                <strong>{bad}</strong>
                <span>Quá hạn</span>
              </div>
              <div>
                <strong>{alerts.length - bad}</strong>
                <span>Cần lưu ý</span>
              </div>
            </div>
            {alerts.length ? (
              [...alerts]
                .sort((a, b) => Number(b.level === 'bad') - Number(a.level === 'bad'))
                .slice(0, 5)
                .map((a, i) => (
                  <Link to={path(a.page)} key={i} className="ops-alert-row">
                    <AlertTriangle
                      size={17}
                      className={a.level === 'bad' ? 'text-red-600' : 'text-amber-600'}
                    />
                    <div>
                      <strong>{a.label}</strong>
                      <p>{a.detail}</p>
                    </div>
                  </Link>
                ))
            ) : (
              <div className="ops-empty">
                <CircleCheck size={30} />
                <strong>Chưa có cảnh báo</strong>
                <span>
                  {total || records.vehicles.length || records.teachers.length
                    ? 'Không có cảnh báo từ dữ liệu hiện tại.'
                    : 'Cảnh báo sẽ xuất hiện khi có dữ liệu hồ sơ, xe hoặc giáo viên.'}
                </span>
              </div>
            )}
          </div>
        </section>
      </div>
      <div className="ops-two-col">
        <section className="ops-panel">
          <header className="ops-panel-head">
            <div>
              <h2>Thiết lập và nhập liệu</h2>
              <p>Thứ tự khởi tạo dữ liệu của trung tâm</p>
            </div>
          </header>
          <div className="ops-panel-body ops-setup-list">
            {[
              'settings',
              'investors',
              'vehicles',
              'teachers',
              'courses',
              'allocation',
              'students',
            ].map((p, i) => (
              <Link className="ops-setup-link" to={path(p)} key={p}>
                <span className="ops-step-num">{String(i + 1).padStart(2, '0')}</span>
                <span>{NAV_GROUPS.flatMap((g) => g.items).find((item) => item[0] === p)?.[1]}</span>
                <ArrowRight size={16} />
              </Link>
            ))}
          </div>
        </section>
        <section className="ops-panel">
          <header className="ops-panel-head">
            <div>
              <h2>Hoạt động gần đây</h2>
              <p>Nhật ký trong phiên xem thử</p>
            </div>
            <Link className="ops-panel-link" to={path('audit')}>
              Nhật ký <ArrowRight size={14} />
            </Link>
          </header>
          <div className="ops-panel-body">
            {audit.length ? (
              audit.slice(0, 5).map((a) => (
                <div className="ops-activity-row" key={a.id}>
                  <Clock3 size={17} />
                  <div>
                    <strong>
                      {a.action} · {MODULES.find((m) => m.key === a.module)?.title || a.module}
                    </strong>
                    <small>{new Date(a.time).toLocaleString('vi-VN')}</small>
                  </div>
                </div>
              ))
            ) : (
              <div className="ops-empty">
                <History size={29} />
                <strong>Chưa có hoạt động</strong>
                <span>Các thao tác thêm, sửa, xoá sẽ được ghi nhận tại đây.</span>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
function Alerts({ path }: { path: PageLink }) {
  const { records, settings } = useTrainingSnapshot();
  const alerts = getAlerts(records, localDate(), settings.warningDays);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Cảnh báo</h1>
      <div className={panel}>
        {alerts.length ? (
          alerts.map((a, i) => (
            <Link
              to={path(a.page)}
              key={i}
              className="flex items-start gap-3 border-b py-3 last:border-none"
            >
              <AlertTriangle
                className={cn(
                  'mt-1 h-5 w-5 shrink-0',
                  a.level === 'bad' ? 'text-destructive' : 'text-amber-600',
                )}
              />
              <div>
                <p className="font-medium">{a.label}</p>
                <p className="text-sm text-muted-foreground">{a.detail}</p>
              </div>
            </Link>
          ))
        ) : (
          <EmptyState title="Không có cảnh báo" />
        )}
      </div>
    </div>
  );
}
function Allocation() {
  const { records, settings, allocations } = useTrainingSnapshot();
  const mutation = useTrainingActions();
  const [courseId, setCourseId] = useState('');
  const [confirm, setConfirm] = useState(false);
  const course = records.courses.find((c) => c.id === courseId);
  const locked = allocations[courseId];
  const rows = course
    ? allocationForCourse(records, course, allocations, localDate(), settings.factors)
    : [];
  return (
    <div className="space-y-4">
      <header className="ops-page-heading">
        <div>
          <h1>Phân bổ lưu lượng</h1>
          <p>
            Điểm từ giáo viên thực hành và xe còn hạn; chốt phân bổ và chuyển phần lẻ theo mục 10.
          </p>
        </div>
        <Button
          disabled={!course || !!locked || !rows.some((r) => r.points > 0) || mutation.isPending}
          onClick={() => setConfirm(true)}
        >
          {locked ? 'Đã chốt' : 'Chốt phân bổ'}
        </Button>
      </header>
      <div className={panel}>
        <label className="text-sm">
          Khoá học
          <select
            className="mt-2 block h-10 w-full max-w-md rounded-md border px-3"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
          >
            <option value="">Chọn khoá</option>
            {records.courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.values.name}
                {allocations[c.id] ? ' – đã chốt' : ''}
              </option>
            ))}
          </select>
        </label>
        {course && (
          <div className="mt-4 flex flex-wrap gap-3 text-sm">
            <span>
              Số học viên kế hoạch: <b>{course.values.capacity}</b>
            </span>
            <span>
              Lưu lượng được phép: <b>{settings.allowed}</b>
            </span>
            <span className={cn('ops-status', locked ? 'good' : 'warn')}>
              {locked ? 'Đã chốt ' + new Date(locked.lockedAt).toLocaleString('vi-VN') : 'Dự kiến'}
            </span>
          </div>
        )}
      </div>
      <div className="ops-data-table">
        <div className="ops-table-scroll">
          <table>
            <thead>
              <tr>
                {[
                  'Nhà đầu tư',
                  'Điểm',
                  'Số tính ra',
                  'Phần lẻ trước',
                  'Được nộp',
                  'Đã nộp',
                  'Còn lại',
                  'Phần lẻ sau',
                ].map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  {[
                    r.name,
                    r.points,
                    r.adjusted.toFixed(2),
                    r.carry.toFixed(2),
                    r.granted,
                    r.submitted,
                    r.granted - r.submitted,
                    r.nextCarry.toFixed(2),
                  ].map((v, i) => (
                    <td key={i}>{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && <EmptyState title="Chọn khoá và nhập dữ liệu nhà đầu tư" />}
      </div>
      <p className="text-xs text-muted-foreground">
        Chốt trong bộ nhớ demo, chưa có khóa giao dịch đồng thời trên BE. Công thức làm tròn cần
        khách hàng xác nhận.
      </p>
      <ConfirmDialog
        className="ops-record-dialog"
        open={confirm}
        onOpenChange={setConfirm}
        title="Chốt phân bổ và chuyển phần lẻ?"
        description="Lưu suất được nộp của từng nhà đầu tư cho khoá này và cập nhật phần lẻ sang khoá tiếp theo. Chỉ áp dụng trong phiên thử nghiệm."
        pending={mutation.isPending}
        onConfirm={async () => {
          try {
            await mutation.mutateAsync({ type: 'lockAllocation', courseId });
            setConfirm(false);
            toast.success('Đã chốt phân bổ mẫu');
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Không thể chốt');
          }
        }}
      />
    </div>
  );
}
function Workflow({ path }: { path: PageLink }) {
  const records = useTrainingSnapshot().records;
  const total = records.students.length;
  return (
    <div className="space-y-5">
      <header className="ops-page-heading">
        <div>
          <span className="ops-eyebrow">PIPELINE 09 BƯỚC</span>
          <h1>Quy trình khoá học</h1>
          <p>
            Theo dõi phân bổ học viên theo từng mốc nghiệp vụ. Chưa tự động đồng bộ trực tiếp từ hệ
            thống sát hạch.
          </p>
        </div>
      </header>
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
        {STAGES.map((stage, i) => {
          const count = records.students.filter((s) => s.values.stage === stage).length;
          const pct = total ? Math.round((count / total) * 100) : 0;
          return (
            <div key={stage} className={cn(panel, 'transition-all hover:-translate-y-0.5 hover:border-emerald-700/40')}>
              <div className="flex items-center justify-between">
                <span className="ops-stage-index px-2">BƯỚC {String(i + 1).padStart(2, '0')}</span>
                <span className="font-mono text-xs text-muted-foreground">{pct}%</span>
              </div>
              <h2 className="mt-3 text-base font-bold">{stage}</h2>
              <p className="mt-2 font-display text-3xl font-extrabold tracking-tight">{count}</p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#14634d] to-[#2cb68c]"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <Link
                to={path('students')}
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
              >
                Xem hồ sơ học viên <ArrowRight size={13} />
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
function Graduation() {
  const records = useTrainingSnapshot().records;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Xét tốt nghiệp</h1>
      <p className="text-sm text-muted-foreground">
        Đối chiếu điều kiện lý thuyết, cabin, km DAT, giờ ban đêm và số tự động theo cấu hình mẫu
        của source cũ. Đây chỉ là kiểm tra tiến độ, chưa phải kết quả tốt nghiệp.
      </p>
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted">
            <tr>
              {[
                'Học viên',
                'Khoá',
                'Lý thuyết',
                'Cabin',
                'Km DAT',
                'Ban đêm',
                'Số tự động',
                'Điều kiện',
              ].map((c) => (
                <th key={c} className="whitespace-nowrap p-3">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {records.students.map((s) => {
              const c = records.courses.find((x) => x.id === s.values.course);
              const p = DEFAULT_PROGRAM[c?.values.hang as keyof typeof DEFAULT_PROGRAM];
              const ready = trainingReady(s, c);
              return (
                <tr className="border-t" key={s.id}>
                  <td className="p-3">{s.values.name}</td>
                  <td className="p-3">{c?.values.name}</td>
                  {['lt', 'cabin', 'km', 'night', 'automatic'].map((k) => (
                    <td className="whitespace-nowrap p-3" key={k}>
                      {s.values[k] || 0} / {p?.[k as keyof typeof p] ?? '—'}
                    </td>
                  ))}
                  <td
                    className={cn('p-3 font-medium', ready ? 'text-green-700' : 'text-amber-700')}
                  >
                    {ready ? 'Đủ tiến độ' : 'Chưa đủ'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!records.students.length && <EmptyState />}
      </div>
    </div>
  );
}
function Settings() {
  const { settings } = useTrainingSnapshot();
  const mutation = useTrainingActions();
  const [value, setValue] = useState(settings);
  const [saved, setSaved] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Cài đặt</h1>
      <form
        className={cn(panel, 'max-w-2xl space-y-4')}
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await mutation.mutateAsync({ type: 'settings', value });
            setSaved(true);
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Không lưu được cài đặt');
          }
        }}
      >
        <h2 className="font-semibold">Lưu lượng và cảnh báo</h2>
        <label className="block space-y-1 text-sm">
          Lưu lượng được phép
          <Input
            type="number"
            min={0}
            required
            value={value.allowed}
            onChange={(e) => {
              setSaved(false);
              setValue({ ...value, allowed: Number(e.target.value) });
            }}
          />
        </label>
        <label className="block space-y-1 text-sm">
          Số ngày cảnh báo trước hạn
          <Input
            type="number"
            min={0}
            required
            value={value.warningDays}
            onChange={(e) => {
              setSaved(false);
              setValue({ ...value, warningDays: Number(e.target.value) });
            }}
          />
        </label>
        {HANG.map((h) => (
          <label className="block space-y-1 text-sm" key={h}>
            Học viên trên mỗi giáo viên thực hành – {h}
            <Input
              type="number"
              min={0}
              required
              value={value.factors[h]}
              onChange={(e) => {
                setSaved(false);
                setValue({ ...value, factors: { ...value.factors, [h]: Number(e.target.value) } });
              }}
            />
          </label>
        ))}
        <Button type="submit" disabled={mutation.isPending}>
          Lưu cài đặt thử nghiệm
        </Button>
        {saved && (
          <p role="status" className="text-sm text-green-700">
            Đã lưu.
          </p>
        )}
      </form>
      {/* ORM-011 (HDSD tr.10) — Khôi phục dữ liệu minh hoạ: chỉ thay
        bộ hồ sơ giả lập trong localStorage key riêng dtlx360-demo-v1.
        Không gọi API thật, không đụng auth storage, /practice,
        database hay phiên đăng nhập thật; giữ nguyên vai trò demo. */}
      <div className={cn(panel, 'max-w-2xl space-y-3')}>
        <h2 className="font-semibold">Dữ liệu minh hoạ</h2>
        <p className="text-sm text-muted-foreground">
          Khôi phục bộ hồ sơ mẫu hư cấu của bản xem thử. Thao tác chỉ thay đổi dữ liệu giả
          lập lưu trong trình duyệt này — không gọi máy chủ, không ảnh hưởng tài khoản thật
          hay dữ liệu luyện thi.
        </p>
        <Button variant="outline" onClick={() => setRestoreOpen(true)}>
          Khôi phục dữ liệu minh hoạ
        </Button>
        <ConfirmDialog
          className="ops-record-dialog"
          open={restoreOpen}
          onOpenChange={setRestoreOpen}
          title="Khôi phục dữ liệu minh hoạ?"
          description="Mọi thay đổi đã nhập trong bản xem thử sẽ bị thay bằng bộ hồ sơ mẫu hư cấu. Vai trò đang chọn được giữ nguyên. Chỉ tác động dữ liệu giả lập trong trình duyệt — không gọi máy chủ, không xoá phiên đăng nhập hay dữ liệu luyện thi."
          pending={mutation.isPending}
          onConfirm={async () => {
            try {
              await mutation.mutateAsync({ type: 'sample' });
              setRestoreOpen(false);
              toast.success('Đã khôi phục dữ liệu minh hoạ');
            } catch (err) {
              toast.error(err instanceof Error ? err.message : 'Không thực hiện được');
            }
          }}
        />
      </div>
      <div className={panel}>
        <h2 className="font-semibold">Chương trình đào tạo (tham chiếu source cũ)</h2>
        <p className="mt-1 text-sm text-muted-foreground">Chưa hỗ trợ chỉnh sửa các ngưỡng này.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {HANG.map((h) => (
            <div className="rounded-md border p-3 text-sm" key={h}>
              <b>{h}</b>
              <p>Lý thuyết: {DEFAULT_PROGRAM[h].lt} giờ</p>
              <p>Cabin: {DEFAULT_PROGRAM[h].cabin} giờ</p>
              <p>DAT: {DEFAULT_PROGRAM[h].km} km</p>
              <p>Ban đêm: {DEFAULT_PROGRAM[h].night} giờ</p>
              <p>Số tự động: {DEFAULT_PROGRAM[h].automatic} giờ</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
function Audit() {
  const audit = useTrainingSnapshot().audit;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Nhật ký thử nghiệm</h1>
      <p className="text-sm text-muted-foreground">
        Nhật ký phiên xem thử, không thay thế audit log backend.
      </p>
      <div className={panel}>
        {audit.length ? (
          audit.map((a) => (
            <div key={a.id} className="border-b py-3 text-sm">
              <b>
                {a.action} · {MODULES.find((m) => m.key === a.module)?.title || a.module}
              </b>
              <p className="text-muted-foreground">{new Date(a.time).toLocaleString('vi-VN')}</p>
            </div>
          ))
        ) : (
          <EmptyState />
        )}
      </div>
    </div>
  );
}
export default function TrainingAdmin({
  demoMode = false,
  pageSlug,
}: {
  demoMode?: boolean;
  pageSlug?: string;
}) {
  const path: PageLink = (page) => adminPagePath(page, demoMode);
  const navigate = useNavigate();
  const { page: paramPage } = useParams();
  const routePage = pageSlug ?? paramPage ?? 'overview';
  // HDSD §2.2 (ORM-129/135/136) — demo chọn vai trò bất kỳ, đổi vai
  // trò trên thanh trên; dữ liệu persist localStorage (key riêng);
  // menu lọc theo quyền vai trò đã chọn, không gọi API thật.
  const demoRole = usePreviewStore((s) => s.demoRole);
  const setDemoRole = usePreviewStore((s) => s.setDemoRole);
  const [resetOpen, setResetOpen] = useState(false);
  const query = useTrainingQuery();
  const mutation = useTrainingActions();
  const [sampleOpen, setSampleOpen] = useState(false);
  async function reset(sample = false) {
    try {
      await mutation.mutateAsync({ type: sample ? 'sample' : 'reset' });
      setResetOpen(false);
      setSampleOpen(false);
      toast.success(sample ? 'Đã nạp dữ liệu mẫu' : 'Đã đặt lại dữ liệu');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thực hiện được');
    }
  }
  const logout = useLogout();
  const user = useAuthStore((s) => s.user);
  const permissions = useAuthStore((s) => s.permissions);
  const { records, settings } = useTrainingSnapshot();
  const alertCount = getAlerts(records, localDate(), settings.warningDays).length;
  // §10 (HDSD Hình 1) — badge số cảnh báo cạnh menu lấy từ API thật
  // (đã scope theo quyền); không hardcode, không tải row-level chỉ
  // để đếm — endpoints trả summary/counts sẵn. Tắt trong demo mode
  // (demo không gọi API thật).
  const canAlertRead = hasPermission(permissions, 'alert:read');
  const alertQueriesOn = canAlertRead && !demoMode;
  const studentAlerts = useListStudentAlerts(undefined, {
    query: { enabled: alertQueriesOn },
  });
  const resourceAlerts = useGetResourceAlerts({ query: { enabled: alertQueriesOn } });
  const finAlerts = useListFinancialAlerts({ query: { enabled: alertQueriesOn && hasPermission(permissions, 'finance:read') } });
  const dossierAlertCount =
    Object.values(studentAlerts.data?.data?.summary ?? {}).reduce((a, n) => a + n, 0) +
    Object.values(resourceAlerts.data?.data?.counts ?? {}).reduce((a, n) => a + n, 0);
  const financeAlertCount = (finAlerts.data?.data ?? []).length;
  // Phase 2 — page catalog từ BE: menu + accessible_routes +
  // pending_items + home đã resolve sẵn (effective perms ∪
  // overrides). Khi meta chưa tải: demo mode dùng ROUTE_DEFS mirror,
  // real mode rơi về canAccessUserPage mirror.
  const metaMenu = useOrgMenu();
  const metaAccessible = useOrgAccessibleRoutes();
  const metaPending = useOrgPendingItems();
  const metaHome = useOrgHome();
  // Phase 3-A2 — trạng thái catalog BE: chưa tải → Loading; lỗi →
  // fail-closed (mirror không được cấp quyền ở môi trường thật).
  const metaReady = useOrgMetaReady();
  // Demo: vai trò hiệu lực = demoRole (menu lọc theo quyền vai trò
  // đó — §2.2); thật: user đăng nhập.
  const orgModel = useOrgModel(!demoMode);
  const effectiveRole = demoMode ? demoRole : user?.role;
  const menuModel = customerMenuModel(effectiveRole ?? undefined, orgModel);
  const effectivePerms = demoMode
    ? resolvePermissions(demoRole ?? undefined, [])
    : permissions;
  const pageAccessible = (id: string) =>
    !demoMode
      ? // Phase 2+A2 — accessible_routes từ BE là nguồn duy nhất khi
        // meta đã tải; mirror fallback (qua canAccessUserPage →
        // fail-closed cho session thật) trong lúc meta đang fetch.
        (metaAccessible ?? null)
        ? metaAccessible!.has(id)
        : canAccessUserPage(user, id, permissions, menuModel)
      : id !== 'workspace' && routeAccessibleForRole(effectiveRole, effectivePerms, id);
  const homePage = demoMode
    ? defaultAdminPage(effectiveRole)
    : (metaHome ?? resolveAdminHomePage(user, permissions, menuModel));
  // Overview is a real customer menu item for school staff, not a home alias.
  const page = demoMode && routePage === 'overview' ? homePage : routePage;
  const pendingModule = !demoMode
    ? (metaPending ?? null)
      ? page.startsWith('pending-') && metaPending!.has(page.slice(8))
        ? page.slice(8)
        : undefined
      : unavailableHtmlPage(user, page, permissions, menuModel)
    : undefined;
  const module = MODULES.find((m) => m.key === (PAGE_MODULE_KEYS[page] || page));
  // Mock-backed screens still respect the backend permission set —
  // a page the role cannot access renders the forbidden view. Demo
  // không bypass quyền — vai trò demo đã chọn quyết định menu/trang.
  const pageAllowed = pageAccessible(page) || !!pendingModule;
  // Phase-2 API-backed screens replace the mock views outside demo mode.
  const pageIsReal = realPages(demoMode).has(page);
  const apiOnly = (
    <EmptyState title="Phân hệ chỉ có trên bản API thật — không có dữ liệu demo cho mục này" />
  );
  const views: Record<string, React.ReactNode> = {
    overview: pageIsReal ? <OverviewPage path={path} /> : <Overview path={path} />,
    alerts: pageIsReal ? <AlertsPage /> : <Alerts path={path} />,
    allocation: pageIsReal ? <AllocationPage /> : <Allocation />,
    workflow: pageIsReal ? (
      menuModel === 'SCHOOL_ATTACHED' ? (
        <CustomerWorkflowPage
          path={path}
          canOpenStudents={pageAccessible('students') && permissions.has('enrollment:read')}
        />
      ) : (
        <WorkflowPage path={path} />
      )
    ) : (
      <Workflow path={path} />
    ),
    graduation: pageIsReal ? <GraduationEligibilityPage /> : <Graduation />,
    settings: pageIsReal ? <SettingsPage /> : <Settings />,
    audit: pageIsReal ? <AuditLogPage /> : <Audit />,
    // inspections/violations: khi pageIsReal dùng trang API; demo
    // mode rơi về RecordPage mock qua nhánh `module && !pageIsReal`.
    inspections: <InspectionsPage />,
    violations: <ViolationsPage />,
    quality: pageIsReal ? <QualityDashboardPage /> : apiOnly,
    documents: <DocumentsPage />,
    regulations: <RegulationsPage school={menuModel === 'SCHOOL_ATTACHED'} />,
    evaluations: <EvaluationsPage />,
    'my-center': pageIsReal ? (
      // School-aggregate (HĐ trường): trung tâm của tôi → tổng quan
      // tài chính trường. Capability = aggregate-only scope flag.
      menuModel === 'SCHOOL_ATTACHED' && isAggregateOnlyRole(user?.role) ? (
        <SchoolFinanceOverviewPage />
      ) : (
        <MyCenterPage />
      )
    ) : (
      apiOnly
    ),
    'my-group': pageIsReal ? <MyGroupPage /> : apiOnly,
    'my-teaching': pageIsReal ? <MyTeachingPage /> : apiOnly,
    'my-learning': pageIsReal ? <MyLearningPage /> : apiOnly,
    // API-backed module pages — reached only when pageIsReal (non-demo),
    // otherwise the mock module dispatch below handles them.
    accounts: <UsersPage />,
    investors: <InvestorsPage />,
    vehicles: <VehiclesPage />,
    maintenance: <MaintenancePage />,
    teachers: <InstructorsPage />,
    courses: <CoursesPage />,
    students: <StudentsPage />,
    'online-admissions': pageIsReal ? <OnlineAdmissionsPage /> : apiOnly,
    report1: pageIsReal ? <CoursesPage mode="report1" /> : apiOnly,
    cabins: <TimetablePage type="CABIN" />,
    dat: <TimetablePage type="DAT" />,
    'graduation-sessions': <ExamSessionsPage type="GRADUATION" />,
    'graduation-results': <GraduationResultsPage />,
    report2: pageIsReal ? <Report2Page /> : apiOnly,
    'candidate-report': pageIsReal ? <CandidateReportPage /> : apiOnly,
    certificates: <CertificatesPage />,
    exams: <ExamSessionsPage type="OFFICIAL_EXAM" />,
    candidates: (
      <ExamSessionsPage
        type="OFFICIAL_EXAM"
        titleOverride="Thí sinh, lệ phí và thi lại"
        subtitleOverride="Chọn kỳ sát hạch để quản lý danh sách thí sinh, số báo danh, thu lệ phí và theo dõi thi lại."
      />
    ),
    // Trang chỉ có bản API thật — demo không có dữ liệu mock tương
    // ứng nên hiển thị placeholder thay vì gọi API thật.
    finance: pageIsReal ? (
      // Role cấp trường (org_level) có thẩm quyền duyệt
      // (finance:approve — Hiệu trưởng baseline): trang Tổng quan
      // → bản tài chính cấp trường.
      menuModel === 'SCHOOL_ATTACHED' &&
        isOrgLevelRole(user?.role) &&
        permissions.has('finance:approve') ? (
        <SchoolFinanceOverviewPage />
      ) : (
        <FinanceOverviewPage path={path} />
      )
    ) : (
      apiOnly
    ),
    submissions: <SubmissionsPage />,
    expenses: <InvoicesPage />,
    vouchers: pageIsReal ? (
      <VouchersPage
        approvalOnly={
          // Role cấp trường có thẩm quyền duyệt chỉ xem hàng chờ
          // phê duyệt (execs không nhập chứng từ hộ trung tâm).
          menuModel === 'SCHOOL_ATTACHED' &&
          isOrgLevelRole(user?.role) &&
          permissions.has('finance:approve')
        }
      />
    ) : (
      apiOnly
    ),
    payroll: pageIsReal ? <PayrollPage /> : apiOnly,
    budgets: pageIsReal ? <BudgetsPage /> : apiOnly,
    'finance-reports': pageIsReal ? (
      // HĐ trường (aggregate) hoặc role cấp trường có report:approve
      // (Hiệu trưởng ký BC gửi Sở) → báo cáo tài chính cấp trường.
      menuModel === 'SCHOOL_ATTACHED' &&
      (isAggregateOnlyRole(user?.role) ||
        (isOrgLevelRole(user?.role) &&
          permissions.has('report:approve'))) ? (
        <SchoolFinanceReportPage />
      ) : (
        <FinanceReportsPage />
      )
    ) : (
      apiOnly
    ),
    'data-hub': pageIsReal ? <DataHubPage /> : apiOnly,
    transactions: pageIsReal ? (
      <TransactionsPage />
    ) : (
      apiOnly
    ),
    reconcile: pageIsReal ? <ReconcilePage /> : apiOnly,
    'finance-alerts': pageIsReal ? (
      <FinanceAlertsPage path={path} />
    ) : (
      apiOnly
    ),
    'yard-bookings': <YardBookingsPage />,
    // V5.5 — Quản trị & hội đồng (API-backed only).
    'org-units': pageIsReal ? <OrgUnitsPage school={menuModel === 'SCHOOL_ATTACHED'} /> : apiOnly,
    'school-council': pageIsReal ? <SchoolCouncilPage /> : apiOnly,
    resolutions: pageIsReal ? <ResolutionsPage /> : apiOnly,
    tasks: pageIsReal ? <TasksPage schoolPath={menuModel === 'SCHOOL_ATTACHED' ? path : undefined} /> : apiOnly,
    governance: pageIsReal ? (
      menuModel === 'SCHOOL_ATTACHED' ? <SchoolCenterPage path={path} /> : <GovernancePage />
    ) : (
      apiOnly
    ),
  };
  const current = NAV_GROUPS.find((g) => g.items.some((i) => i[0] === page));
  // Phase 2 — menu resolve sẵn từ BE (contract default + grant
  // dynamics). Khi meta chưa tải: real mode rơi về fixture
  // permittedHtmlNavigation; demo luôn dùng fixture + mirror.
  type NavEntry = {
    id: string;
    label: string;
    icon?: string;
    route: string;
    group: string;
  };
  const navEntries: NavEntry[] | undefined = (() => {
    if (!demoMode && metaMenu) {
      return metaMenu.map((e) => ({
        id: e.id,
        label: e.label,
        icon: e.icon,
        route: e.route,
        group: e.group,
      }));
    }
    const htmlNav =
      !demoMode && htmlMenuForRole(user?.role, menuModel)
        ? permittedHtmlNavigation(user?.role, (route) => pageAccessible(route), menuModel)
        : undefined;
    if (!htmlNav) return undefined;
    const groupOf = new Map<string, string>();
    for (const g of NAV_GROUPS) for (const [id] of g.items) groupOf.set(id, g.title);
    return htmlNav
      .filter((i) => i.routes.length > 0)
      .map((item) => ({
        id: item.id,
        label: item.label,
        route: item.routes.includes(page) ? page : item.routes[0]!,
        group:
          item.routes.map((r) => groupOf.get(r)).find(Boolean) ??
          groupOf.get(item.id) ??
          'Khác',
      }));
  })();
  const activeHtml = navEntries?.find(
    (e) => e.route === page || `pending-${e.id}` === page,
  );
  const title =
    activeHtml?.label ??
    (page === 'workspace'
      ? 'Công việc của tôi'
      : page === 'profile'
        ? 'Tài khoản của tôi'
        : current?.items.find((i) => i[0] === page)?.[1] || 'Phân hệ');
  const groups = NAV_GROUPS.map((g) => ({
    title: g.title,
    items: g.items
      .filter(([id]) => pageAccessible(id))
      .map(([id, label]) => ({
        id,
        label,
        to: path(id),
        icon: navIcons[id] || FileText,
        // Badge cảnh báo cạnh menu — API thật khi trang real; mock
        // count chỉ còn ý nghĩa trong demo mode (không gọi API).
        count:
          id === 'alerts'
            ? realPages(demoMode).has('alerts')
              ? dossierAlertCount
              : alertCount
            : id === 'finance-alerts' && realPages(demoMode).has('finance-alerts')
              ? financeAlertCount
              : undefined,
      })),
  })).filter((g) => g.items.length > 0);
  if (navEntries) {
    // Menu contract của vai trò (BE-resolved) là sidebar chính — item
    // chỉ hiện khi tài khoản vào được ít nhất một route của nó.
    type NavItem = (typeof groups)[number]['items'][number];
    const buckets = new Map<string, NavItem[]>();
    for (const e of navEntries) {
      const navItem: NavItem = {
        id: e.route,
        label: e.label,
        to: path(e.route),
        icon: navIcons[e.icon ?? ''] || navIcons[e.id] || navIcons[e.route] || FileText,
        count: e.id === 'alerts' ? dossierAlertCount : undefined,
      };
      buckets.set(e.group, [...(buckets.get(e.group) ?? []), navItem]);
    }
    const order = [...NAV_GROUPS.map((g) => g.title), 'Khác'];
    groups.splice(
      0,
      groups.length,
      ...order
        .filter((t) => buckets.has(t))
        .map((title) => ({ title, items: buckets.get(title)! })),
    );
  }
const currentGroupTitle =
  groups.find((g) => g.items.some((i) => i.to === path(page)))?.title ??
  current?.title ??
  'Quản trị';
const displayName = user?.full_name || user?.username;
const roleLabel = effectiveRole ? ROLE_LABELS[effectiveRole] : undefined;
// HDSD §2.2 — bản xem thử bắt chọn vai trò trước khi vào.
if (demoMode && !demoRole) {
  const demoRoleIcons: Record<UserRole, LucideIcon> = {
    SYSTEM_ADMIN: ShieldCheck,
    OWNER: Landmark,
    DIRECTOR: Building2,
    TRAINING_DIRECTOR: GraduationCap,
    DOCUMENT_STAFF: FolderOpen,
    ACCOUNTANT: Wallet,
    ADMIN_STAFF: Headset,
    TECHNICIAN: CarFront,
    TEACHER_LEADER: UsersRound,
    INVESTOR: Handshake,
    TEACHER: BookOpen,
    STUDENT: UserRound,
    BOARD_CHAIRMAN: Landmark,
    BOARD_MEMBER: Landmark,
    PRINCIPAL: School,
    VICE_PRINCIPAL: UserCog,
    ACADEMIC_DEPARTMENT: NotebookPen,
    INSPECTION_STAFF: ClipboardCheck,
    ADMISSIONS_STAFF: ClipboardList,
    EXAM_STAFF: Stamp,
  };
  return (
    <div className="ops-role-launchpad">
      <div className="ops-role-launchpad-inner">
        <div>
          <Link to={appRoutes.login} className="ops-login-back mb-0">
            <ArrowLeft size={15} /> Quay lại trang đăng nhập
          </Link>
        </div>
        <header className="ops-command-hero">
          <div>
            <span className="ops-command-hero-eyebrow">
              <i /> SANDBOX · KHÔNG GIAN MÔ PHỎNG
            </span>
            <h1>Trải nghiệm Bàn điều hành DTLX 360</h1>
            <p>
              Chọn một vai trò nghiệp vụ để khám phá giao diện, menu phân quyền và luồng dữ liệu
              minh hoạ độc lập ngay trên trình duyệt — không tác động máy chủ thật.
            </p>
          </div>
          <div className="ops-preview-summary">
            <div>
              <strong>12</strong>
              <span>Vai trò nghiệp vụ</span>
            </div>
            <div>
              <strong>09</strong>
              <span>Bước quy trình</span>
            </div>
          </div>
        </header>
        <div className="ops-role-launchpad-grid">
          {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => {
            const Icon = demoRoleIcons[r] || UserRound;
            return (
              <button
                key={r}
                type="button"
                className="ops-role-card"
                onClick={() => setDemoRole(r)}
              >
                <span className="ops-role-card-icon">
                  <Icon size={21} strokeWidth={1.8} />
                </span>
                <span className="ops-role-card-body">
                  <strong>{ROLE_LABELS[r]}</strong>
                  <small>Mở bàn làm việc mô phỏng</small>
                </span>
                <ArrowRight size={17} className="ops-role-card-arrow" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
// Phase 3-A2 — fail-closed gate: session thật mà catalog quyền BE
// chưa sẵn sàng thì không render nav/page từ mirror.
if (!demoMode && !metaReady.ready) {
  if (metaReady.error) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <div role="alert" className={panel}>
          <h1 className="text-xl font-semibold">Không tải được phân quyền</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Không xác định được quyền truy cập từ máy chủ — trang bị chặn thay
            vì đoán quyền cục bộ. Kiểm tra kết nối rồi thử lại.
          </p>
          <Button
            className="mt-4"
            variant="outline"
            onClick={() => window.location.reload()}
          >
            Tải lại trang
          </Button>
        </div>
      </div>
    );
  }
  return <Loading label="Đang tải phân quyền..." />;
}
if (!demoMode && menuModel === 'SCHOOL_ATTACHED' && page === 'resolutions' && pageAccessible('school-council'))
  return <Navigate to={path('school-council')} replace />;
if (!demoMode && page === 'workspace' && homePage !== 'workspace')
  return <Navigate to={path(homePage)} replace />;
if (!demoMode && page === 'workspace')
  return <EmptyState title="Tài khoản chưa có chức năng được cấp quyền" />;
return (
  <>
    <AdminShell
      groups={groups}
      showPublicLink={false}
      preserveMenuOrder={!!navEntries}
      home={path(homePage)}
      title={title}
      group={currentGroupTitle}
      preview={demoMode}
      identity={{ name: demoMode ? 'Khách xem thử' : displayName || 'Tài khoản', role: roleLabel || 'Người dùng' }}
      actions={
        <>
          {demoMode && (
            <>
              <Button variant="outline" onClick={() => setSampleOpen(true)}>
                <Plus size={15} />
                <span className="hidden sm:inline">Nạp dữ liệu mẫu</span>
                <span className="sm:hidden">Mẫu</span>
              </Button>
              <Button variant="outline" onClick={() => setResetOpen(true)}>
                <History size={15} />
                Đặt lại
              </Button>
            </>
          )}
          {demoMode && (
            <Button
              variant="outline"
              onClick={() => setDemoRole(null)}
              title="Đổi vai trò xem thử"
            >
              Đổi vai trò
            </Button>
          )}
          <span
            className="ops-user-chip hidden sm:inline-flex"
            title={roleLabel || undefined}
          >
            <span className="ops-user-chip-avatar" aria-hidden="true">
              {(demoMode ? 'KT' : displayName || 'TK')
                .trim()
                .split(/\s+/)
                .slice(-2)
                .map((p) => p[0]?.toUpperCase() ?? '')
                .join('') || 'AD'}
            </span>
            <span className="ops-user-chip-text">
              {demoMode
                ? `Khách xem thử${roleLabel ? ` · ${roleLabel}` : ''}`
                : displayName
                  ? `${displayName}${roleLabel ? ` · ${roleLabel}` : ''}`
                  : 'Tài khoản'}
            </span>
          </span>
          <Button
            variant="outline"
            aria-label={demoMode ? 'Thoát xem thử' : 'Đăng xuất'}
            disabled={mutation.isPending}
            onClick={async () => {
              if (demoMode) {
                await reset();
                navigate(appRoutes.login, { replace: true });
              } else await logout();
            }}
          >
            <LogOut size={16} />
            <span className="hidden sm:inline">{demoMode ? 'Thoát xem thử' : 'Đăng xuất'}</span>
          </Button>
        </>
      }
    >
      {!demoMode && orgModel !== menuModel && (
        <div role="alert" className="ops-demo-note">
          <Info size={16} />
          <span>
            Menu hiển thị theo vai trò ({ORG_MODEL_LABELS[menuModel] ?? menuModel}), nhưng Backend đang chạy{' '}
            <strong>{ORG_MODEL_LABELS[orgModel] ?? orgModel}</strong>. Duyệt chi, chuyển bước và quyền thực tế vẫn theo
            Backend; chưa nghiệm thu nghiệp vụ khác mô hình.
          </span>
        </div>
      )}
      {demoMode && page !== 'profile' && !pageIsReal && (
        <div className="ops-demo-note">
          <Info size={16} />
          <span>
            <strong>Chế độ dữ liệu mô phỏng.</strong> Màn hình này sử dụng dữ liệu mẫu lưu tạm trên
            trình duyệt (không tác động máy chủ thật) và sẽ được xoá sạch khi bấm Đặt lại hoặc đổi vai trò.
          </span>
        </div>
      )}
      {query.isPending ? (
        <p role="status" className="p-6 text-sm">
          Đang tải dữ liệu...
        </p>
      ) : query.isError ? (
        <div role="alert" className={panel}>
          <p>Không tải được dữ liệu.</p>
          <Button onClick={() => query.refetch()}>Thử lại</Button>
        </div>
      ) : !pageAllowed ? (
        <div role="alert" className={panel}>
          <h1 className="text-xl font-semibold">Không có quyền truy cập</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Tài khoản {displayName ? `(${displayName}) ` : ''}không được cấp quyền cho phân hệ này
            {roleLabel ? ` — vai trò ${roleLabel}` : ''}.
          </p>
          <Button asChild className="mt-4" variant="outline">
            <Link to={path(homePage)}>Về trang chính</Link>
          </Button>
        </div>
      ) : pendingModule ? (
        <section className={panel}>
          <h1 className="text-xl font-semibold">{activeHtml?.label ?? title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Chức năng hiện chưa khả dụng đối với tài khoản của bạn.
          </p>

          {pendingModule === 'approvals' && pageAccessible('expenses') && (
            <Button asChild className="mt-4" variant="outline"><Link to={path('expenses')}>Mở hóa đơn và duyệt chi hiện có</Link></Button>
          )}
          {pendingModule === 'reports' && pageAccessible('finance') && (
            <Button asChild className="mt-4" variant="outline"><Link to={path('finance')}>Mở báo cáo tài chính hiện có</Link></Button>
          )}
          {pendingModule === 'imports' && (
            <div className="mt-4 flex flex-wrap gap-2">
              {([['vehicles', 'Nhập xe'], ['courses', 'Nhập dữ liệu đào tạo'], ['violations', 'Nhập C08']] as const)
                .filter(([id]) => pageAccessible(id))
                .map(([id, label]) => <Button asChild key={id} variant="outline"><Link to={path(id)}>{label}</Link></Button>)}
            </div>
          )}
        </section>
      ) : (
        <>
          {demoMode && page === 'exams' && (
            <RelatedLinks
              path={path}
              items={[
                { page: 'candidates', title: 'Thí sinh, lệ phí và thi lại' },
                { page: 'yard-bookings', title: 'Giờ tập sân' },
              ].filter((item) => pageAccessible(item.page))}
            />
          )}{' '}
          {page === 'graduation' && (
            <RelatedLinks
              path={path}
              items={[
                { page: 'graduation-sessions', title: 'Kỳ xét tốt nghiệp' },
                { page: 'graduation-results', title: 'Kết quả tốt nghiệp' },
              ].filter((item) => pageAccessible(item.page))}
            />
          )}{' '}
          {module && !pageIsReal ? (
            page === 'accounts' ? (
              <AccountsPage key={page} module={module} />
            ) : page === 'report1' ? (
              <ReportOnePage key={page} module={module} />
            ) : page === 'certificates' ? (
              <CertificatePage key={page} module={module} />
            ) : ['report2', 'graduation-results', 'candidates'].includes(page) ? (
              <BatchWorkflowPage key={page} module={module} />
            ) : (
              <RecordPage key={page} module={module} />
            )
          ) : (
            <Suspense fallback={<Loading />}>
              {views[page] || <EmptyState title="Không tìm thấy phân hệ" />}
            </Suspense>
          )}
        </>
      )}
    </AdminShell>
    <ConfirmDialog
      className="ops-record-dialog"
      open={resetOpen}
      onOpenChange={setResetOpen}
      title="Đặt lại bản xem thử?"
      description="Toàn bộ dữ liệu giả lập trong phiên sẽ bị xoá."
      pending={mutation.isPending}
      onConfirm={() => {
        void reset();
      }}
    />
    <ConfirmDialog
      className="ops-record-dialog"
      open={sampleOpen}
      onOpenChange={setSampleOpen}
      title="Nạp dữ liệu minh hoạ?"
      description="Dữ liệu thử nghiệm hiện tại sẽ được thay bằng bộ hồ sơ mẫu hư cấu có liên kết. Không dùng thông tin thật."
      pending={mutation.isPending}
      onConfirm={() => {
        void reset(true);
      }}
    />
  </>
);
}
