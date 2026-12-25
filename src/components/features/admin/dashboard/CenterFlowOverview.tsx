import { Link } from 'react-router-dom';
import { useGetResourceAlerts, useListStudentAlerts } from '@/api/endpoints/alerts/alerts';
import { MetricCard as StatCard } from '@/components/features/admin/MetricCard';
import { panel } from '@/components/features/admin/finance/finance-panel';
import { useWorkSummary } from '@/api/endpoints/governance/governance';
import { usePublicAdmissionCatalog } from '@/api/admissions';
import { reportReceiver } from '@/components/features/admin/governance/wait-items';
import { urgentStudentAlerts } from '@/components/features/admin/portals/investor/group-alerts';
import { overviewTasks, type OverviewTask } from './overview-tasks';
import type { CenterFlow } from '@/api/models/centerFlow';

const noData = 'Chưa có dữ liệu';
const num = (n: number) => n.toLocaleString('vi-VN');
const numberOrMissing = (n?: number | null) => n == null ? noData : num(n);
const tone = { bad: 'var(--bad)', warn: 'var(--warn)', ok: 'var(--ok)' };

type OverviewProps = {
  flow?: CenterFlow;
  vehiclesTotal?: number;
  instructorsActive?: number;
  canAllocation: boolean;
  path: (p: string) => string;
  /** Trang không vào được thì không hiện nút Mở. */
  pageAccessible?: (p: string) => boolean;
};

export function LiveCenterFlowOverview({ canAlerts, canStudentAlerts, canWork, ...props }: OverviewProps & {
  canAlerts: boolean;
  canStudentAlerts: boolean;
  canWork: boolean;
}) {
  const res = useGetResourceAlerts({ query: { enabled: canAlerts } });
  const stu = useListStudentAlerts(undefined, { query: { enabled: canAlerts && canStudentAlerts } });
  const work = useWorkSummary({ query: { enabled: canWork } });
  const catalog = usePublicAdmissionCatalog();
  const resources = canAlerts && res.isSuccess ? res.data?.data : undefined;
  const tasks = overviewTasks({
    vehicles: resources?.vehicles,
    instructors: resources?.instructors,
    work: canWork && work.isSuccess ? work.data?.data : undefined,
    urgentStudents: canAlerts && canStudentAlerts && stu.isSuccess ? urgentStudentAlerts(stu.data?.data) : 0,
    investorNames: new Map((props.flow?.by_investor ?? []).map((i) => [i.investor_id ?? '', i.full_name ?? i.code ?? ''])),
    receiver: reportReceiver(catalog.data?.data?.center?.authorities),
  });
  const loading = (canAlerts && (res.isPending || (canStudentAlerts && stu.isPending))) || (canWork && work.isPending);
  const complete = canAlerts && res.isSuccess && (!canStudentAlerts || stu.isSuccess) && (!canWork || work.isSuccess);
  return <CenterFlowOverview {...props} tasks={complete || tasks.length ? tasks : undefined} loading={loading} />;
}

