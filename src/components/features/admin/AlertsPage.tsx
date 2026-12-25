import ImportDataButton from './ImportDataDialog';
import { ViolationsPage, useViolations } from './operations/violations/ViolationsPage';
import { useSearchParams } from 'react-router-dom';
import { useState } from 'react';
import { AlertTriangle, ArrowRight, CircleCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/premium-controls';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { adminPagePath } from '@/configs/app-routes';
import { getErrorMessage } from '@/utils/error';
import { cn } from '@/lib/utils';
import { useGetResourceAlerts, useListStudentAlerts } from '@/api/endpoints/alerts/alerts';
import { useAlerts as useGovernanceAlerts } from '@/api/endpoints/governance/governance';
import type { Alerts200 } from '@/api/models';
import type { UseQueryResult } from '@tanstack/react-query';
import { useListCourses } from '@/api/endpoints/courses/courses';
import { workflowStepLabel } from '@/lib/workflow-steps';
import { hasPermission, isAggregateOnlyRole } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import type { AlertItem, InstructorAlert, MaintenanceAlert, VehicleAlert } from '@/api/models';
import { detailLabel, MISSING_FIELD_LABELS, STUDENT_ALERT_LABELS, VEHICLE_ALERT_LABELS } from '@/components/features/admin/alerts-labels';
import { MetricCard } from './MetricCard';
import { StatusBadge } from './common';
import { fmtDate, formatPlate } from './format';

const panel = 'rounded-lg border bg-card p-4 sm:p-5';

const ALERT_TYPE_LABELS = VEHICLE_ALERT_LABELS;

function ExpiryBadge({ daysLeft }: { daysLeft?: number }) {
  const d = daysLeft ?? 0;
  if (d < 0) return <StatusBadge label={`Đã hết hạn ${-d} ngày`} tone="bad" />;
  if (d === 0) return <StatusBadge label="Hết hạn hôm nay" tone="bad" />;
  return <StatusBadge label={`Còn ${d} ngày`} tone="warn" />;
}

function VehicleAlertRow({ alert }: { alert: VehicleAlert }) {
  return (
    <Link
      to={adminPagePath('vehicles')}
      className="flex items-center justify-between gap-3 border-b px-1 py-3 transition-colors hover:bg-muted/40 last:border-none"
    >
      <div className="flex min-w-0 items-start gap-3">
        <AlertTriangle
          className={cn(
            'mt-0.5 h-5 w-5 shrink-0',
            (alert.days_left ?? 0) < 0 ? 'text-destructive' : 'text-warning',
          )}
        />
        <div className="min-w-0">
          <p className="font-semibold text-foreground">
            Xe {formatPlate(alert.plate_number)} — {ALERT_TYPE_LABELS[alert.alert_type ?? ''] ?? alert.alert_type}
          </p>
          <p className="text-xs text-muted-foreground">Hết hạn {fmtDate(alert.expires_at)}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <ExpiryBadge daysLeft={alert.days_left} />
        <ArrowRight className="h-4 w-4 text-muted-foreground" />
      </div>
    </Link>
  );
}

const MAINT_ALERT_STATE_LABELS: Record<string, string> = {
  DUE_SOON: 'Sắp đến hạn',
  DUE: 'Đến hạn',
  OVERDUE: 'Quá hạn',
};

// V5.4 CN-F03 §8 — xe sắp/quá hạn bảo dưỡng theo km; click mở trang
// bảo dưỡng (state do BE tính).
function MaintenanceAlertRow({ alert }: { alert: MaintenanceAlert }) {
  const overdue = (alert.remaining_km ?? 0) < 0;
  return (
    <Link
      to={adminPagePath('maintenance')}
      className="flex items-center justify-between gap-3 border-b px-1 py-3 transition-colors hover:bg-muted/40 last:border-none"
    >
      <div className="flex min-w-0 items-start gap-3">
        <AlertTriangle
          className={cn(
            'mt-0.5 h-5 w-5 shrink-0',
            overdue ? 'text-destructive' : 'text-warning',
          )}
        />
        <div className="min-w-0">
          <p className="font-semibold text-foreground">
            Xe {formatPlate(alert.plate_number)} —{' '}
            {MAINT_ALERT_STATE_LABELS[alert.state ?? ''] ?? alert.state}
          </p>
          <p className="text-xs text-muted-foreground">
            {overdue
              ? `Quá hạn ${Math.abs(alert.remaining_km ?? 0).toLocaleString('vi-VN')} km`
              : `Còn ${(alert.remaining_km ?? 0).toLocaleString('vi-VN')} km`}{' '}
            · đến hạn ở {(alert.due_km ?? 0).toLocaleString('vi-VN')} km
          </p>
        </div>
      </div>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

function InstructorAlertRow({ alert }: { alert: InstructorAlert }) {
  return (
    <Link
      to={adminPagePath('teachers')}
      className="flex items-center justify-between gap-3 border-b px-1 py-3 transition-colors hover:bg-muted/40 last:border-none"
    >
      <div className="flex min-w-0 items-start gap-3">
        <AlertTriangle
          className={cn(
            'mt-0.5 h-5 w-5 shrink-0',
            (alert.days_left ?? 0) < 0 ? 'text-destructive' : 'text-warning',
          )}
        />
        <div className="min-w-0">
          <p className="font-semibold text-foreground">
            GV {alert.code} — {alert.full_name}: chứng chỉ sư phạm
          </p>
          <p className="text-xs text-muted-foreground">Hết hạn {fmtDate(alert.expires_at)}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <ExpiryBadge daysLeft={alert.days_left} />
        <ArrowRight className="h-4 w-4 text-muted-foreground" />
      </div>
    </Link>
  );
}

/**
 * GET /api/v1/alerts/resources — cảnh báo hết hạn giấy tờ xe + chứng chỉ GV.
 * Ngưỡng cảnh báo lấy từ alerts.config (settings) phía BE; OWNER (AggregateOnly)
 * chỉ nhận counts, không có danh sách PII.
 */
export default function AlertsPage() {
  const perms = useAuthStore((s) => s.permissions);
  const role = useAuthStore((s) => s.user?.role);
  const canList = perms.has('student:read') && !isAggregateOnlyRole(role);
  const violations = useViolations(canList);
  if (!perms.has('alert:read')) return canList ? (
    <section className="space-y-4">
      <h1>Cảnh báo hồ sơ</h1>
      <h2>Vi phạm ({violations.q.data?.meta?.total ?? '…'})</h2>
      <ViolationsPage {...violations} />
    </section>
  ) : null;
  return <AlertsWithGroups violations={canList ? violations : undefined} />;
}

type AlertProps = { violations?: ReturnType<typeof useViolations> };
const C08 = 'c08_violations';

function AlertsWithGroups({ violations }: AlertProps) {
  const [params] = useSearchParams();
  const [tab, setTab] = useState<'resources' | 'students' | 'governance'>(params.get('group') === C08 ? 'students' : 'resources');
  const query = useGetResourceAlerts();
  const studentQuery = useListStudentAlerts();
  // V5.5 CN-B06 §15 — tab cảnh báo quản trị chỉ mở khi có quyền đọc
  // nghị quyết/công việc (BE cũng tự scope nội dung).
  const perms = useAuthStore((s) => s.permissions);
  const canGov =
    hasPermission(perms, 'resolution:read') ||
    hasPermission(perms, 'task:read') ||
    hasPermission(perms, 'task:update');
  const govQuery = useGovernanceAlerts({ query: { enabled: canGov } });
  const govCounts = (govQuery.data?.data?.counts ?? {}) as Record<string, number>;
  const govTotal = Object.values(govCounts).reduce((acc, n) => acc + (n ?? 0), 0);
  const data = query.data?.data;
  const counts = data?.counts ?? {};
  const vehicles = data?.vehicles;
  const instructors = data?.instructors;
  const maintenance = data?.maintenance;
  const hasDetails =
    vehicles !== undefined ||
    instructors !== undefined ||
    maintenance !== undefined;
  const total = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);
  const studentTotal = Object.entries(studentQuery.data?.data?.summary ?? {}).reduce(
    (a, [key, n]) => a + ((violations && key === C08 ? violations.q.data?.meta?.total : n) ?? 0), 0,
  );

  return (
    <section className="space-y-4">
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">Cảnh báo hồ sơ</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Theo dõi hạn giấy tờ phương tiện, chứng chỉ giáo viên và cảnh báo hồ sơ/tiến độ học viên cần xử lý.
          </p>
        </div>
        {!violations && <ImportDataButton kind="c08" label="Nhập danh sách vi phạm" />}
      </header>

      <Tabs
        label="Phân loại cảnh báo"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'resources', label: `Phương tiện & Giáo viên (${total})` },
          { value: 'students', label: `Cảnh báo học viên (${studentTotal})` },
          ...(canGov
            ? [{ value: 'governance' as const, label: `Quản trị (${govTotal})` }]
            : []),
        ]}
      />

      {tab === 'resources' && (
        <>
          {query.isPending && <Loading label="Đang tải cảnh báo..." />}
          {query.isError && (
            <div role="alert" className={`${panel} flex items-center justify-between`}>
              <p className="text-sm text-destructive">{getErrorMessage(query.error)}</p>
              <Button variant="outline" onClick={() => query.refetch()}>
                Thử lại
              </Button>
            </div>
          )}

          {data && (
            <>
              <div className="ops-metric-grid ops-metric-grid-5">
                {[
                  ['permit', 'GP tập lái'],
                  ['inspection', 'Đăng kiểm'],
                  ['insurance', 'Bảo hiểm'],
                  ['rental', 'HĐ thuê'],
                ].map(([type, label]) => {
                  const count = counts[`vehicle_${type}`] ?? 0;
                  return (
                    <MetricCard
                      key={type}
                      label={label}
                      value={count}
                      warn={count > 0}
                      hint="Phương tiện đến hạn"
                    />
                  );
                })}
                <MetricCard
                  label="Chứng chỉ GV"
                  value={counts['instructor_cert'] ?? 0}
                  warn={(counts['instructor_cert'] ?? 0) > 0}
                  hint="Giáo viên đến hạn"
                />
                <MetricCard
                  label="Bảo dưỡng xe"
                  value={counts['vehicle_maintenance'] ?? 0}
                  warn={(counts['vehicle_maintenance'] ?? 0) > 0}
                  hint={
                    (counts['vehicle_maintenance_overdue'] ?? 0) > 0
                      ? `Quá hạn: ${counts['vehicle_maintenance_overdue']}`
                      : 'Xe đến hạn theo km'
                  }
                />
              </div>

              {!hasDetails && total > 0 && (
                <div className={`${panel} text-sm text-muted-foreground`}>
                  Vai trò hiện tại chỉ xem được số liệu tổng hợp — danh sách chi tiết cần quyền đọc
                  xe/giáo viên.
                </div>
              )}

              {(vehicles?.length ?? 0) === 0 &&
                (instructors?.length ?? 0) === 0 &&
                (maintenance?.length ?? 0) === 0 && (
                <div className={panel}>
                  <EmptyState title="Không có cảnh báo — tất cả giấy tờ còn hạn theo ngưỡng cấu hình" />
                  <p className="-mt-4 flex items-center justify-center gap-1 pb-4 text-sm text-muted-foreground">
                    <CircleCheck className="h-4 w-4 text-success" />
                    Mọi thứ đều trong tầm kiểm soát.
                  </p>
                </div>
              )}

              {!!vehicles?.length && (
                <div className={panel}>
                  <h2 className="mb-2 font-semibold">Giấy tờ xe ({vehicles.length})</h2>
                  {[...vehicles]
                    .sort((a, b) => (a.days_left ?? 0) - (b.days_left ?? 0))
                    .map((a, i) => (
                      <VehicleAlertRow key={`${a.vehicle_id}-${a.alert_type}-${i}`} alert={a} />
                    ))}
                </div>
              )}
              {!!instructors?.length && (
                <div className={panel}>
                  <h2 className="mb-2 font-semibold">Chứng chỉ giáo viên ({instructors.length})</h2>
                  {[...instructors]
                    .sort((a, b) => (a.days_left ?? 0) - (b.days_left ?? 0))
                    .map((a, i) => (
                      <InstructorAlertRow key={`${a.instructor_id}-${i}`} alert={a} />
                    ))}
                </div>
              )}
              {!!maintenance?.length && (
                <div className={panel}>
                  <h2 className="mb-2 font-semibold">
                    Bảo dưỡng theo số km ({maintenance.length})
                  </h2>
                  {[...maintenance]
                    .sort((a, b) => (a.remaining_km ?? 0) - (b.remaining_km ?? 0))
                    .map((a) => (
                      <MaintenanceAlertRow key={a.vehicle_id} alert={a} />
                    ))}
                </div>
              )}
            </>
          )}
        </>
      )}

      {tab === 'students' && <StudentAlertsSection violations={violations} />}
      {tab === 'governance' && canGov && <GovernanceAlertsSection query={govQuery} />}
    </section>
  );
}

