import { lazy, Suspense, useEffect, useState } from 'react';
import { useOrgModel, ORG_MODEL_LABELS } from '@/auth/org-meta';
import {
  AlertTriangle,
  FileText,
  History,
  Info,
  Plus,
  LogOut,
} from 'lucide-react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Dropdown } from '@/components/ui/premium-controls';
import { Input } from '@/components/ui/input';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import {
  canAccessUserPage,
  defaultHomePathForRole,
  resolveAdminHomePage,
  hasPermission,
  isAggregateOnlyRole,
  isReadOnlyRole,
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
import { previewQueueCounts } from '@/components/features/role-preview/preview-fixtures';
import { useLiveSidebarCounts } from './use-sidebar-counts';
import { realPages } from '@/lib/real-pages';
import { cn } from '@/lib/utils';
import { findPreviewPage, isPreviewRole } from '@/components/features/role-preview/role-preview-model';
import { useTrainingSnapshot, useTrainingActions, useTrainingQuery } from './use-training';
import { PreviewAuditList } from './PreviewAuditList';
import {
  AccountsPage,
  ReportOnePage,
  RelatedLinks,
  BatchWorkflowPage,
  CertificatePage,
} from './OperationsViews';
const RolePreviewScreen = lazy(() => import('@/components/features/role-preview/RolePreviewScreen'));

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
import { MODULES, NAV_GROUPS, PAGE_MODULE_KEYS, RESOLUTIONS_MODULE } from './modules';
import {
  allocationForCourse,
  daysLeft,
  getAlerts,
  investorPoints,
  isPracticeTeacher,
  quotaFactor,
  trainingReady,
  HANG,
  DEFAULT_PROGRAM,
  localDate,
} from './domain';
import RecordPage from './RecordPage';
import { AdminShell } from '@/components/layout/AdminShell';
import { RoleChip } from '@/components/layout/RoleChip';
import { adminNavigationIcons as navIcons } from '@/components/layout/admin-navigation';
import { adminPagePath, appRoutes } from '@/configs/app-routes';
import { customerMenuModel, customerRolesForModel, htmlMenuForRole, permittedHtmlNavigation } from '@/configs/html-fidelity';
import { useLogout } from '@/hooks/use-auth';
import { useAuthStore } from '@/stores/auth';
import { usePreviewStore } from './preview-store';
import { appConfig } from '@/configs/base';
import { RolePicker } from '@/components/features/role-preview/RolePicker';
import { demoPeople, demoPersonPage, isDemoPersonRole } from '@/components/features/role-preview/role-picker-model';
import { DemoPersonPortal } from './DemoPersonPortal';
import { CenterFlowOverview } from '@/components/features/admin/dashboard/CenterFlowOverview';
import { groupMenuItems } from '@/components/layout/admin-navigation';
type PageLink = (page: string) => string;
const panel = 'rounded-lg border bg-card p-4 sm:p-5';

function Overview({ path, pageAccessible, aggregate }: {
  path: PageLink;
  pageAccessible: (page: string) => boolean;
  aggregate: boolean;
}) {
  const { records, settings } = useTrainingSnapshot();
  const today = localDate();
  const permits = records.vehicles.map((v) => ({ vehicle: v, days: daysLeft(v.values.permitExpiry, today) }));
  const investors = new Set(records.investors.map((investor) => investor.id));
  const validVehicles = new Set(permits
    .filter(({ days, vehicle }) => days != null && days >= 0 && investors.has(vehicle.values.investor))
    .map(({ vehicle }) => vehicle.id));
  const active = records.teachers.filter((t) => t.values.status === 'Đang dạy');
  const classCounts = new Map<string, number>();
  for (const { values } of active) {
    if (!validVehicles.has(values.vehicle) || !isPracticeTeacher(values, today)) continue;
    const key = values.hang?.trim().toUpperCase() ?? '';
    const licenseClass = key === 'B TỰ ĐỘNG' ? 'B tự động' : key;
    classCounts.set(licenseClass, (classCounts.get(licenseClass) ?? 0) + 1);
  }
  const byClass = [...classCounts].map(([license_class, instructors]) => {
    const coefficient = Math.round(quotaFactor(license_class, settings.factors) * 100) / 100;
    return { license_class, instructors, coefficient, flow_value: instructors * coefficient };
  });
  const trainingCourses = new Set(records.courses.filter((c) => c.values.status === 'Đang học').map((c) => c.id));
  const tasks = getAlerts(aggregate ? { ...records, students: [] } : records, today, settings.warningDays)
    .filter(({ page }) => pageAccessible(page))
    .map(({ label, detail, level, page }, index) => ({ key: `${page}-${index}`, title: label, sub: detail, level, page }));

  return (
    <CenterFlowOverview
      path={path}
      canAllocation={pageAccessible('allocation')}
      vehiclesTotal={records.vehicles.length}
      instructorsActive={active.length}
      tasks={tasks}
      flow={{
        vehicles_rented: records.vehicles.filter((v) => v.values.source === 'Hợp đồng').length,
        vehicles_owned: records.vehicles.filter((v) => v.values.source === 'Chính chủ').length,
        vehicles_permit_expired: permits.filter(({ days }) => days != null && days < 0).length,
        vehicles_permit_expiring: permits.filter(({ days }) => days != null && days >= 0 && days <= settings.warningDays).length,
        expiry_warn_days: settings.warningDays,
        instructors_official: active.filter((t) => t.values.employment === 'Biên chế').length,
        instructors_part_time: active.filter((t) => t.values.employment === 'Thỉnh giảng').length,
        instructors_contract: active.filter((t) => t.values.employment === 'Hợp đồng').length,
        flow_value: byClass.reduce((sum, row) => sum + row.flow_value, 0),
        in_training: records.students.filter((s) => trainingCourses.has(s.values.course)).length,
        allowed: settings.allowed,
        by_class: byClass,
        by_investor: records.investors.map((i) => ({
          investor_id: i.id,
          full_name: i.values.name,
          points_value: investorPoints(records, i.id, today, settings.factors),
        })),
      }}
    />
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
                  a.level === 'bad' ? 'text-destructive' : 'text-warning',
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
export function DemoAllocation({ permissions }: { permissions: ReadonlySet<string> }) {
  const { records, settings, allocations } = useTrainingSnapshot();
  const mutation = useTrainingActions();
  const [courseId, setCourseId] = useState('');
  const [confirm, setConfirm] = useState(false);
  const course = records.courses.find((c) => c.id === courseId);
  const locked = allocations[courseId];
  const rows = course
    ? allocationForCourse(records, course, allocations, localDate(), settings.factors)
    : [];
  const remaining = Number(course?.values.capacity) - rows.reduce((sum, row) => sum + row.granted, 0);
  return (
    <div className="space-y-4">
      <header className="ops-page-heading">
        <div>
          <h1>Phân bổ lưu lượng</h1>
          <p>
            Tính điểm theo giáo viên thực hành và xe còn hạn. Chốt phân bổ để chuyển phần lẻ.
          </p>
        </div>
        {hasPermission(permissions, 'quota:lock') && <Button
          disabled={!course || !!locked || !rows.some((r) => r.points > 0) || mutation.isPending}
          onClick={() => setConfirm(true)}
        >
          {locked ? 'Đã chốt' : 'Chốt phân bổ'}
        </Button>}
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
            {remaining > 0 && <span>Số suất chưa chia <b>{remaining}</b></span>}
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
        Kết quả phân bổ chỉ áp dụng trong bản xem thử.
      </p>
      <ConfirmDialog
        className="ops-record-dialog"
        open={confirm && hasPermission(permissions, 'quota:lock')}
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
const DemoCourseWorkflow = lazy(() =>
  import('@/components/features/training/DemoCourseWorkflow').then((m) => ({ default: m.DemoCourseWorkflow })),
);
function Graduation() {
  const records = useTrainingSnapshot().records;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Xét tốt nghiệp</h1>
      <p className="text-sm text-muted-foreground">
        Đối chiếu tiến độ lý thuyết, cabin, km DAT, giờ ban đêm và số tự động. Kết quả tốt nghiệp được xác nhận riêng.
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
                    className={cn('p-3 font-medium', ready ? 'text-success' : 'text-warning')}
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
          <p role="status" className="text-sm text-success">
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
          Khôi phục bộ hồ sơ minh họa trong bản xem thử trên trình duyệt này.
        </p>
        <Button variant="outline" onClick={() => setRestoreOpen(true)}>
          Khôi phục dữ liệu minh hoạ
        </Button>
        <ConfirmDialog
          className="ops-record-dialog"
          open={restoreOpen}
          onOpenChange={setRestoreOpen}
          title="Khôi phục dữ liệu minh hoạ?"
          description="Bộ hồ sơ mẫu sẽ thay thế dữ liệu đã nhập trong bản xem thử trên trình duyệt này."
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
        <h2 className="font-semibold">Chương trình đào tạo</h2>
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
  const mutation = useTrainingActions();
  const important = audit.filter((a) => a.important && !a.reviewedAt);
  const restore = async (auditId: string) => {
    try {
      await mutation.mutateAsync({ type: 'restore', auditId });
      toast.success('Đã khôi phục bản ghi');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể khôi phục.');
    }
  };
  const markReviewed = async () => {
    if (!important.length) return;
    await mutation.mutateAsync({ type: 'reviewAudit', ids: important.map((a) => a.id) });
    toast.success('Đã đánh dấu đã xem');
  };
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Nhật ký hoạt động</h1>
      <p className="text-sm text-muted-foreground">
        Nhật ký chỉ ghi các thao tác trong bản xem thử và giữ nguyên khi đổi vai trò.
      </p>
      {important.length > 0 && (
        <section className={panel + ' space-y-2'}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Thay đổi quan trọng gần đây</h2>
            <span className="ops-status muted">{important.length} chưa xem</span>
            <Button variant="outline" size="sm" onClick={() => void markReviewed()}>
              Đã xem
            </Button>
          </div>
          <PreviewAuditList entries={important.slice(0, 3)} />
        </section>
      )}
      <div className={panel}>
        <PreviewAuditList entries={audit} onRestore={restore} />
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
  const storedDemoPerson = usePreviewStore((s) => s.demoPerson);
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
  const deploymentModel = useOrgModel(!demoMode);
  const orgModel = demoMode ? appConfig.demoOrgModel : deploymentModel;
  const demoPersonRole = demoMode && isDemoPersonRole(demoRole) ? demoRole : null;
  const demoPerson = demoPersonRole && storedDemoPerson?.role === demoPersonRole
    ? demoPeople(records, demoPersonRole).find(({ id }) => id === storedDemoPerson.id)
    : undefined;
  const effectiveRole = demoMode ? demoRole : user?.role;
  const menuModel = customerMenuModel(effectiveRole ?? undefined, orgModel);
  const effectivePerms = demoMode
    ? resolvePermissions(demoRole ?? undefined, [])
    : permissions;
  const pageAccessible = (id: string) =>
    (id !== 'alerts' || !isReadOnlyRole(effectiveRole)) && (
    !demoMode
      ? // Phase 2+A2 — accessible_routes từ BE là nguồn duy nhất khi
        // meta đã tải; mirror fallback (qua canAccessUserPage →
        // fail-closed cho session thật) trong lúc meta đang fetch.
        (metaAccessible ?? null)
        ? metaAccessible!.has(id)
        : canAccessUserPage(user, id, permissions, menuModel)
      : id !== 'workspace' && routeAccessibleForRole(effectiveRole, effectivePerms, id)
    );
  const homePage = demoPersonRole
    ? demoPersonPage(demoPersonRole)
    : demoMode
      ? defaultHomePathForRole(effectiveRole ?? undefined, menuModel).slice(1)
      : (metaHome ?? resolveAdminHomePage(user, permissions, menuModel));
  // Overview is a real customer menu item for school staff, not a home alias.
  const page = demoMode && !paramPage && !pageSlug ? homePage : routePage;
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
  const demoDenied = demoMode && !!demoRole && !pageAllowed && page !== homePage;
  useEffect(() => {
    if (demoDenied) {
      toast.info('Bạn không có quyền truy cập trang này.', { id: 'workspace-access-denied' });
    }
  }, [demoDenied, page]);
  // Phase-2 API-backed screens replace the mock views outside demo mode.
  const pageIsReal = realPages(demoMode).has(page);
  const apiOnly = (
    <EmptyState title="Chưa có dữ liệu" />
  );
  const views: Record<string, React.ReactNode> = {
    overview: pageIsReal
      ? <OverviewPage path={path} pageAccessible={pageAccessible} />
      : <Overview path={path} pageAccessible={pageAccessible} aggregate={isAggregateOnlyRole(effectiveRole)} />,
    alerts: pageIsReal ? <AlertsPage /> : <Alerts path={path} />,
    allocation: pageIsReal ? <AllocationPage /> : <DemoAllocation permissions={effectivePerms} />,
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
      <DemoCourseWorkflow canOpenStudents={pageAccessible('students') && !isAggregateOnlyRole(effectiveRole)} />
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
      return metaMenu.filter((e) => e.route !== 'alerts' || !isReadOnlyRole(effectiveRole)).map((e) => ({
        id: e.id,
        label: e.label,
        icon: e.icon,
        route: e.route,
        group: e.group,
      }));
    }
    const htmlNav =
      htmlMenuForRole(effectiveRole ?? undefined, menuModel)
        ? permittedHtmlNavigation(effectiveRole ?? undefined, (route) => pageAccessible(route), menuModel)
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
          (item.id === 'school-board-finance' ? 'Tài chính' : undefined) ??
          item.routes.map((r) => groupOf.get(r)).find(Boolean) ??
          groupOf.get(item.id) ??
          'Khác',
      }));
  })();
  const listed = (route: string) => navEntries
    ? navEntries.some((entry) => entry.route === route)
    : pageAccessible(route);
  const liveCounts = useLiveSidebarCounts({
    enabled: !demoMode && metaReady.ready,
    user,
    permissions,
    listed,
  });
  const demoAlerts = demoMode ? getAlerts(records, localDate(), settings.warningDays) : [];
  const demoGroupVehicles = demoPerson?.role === 'INVESTOR'
    ? records.vehicles.filter((vehicle) => vehicle.values.investor === demoPerson.id)
    : [];
  const demoVehicleIds = new Set(demoGroupVehicles.map(({ id }) => id));
  const demoCounts = {
    overview: isAggregateOnlyRole(effectiveRole)
      ? demoAlerts.filter((alert) => alert.page !== 'students').length
      : demoAlerts.length,
    'my-group': demoMode && demoPerson?.role === 'INVESTOR'
      ? getAlerts({
          ...records,
          vehicles: demoGroupVehicles,
          teachers: records.teachers.filter((teacher) => demoVehicleIds.has(teacher.values.vehicle)),
          students: records.students.filter((student) => student.values.investor === demoPerson.id),
        }, localDate(), settings.warningDays).length
      : 0,
    alerts: demoAlerts.filter((alert) => alert.page === 'students' && alert.level === 'bad').length,
    'online-admissions': previewQueueCounts.admissions,
    vouchers: effectiveRole === 'BOARD_CHAIRMAN' || effectiveRole === 'BOARD_MEMBER'
      ? 0
      : previewQueueCounts.approvals,
    'finance-alerts': previewQueueCounts.approvals,
  };
  const counts: Record<string, number> = demoMode ? demoCounts : liveCounts;
  const countFor = (route: string, id = route) => {
    if (id === 'approvals') return counts.vouchers;
    if (id === 'school-admissions') return counts['online-admissions'];
    if (route === 'my-center') return counts.overview;
    return counts[route];
  };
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
        count: countFor(id),
      })),
  })).filter((g) => g.items.length > 0);
  if (navEntries && menuModel === 'SCHOOL_ATTACHED') {
    const ordered = groupMenuItems(navEntries, (entry) => ({
      id: entry.route,
      label: entry.label,
      to: path(entry.route),
      icon: navIcons[entry.icon ?? ''] || navIcons[entry.id] || navIcons[entry.route] || FileText,
      count: countFor(entry.route, entry.id),
    }));
    groups.splice(0, groups.length, ...ordered);
  } else if (navEntries) {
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
        count: countFor(e.route, e.id),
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
const displayName = demoMode ? demoPerson?.name : user?.full_name || user?.username;
const roleLabel = effectiveRole ? ROLE_LABELS[effectiveRole] : undefined;
// HDSD §2.2 — bản xem thử bắt chọn vai trò trước khi vào.
const sampleDialog = (
  <ConfirmDialog
    className="ops-record-dialog"
    open={sampleOpen}
    onOpenChange={setSampleOpen}
    title="Nạp dữ liệu minh hoạ?"
    description="Bộ hồ sơ mẫu sẽ thay thế dữ liệu hiện có trong bản xem thử."
    pending={mutation.isPending}
    onConfirm={() => {
      void reset(true);
    }}
  />
);
if (demoMode && (!demoRole || !customerRolesForModel(orgModel).includes(demoRole) || (demoPersonRole && !demoPerson))) {
  return (
    <>
      <RolePicker
        model={orgModel}
        records={records}
        onSample={() => setSampleOpen(true)}
        onExit={() => {
          setDemoRole(null);
          navigate(appRoutes.login, { replace: true });
        }}
        onEnter={(role, person) => {
          setDemoRole(role, person);
          const home = person
            ? demoPersonPage(person.role)
            : defaultHomePathForRole(role, customerMenuModel(role, orgModel)).slice(1);
          navigate(path(home), { replace: true });
        }}
      />
      {sampleDialog}
    </>
  );
}
// Phase 3-A2 — fail-closed gate: session thật mà catalog quyền BE
// chưa sẵn sàng thì không render nav/page từ mirror.
if (!demoMode && !metaReady.ready) {
  if (metaReady.error) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <div role="alert" className={panel}>
          <h1 className="text-xl font-semibold">Không tải được quyền truy cập</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Vui lòng kiểm tra kết nối rồi tải lại trang.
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
if (demoDenied && pageAccessible(homePage)) return <Navigate to={path(homePage)} replace />;
const previewRole = demoRole && isPreviewRole(demoRole) ? demoRole : undefined;
const previewPage = demoMode && previewRole && views[page] === apiOnly && activeHtml
  ? findPreviewPage(previewRole, activeHtml.id, menuModel)
  : undefined;
// Chỉ chuyển khi trang chủ thật sự vào được — tránh vòng lặp với
// AuthGuard khi home (BE/mirror) không nằm trong accessible routes.
if (!demoMode && page === 'workspace' && homePage !== 'workspace' && pageAccessible(homePage))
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
      actions={
        <>
          <RoleChip role={effectiveRole} label={roleLabel || 'Người dùng'} name={displayName} />
          {demoMode && (
            <Button
              variant="outline"
              onClick={() => {
                setDemoRole(null);
                navigate(appRoutes.demo, { replace: true });
              }}
            >
              Đổi vai trò
            </Button>
          )}
          {demoMode && (
            <Dropdown label="Dữ liệu xem thử" items={[
              { label: 'Nạp dữ liệu mẫu', icon: <Plus size={15} />, onSelect: () => setSampleOpen(true) },
              { label: 'Đặt lại', icon: <History size={15} />, onSelect: () => setResetOpen(true) },
            ]} />
          )}
        </>
      }
      signOut={
        <Button
          variant="outline"
          aria-label="Đăng xuất"
          disabled={mutation.isPending}
          onClick={async () => {
            if (demoMode) {
              await reset();
              setDemoRole(null);
              navigate(appRoutes.login, { replace: true });
            } else await logout();
          }}
        >
          <LogOut size={16} />
          <span className="hidden sm:inline">Đăng xuất</span>
        </Button>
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
          {demoPerson && page === demoPersonPage(demoPerson.role) ? (
            <DemoPersonPortal person={demoPerson} records={records} />
          ) : demoMode && (page === 'school-council' || page === 'resolutions') ? (
            <RecordPage key={page} module={RESOLUTIONS_MODULE} readOnly
              canCreate={hasPermission(effectivePerms, 'resolution:manage')}
              canEdit={hasPermission(effectivePerms, 'resolution:manage')} />
          ) : module && !pageIsReal ? (
            page === 'accounts' ? (
              <AccountsPage key={page} module={module} />
            ) : page === 'report1' ? (
              <ReportOnePage key={page} module={module} />
            ) : page === 'certificates' ? (
              <CertificatePage key={page} module={module} />
            ) : ['report2', 'graduation-results', 'candidates'].includes(page) ? (
              <BatchWorkflowPage key={page} module={module} />
            ) : (
              <RecordPage key={page} module={module} readOnly={isReadOnlyRole(effectiveRole)} />
            )
          ) : (
            <Suspense fallback={<Loading />}>
              {previewPage && previewRole
                ? <RolePreviewScreen key={page} role={previewRole} page={previewPage} model={menuModel} />
                : views[page] || <EmptyState title="Không tìm thấy phân hệ" />}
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
      description="Toàn bộ dữ liệu đã nhập trong bản xem thử sẽ bị xoá."
      pending={mutation.isPending}
      onConfirm={() => {
        void reset();
      }}
    />
    {sampleDialog}
  </>
);
}
