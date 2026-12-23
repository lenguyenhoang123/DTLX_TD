// V5.5 CN-B01/B03/B04 — Dashboard điều hành trung tâm & HĐ trường:
// KPI governance (nghị quyết/công việc/đơn vị), cảnh báo quá hạn &
// sắp hạn, việc của tôi. KPI nghiệp vụ vẫn lấy ở các dashboard hiện
// hữu — trang này không nhân đôi dữ liệu.
import { ArrowRight, Building2, FileCheck, ListChecks } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Can } from '@/auth/PermissionGuard';
import { adminPagePath } from '@/configs/app-routes';
import { getErrorMessage } from '@/utils/error';
import { useAlerts, useDashboard } from '@/api/endpoints/governance/governance';
import { MetricCard } from '../MetricCard';
import { EmptyState } from '@/components/shared/Feedback';
import { fmtDate } from '../format';
import {
  countOf,
  resolutionStatusBadge,
  taskStatusBadge,
} from './governance-meta';

export default function GovernancePage() {
  const dash = useDashboard();
  const alerts = useAlerts();
  const d = dash.data?.data;
  const a = alerts.data?.data;

  if (dash.isPending) return <p className="text-sm text-muted-foreground">Đang tải điều hành...</p>;
  if (dash.isError)
    return (
      <p role="alert" className="text-sm text-destructive">
        {getErrorMessage(dash.error)}
      </p>
    );
  if (!d) return <EmptyState title="Chưa có dữ liệu điều hành" />;

  const resCounts = d.resolution_counts;
  const taskCounts = d.task_counts;
  const my = (d.my_tasks ?? {}) as { open?: number; overdue?: number; due_soon?: number };
  const overdueRes = countOf(resCounts, 'overdue');
  const overdueTasks = countOf(taskCounts, 'overdue');

  return (
    <section className="space-y-6">
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">Điều hành trung tâm</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tổng quan quản trị: đơn vị, nghị quyết, công việc được giao và cảnh báo.
          </p>
        </div>
      </header>

      {/* Mỗi section chỉ render khi BE trả về — BE đã lọc theo
          nhóm quyền effective (org/resolution/task) của caller. */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {d.org_unit_count !== undefined && (
          <MetricCard label="Đơn vị tổ chức" value={d.org_unit_count} hint="Cơ cấu đang hoạt động" />
        )}
        {resCounts !== undefined && (
          <MetricCard
            label="Nghị quyết đang thực hiện"
            value={countOf(resCounts, 'ISSUED') + countOf(resCounts, 'IN_PROGRESS')}
            hint={`${countOf(resCounts, 'DONE')} hoàn thành`}
            warn={overdueRes > 0}
          />
        )}
        {taskCounts !== undefined && (
          <MetricCard
            label="Công việc đang mở"
            value={countOf(taskCounts, 'ASSIGNED') + countOf(taskCounts, 'IN_PROGRESS')}
            hint={`${countOf(taskCounts, 'DONE')} hoàn thành`}
            warn={overdueTasks > 0}
          />
        )}
        {d.my_tasks !== undefined && (
          <MetricCard
            label="Việc của tôi"
            value={my.open ?? 0}
            hint={`${my.overdue ?? 0} quá hạn · ${my.due_soon ?? 0} sắp hạn`}
            warn={(my.overdue ?? 0) > 0}
          />
        )}
      </div>

      {/* Cảnh báo governance */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border">
          <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
            <h2 className="flex min-w-0 items-center gap-2 font-semibold">
              <FileCheck className="h-4 w-4 shrink-0" /> <span className="truncate">Nghị quyết cần xử lý</span>
              {countOf(a?.counts, 'resolutions_overdue') > 0 && (
                <span className="shrink-0 rounded-full bg-destructive-soft px-2 py-0.5 text-xs font-medium text-destructive">
                  {countOf(a?.counts, 'resolutions_overdue')} quá hạn
                </span>
              )}
            </h2>
            <Link
              to={adminPagePath('resolutions')}
              className="inline-flex shrink-0 items-center gap-1 text-sm text-primary hover:underline"
            >
              Mở Nghị quyết <ArrowRight size={14} />
            </Link>
          </div>
          <div className="divide-y">
            {alerts.isPending && (
              <p className="px-4 py-3 text-sm text-muted-foreground">Đang tải cảnh báo...</p>
            )}
            {alerts.isSuccess && !(a?.resolutions?.length ?? 0) && (
              <p className="px-4 py-3 text-sm text-muted-foreground">
                Không có nghị quyết quá hạn/sắp hạn.
              </p>
            )}
            {(a?.resolutions ?? []).map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <div className="min-w-0 truncate">
                  <span className="font-medium">{r.number}</span>
                  <span className="ml-2">{r.title}</span>
                  <span className="ml-2 text-xs text-muted-foreground">
                    hạn {fmtDate(r.due_date)}
                  </span>
                </div>
                <span className="shrink-0">{resolutionStatusBadge(r.status, r.overdue)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border">
          <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
            <h2 className="flex min-w-0 items-center gap-2 font-semibold">
              <ListChecks className="h-4 w-4 shrink-0" /> <span className="truncate">Công việc cần xử lý</span>
              {countOf(a?.counts, 'tasks_overdue') > 0 && (
                <span className="shrink-0 rounded-full bg-destructive-soft px-2 py-0.5 text-xs font-medium text-destructive">
                  {countOf(a?.counts, 'tasks_overdue')} quá hạn
                </span>
              )}
            </h2>
            <Link
              to={adminPagePath('tasks')}
              className="inline-flex shrink-0 items-center gap-1 text-sm text-primary hover:underline"
            >
              Mở Giao việc <ArrowRight size={14} />
            </Link>
          </div>
          <div className="divide-y">
            {alerts.isPending && (
              <p className="px-4 py-3 text-sm text-muted-foreground">Đang tải cảnh báo...</p>
            )}
            {alerts.isSuccess && !(a?.tasks?.length ?? 0) && (
              <p className="px-4 py-3 text-sm text-muted-foreground">
                Không có công việc quá hạn/sắp hạn.
              </p>
            )}
            {(a?.tasks ?? []).map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <div className="min-w-0 truncate">
                  <span className="font-medium">{t.title}</span>
                  <span className="ml-2 text-xs text-muted-foreground">
                    {t.assignee_name ?? ''} · hạn {fmtDate(t.due_date)}
                  </span>
                </div>
                <span className="shrink-0">{taskStatusBadge(t.status, t.overdue)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Liên kết nhanh */}
      <div className="flex flex-wrap gap-2">
        <Can permission="org:read">
          <Link
            to={adminPagePath('org-units')}
            className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted"
          >
            <Building2 size={15} /> Cơ cấu tổ chức <ArrowRight size={14} />
          </Link>
        </Can>
        <Can permission="resolution:read">
          <Link
            to={adminPagePath('resolutions')}
            className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted"
          >
            <FileCheck size={15} /> Nghị quyết <ArrowRight size={14} />
          </Link>
        </Can>
        <Link
          to={adminPagePath('tasks')}
          className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted"
        >
          <ListChecks size={15} /> Giao việc <ArrowRight size={14} />
        </Link>
      </div>
    </section>
  );
}