// V5.5 CN-B04/B06 — nghị quyết/công việc quá hạn & sắp hạn; click mở
// đúng chức năng. BE trả theo phạm vi quyền (task:read → tất cả,
// thiếu task:read → chỉ việc của mình).
function GovernanceAlertsSection({
  query,
}: {
  query: UseQueryResult<Alerts200, unknown>;
}) {
  const a = query.data?.data;
  const res = a?.resolutions ?? [];
  const tasks = a?.tasks ?? [];
  return (
    <section className="space-y-4">
      {query.isPending && <Loading label="Đang tải cảnh báo quản trị..." />}
      {query.isError && (
        <div role="alert" className={`${panel} flex items-center justify-between`}>
          <p className="text-sm text-destructive">{getErrorMessage(query.error)}</p>
          <Button variant="outline" onClick={() => query.refetch()}>
            Thử lại
          </Button>
        </div>
      )}
      {query.isSuccess && res.length === 0 && tasks.length === 0 && (
        <div className={panel}>
          <EmptyState title="Không có nghị quyết hay công việc quá hạn/sắp hạn" />
        </div>
      )}
      {!!res.length && (
        <div className={panel}>
          <h2 className="mb-2 font-semibold">Nghị quyết ({res.length})</h2>
          {res.map((r) => (
            <Link
              key={r.id}
              to={adminPagePath('resolutions')}
              className="flex items-center justify-between gap-3 border-b px-1 py-3 transition-colors hover:bg-muted/40 last:border-none"
            >
              <div className="flex min-w-0 items-start gap-3">
                <AlertTriangle
                  className={cn(
                    'mt-0.5 h-5 w-5 shrink-0',
                    r.overdue ? 'text-destructive' : 'text-warning',
                  )}
                />
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">
                    {r.number} — {r.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {r.org_unit_name ?? ''} · hạn {fmtDate(r.due_date)}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          ))}
        </div>
      )}
      {!!tasks.length && (
        <div className={panel}>
          <h2 className="mb-2 font-semibold">Công việc ({tasks.length})</h2>
          {tasks.map((t) => (
            <Link
              key={t.id}
              to={adminPagePath('tasks')}
              className="flex items-center justify-between gap-3 border-b px-1 py-3 transition-colors hover:bg-muted/40 last:border-none"
            >
              <div className="flex min-w-0 items-start gap-3">
                <AlertTriangle
                  className={cn(
                    'mt-0.5 h-5 w-5 shrink-0',
                    t.overdue ? 'text-destructive' : 'text-warning',
                  )}
                />
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">{t.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {t.assignee_name ?? ''} · hạn {fmtDate(t.due_date)}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

const STUDENT_GROUP_LABELS = STUDENT_ALERT_LABELS;

// [Alignment-02 §11/HDSD Hình 28] MỨC: chỉ 2 mức trong tài liệu —
// "Gấp" (đã xác nhận trên hình) và "Chú ý" (mặc định cho nhóm chưa
// có căn cứ mức — không tự nâng hạng).
const SEVERITY_LABELS: Record<string, [string, 'bad' | 'warn']> = {
  GAP: ['Gấp', 'bad'],
  CHU_Y: ['Chú ý', 'warn'],
};

/** GET /api/v1/alerts/students — cảnh báo học viên (§14 + exam-state BC-05.3). */
function StudentAlertsSection({ violations }: AlertProps) {
  const [params] = useSearchParams();
  const query = useListStudentAlerts();
  const [activeGroup, setActiveGroup] = useState<string>(params.get('group') ?? 'all');
  const canReadCourse = hasPermission(
    useAuthStore((s) => s.permissions),
    'course:read',
  );
  const courses = useListCourses(
    { per_page: 100 },
    { query: { enabled: canReadCourse } },
  );
  const courseCode = new Map(
    (courses.data?.data ?? []).map((c) => [c.id, c.code ?? c.id ?? '']),
  );
  const data = query.data?.data;
  const summary = data?.summary ?? {};
  const groups = data?.groups ?? {};
  const keyTabs = ['health_check_expired', C08, 'cccd_address_changed', 'exam_absent', 'retention_expired'];
  const groupKeys = [...new Set([...keyTabs, ...Object.keys(summary)])];
  const countFor = (key: string) => key === C08 && violations ? violations.q.data?.meta?.total : summary[key] ?? 0;
  const shownKeys = activeGroup === 'all' ? groupKeys : [activeGroup];
  return (
    <section className="space-y-4">
      {query.isPending && <Loading label="Đang tải cảnh báo học viên..." />}
      {query.isError && (
        <div role="alert" className={`${panel} text-sm text-destructive`}>
          {getErrorMessage(query.error)}
        </div>
      )}
      {activeGroup === C08 && violations && !data && <ViolationsPage {...violations} />}
      {data && (
        <>
          {!groupKeys.length ? (
            <div className={panel}>
              <EmptyState title="Không có cảnh báo học viên" />
            </div>
          ) : (
            <>
              <div className="ops-metric-grid">
                {groupKeys.map((key) => {
                  const count = countFor(key) ?? 0;
                  return (
                    <MetricCard
                      key={key}
                      label={STUDENT_GROUP_LABELS[key] ?? key}
                      value={count}
                      warn={count > 0}
                      hint="Hồ sơ cần lưu ý"
                    />
                  );
                })}
              </div>
              {groupKeys.length > 1 && (
                <Tabs
                  label="Nhóm cảnh báo học viên"
                  value={groupKeys.includes(activeGroup) ? activeGroup : 'all'}
                  onChange={setActiveGroup}
                  items={[
                    { value: 'all', label: 'Tất cả nhóm' },
                    ...groupKeys.map((key) => ({
                      value: key,
                      label: `${STUDENT_GROUP_LABELS[key] ?? key} (${countFor(key) ?? '…'})`,
                    })),
                  ]}
                />
              )}
              {activeGroup === C08 && violations && <ViolationsPage {...violations} />}
              {activeGroup !== 'all' && !(activeGroup === C08 && violations) && !groups[activeGroup]?.length && <EmptyState title="Không có cảnh báo trong nhóm này" />}
              {shownKeys.map((key) => {
                if (key === C08 && violations) {
                  return activeGroup === 'all' ? <Button key={key} variant="outline" onClick={() => setActiveGroup(C08)}>Vi phạm ({countFor(C08) ?? '…'})</Button> : null;
                }
                const items = groups[key] ?? [];
                if (!items.length) return null;
                return (
                  <div key={key} className="ops-data-table">
                    <div className="ops-table-toolbar">
                      <h3 className="font-display text-sm font-bold text-foreground">
                        {STUDENT_GROUP_LABELS[key] ?? key}
                      </h3>
                      <span className="ops-table-count">{items.length} cảnh báo</span>
                    </div>
                    <div className="ops-table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>Mức</th>
                            <th>Học viên</th>
                            <th>Khoá</th>
                            <th>Bước</th>
                            <th>Nội dung</th>
                            <th>Việc cần làm</th>
                            <th className="text-right">Thao tác</th>
                          </tr>
                        </thead>
                        <tbody>
                          {items.map((item, i) => (
                            <StudentAlertRow
                              key={`${item.enrollment_id}-${i}`}
                              item={item}
                              courseLabel={courseCode.get(item.course_id ?? '')}
                            />
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </>
      )}
    </section>
  );
}

function StudentAlertRow({
  item,
  courseLabel,
}: {
  item: AlertItem;
  courseLabel?: string;
}) {
  const [sevLabel, sevTone] =
    SEVERITY_LABELS[item.severity ?? 'CHU_Y'] ?? SEVERITY_LABELS.CHU_Y;
  return (
    <tr>
      <td>
        <StatusBadge label={sevLabel} tone={sevTone} />
      </td>
      <td className="font-medium">
        {item.student_code} {item.full_name}
      </td>
      <td>{courseLabel ?? '—'}</td>
      <td>
        {item.workflow_step ? workflowStepLabel(item.workflow_step) : '—'}
      </td>
      <td>
        {detailLabel(item.detail)}
        {item.missing?.length
          ? ` — thiếu: ${item.missing.map((f) => MISSING_FIELD_LABELS[f] ?? f).join(', ')}`
          : ''}
        {item.due_date ? ` (${fmtDate(item.due_date)})` : ''}
      </td>
      <td className="max-w-72 text-muted-foreground">{item.action ?? '—'}</td>
      <td className="text-right">
        {/* ORM-070: deep-link vào đúng hồ sơ học viên của cảnh báo
            (StudentsPage mở detail qua ?student=<id>). */}
        <Button asChild variant="outline" size="sm">
          <Link to={`${adminPagePath('students')}?student=${item.student_id}`}>
            Hồ sơ
            <ArrowRight size={13} />
          </Link>
        </Button>
      </td>
    </tr>
  );
}