export function CenterFlowOverview({
  flow = {},
  vehiclesTotal,
  instructorsActive,
  canAllocation,
  path,
  pageAccessible = () => true,
  tasks,
  loading = false,
}: OverviewProps & {
  tasks?: readonly OverviewTask[];
  loading?: boolean;
}) {
  const orderedTasks = tasks && [...tasks].sort((a, b) => Number(b.level === 'bad') - Number(a.level === 'bad'));
  const allowed = flow.allowed;
  const inTraining = flow.in_training;
  const hasCapacity = allowed != null && inTraining != null;
  const over = hasCapacity && inTraining >= allowed;
  const total = flow.flow_value;
  const employment = [
    { label: 'biên chế', count: flow.instructors_official },
    { label: 'thỉnh giảng', count: flow.instructors_part_time },
    { label: 'hợp đồng', count: flow.instructors_contract },
  ];
  const employmentKnown = employment.every(({ count }) => count != null);
  const employmentTotal = employment.reduce((sum, { count }) => sum + (count ?? 0), 0);
  const uncategorized = employmentKnown && instructorsActive != null ? instructorsActive - employmentTotal : 0;
  const employmentHint = [...employment, { label: 'chưa rõ loại', count: uncategorized }]
    .flatMap(({ label, count }) => count != null && count > 0 ? [`${num(count)} ${label}`] : [])
    .join(' · ');
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Tổng quan trung tâm</h1>
          <p className="text-sm text-muted-foreground">Ngày {new Date().toLocaleDateString('vi-VN')}</p>
        </div>
        {canAllocation && (
          <Link
            className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            to={path('allocation')}
          >
            Phân bổ lưu lượng khoá mới
          </Link>
        )}
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Xe tập lái"
          value={numberOrMissing(vehiclesTotal)}
          hint={flow.vehicles_rented != null && flow.vehicles_owned != null
            ? `${num(flow.vehicles_rented)} hợp đồng · ${num(flow.vehicles_owned)} chính chủ` : undefined}
        />
        <StatCard
          label="Xe hết hạn giấy phép"
          value={flow.vehicles_permit_expired == null ? noData : (
            <span style={{ color: tone.bad }}>{num(flow.vehicles_permit_expired)}</span>
          )}
          hint={flow.vehicles_permit_expiring != null && flow.expiry_warn_days != null && (
            <span style={{ color: tone.warn }}>
              {num(flow.vehicles_permit_expiring)} xe hết hạn trong {num(flow.expiry_warn_days)} ngày
            </span>
          )}
        />
        <StatCard
          label="Giáo viên đang dạy"
          value={numberOrMissing(instructorsActive)}
          hint={employmentHint}
        />
        <StatCard label="Lưu lượng theo giáo viên" value={numberOrMissing(total)} hint="Chỉ tính xe còn hạn giấy phép" />
        <StatCard
          label="Đang đào tạo / được phép"
          value={inTraining == null && allowed == null ? noData : (
            <>
              {inTraining != null ? num(inTraining) : '—'}
              <span className="text-base font-normal text-muted-foreground"> / {allowed != null ? num(allowed) : '—'}</span>
            </>
          )}
          hint={hasCapacity ? (
            <span style={{ color: over ? tone.bad : tone.ok }}>
              {over ? 'Vượt lưu lượng' : 'Được phép mở khoá'}
            </span>
          ) : inTraining != null || allowed != null ? noData : undefined}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className={`${panel} lg:col-span-2`}>
          <h2 className="mb-2 font-semibold">Việc cần xử lý{orderedTasks && !loading ? ` (${orderedTasks.length})` : ''}</h2>
          {loading ? (
            <p className="text-sm text-muted-foreground" role="status">Đang tải…</p>
          ) : !orderedTasks ? (
            <p className="text-sm text-muted-foreground">{noData}</p>
          ) : orderedTasks.length ? (
            <ul className="divide-y">
              {orderedTasks.slice(0, 9).map((t) => (
                <li key={t.key} className="flex items-center gap-3 py-2">
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                      t.level === 'bad' ? 'bg-destructive-soft text-destructive' : 'bg-warning-soft text-warning'
                    }`}
                  >
                    {t.level === 'bad' ? 'Gấp' : 'Chú ý'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{t.title}</div>
                    {t.sub && <div className="truncate text-xs text-muted-foreground">{t.sub}</div>}
                  </div>
                  {pageAccessible(t.page) && (
                    <Link className="shrink-0 rounded-md border px-2.5 py-1 text-xs hover:bg-muted" to={path(t.page)}>
                      Mở
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Không có việc tồn.</p>
          )}
        </section>

        <section className={panel}>
          <h2 className="mb-2 font-semibold">Lưu lượng theo hạng giáo viên</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted-foreground">
                  <th className="py-1 font-medium">Hạng</th>
                  <th className="py-1 text-right font-medium">Giáo viên</th>
                  <th className="py-1 text-right font-medium">Lưu lượng</th>
                </tr>
              </thead>
              <tbody>
                {(flow.by_class ?? []).map((c) => (
                  <tr key={c.license_class} className="border-t">
                    <td className="py-1">{c.license_class}</td>
                    <td className="py-1 text-right">{numberOrMissing(c.instructors)}</td>
                    <td className="py-1 text-right" title={c.coefficient == null
                      ? 'Chưa có hệ số cho hạng này'
                      : `Hệ số ${num(c.coefficient)}${c.uses_default_coefficient ? ' (mặc định)' : ''}`}>
                      {c.flow_value != null ? num(c.flow_value) : '—'}
                    </td>
                  </tr>
                ))}
                {!flow.by_class?.length && (
                  <tr>
                    <td colSpan={3} className="py-2 text-muted-foreground">{noData}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {flow.uses_default_coefficients
              ? 'Đang dùng hệ số mặc định, đổi tại Cài đặt → Hệ số lưu lượng'
              : 'Điểm lưu lượng tính theo hệ số hạng của từng giáo viên thực hành.'}
          </p>

          <h2 className="mb-2 mt-4 font-semibold">Theo nhà đầu tư</h2>
          {(flow.by_investor ?? []).map((i) => (
            <div key={i.investor_id} className="my-2">
              <div className="flex justify-between text-sm">
                <span className="truncate">{i.full_name ?? i.code}</span>
                <b>{numberOrMissing(i.points_value)}</b>
              </div>
              {total != null && i.points_value != null && (
                <div className="mt-1 h-1.5 rounded-full bg-muted">
                  <div className="h-1.5 rounded-full bg-primary" style={{ width: `${total > 0 ? Math.min(i.points_value / total * 100, 100) : 0}%` }} />
                </div>
              )}
            </div>
          ))}
          {!flow.by_investor?.length && <p className="text-sm text-muted-foreground">{noData}</p>}
        </section>
      </div>
    </div>
  );
}
