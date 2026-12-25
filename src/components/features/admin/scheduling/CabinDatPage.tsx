import { useState, type ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { CopyTableButton } from '@/components/shared/CopyTableButton';
import { adminPagePath } from '@/configs/app-routes';
import { copyTextToClipboard } from '@/lib/clipboard';
import { ifMatchHeader } from '@/lib/if-match';
import { queryClient } from '@/lib/query-client';
import { getErrorMessage } from '@/utils/error';
import { deleteSchedulePlan, getListSchedulePlansQueryKey, useGetScheduleOptions, useListSchedulePlans } from '@/api/endpoints/schedules/schedules';
import type { SchedulePlan } from '@/api/models';
import { StatusBadge } from '@/components/features/admin/common';
import { fmtDate } from '@/components/features/admin/format';
import { CabinPlanDialog, DatPlanDialog } from './PlanDialogs';
import { byLead, cabinMessage, datTable, planOrder } from './plan-text';
import { vnDay } from './schedule-meta';
import './timetable.css';

const summary = (...parts: Array<string | false | undefined>) => parts.filter(Boolean).join(' · ');
const lastDay = (plan: SchedulePlan) => plan.items.at(-1)?.to_date ?? plan.start_date;

/** Trang Lịch cabin – DAT: mỗi lần lập lịch là một thẻ. */
export default function CabinDatPage() {
  const query = useListSchedulePlans();
  const optionsQuery = useGetScheduleOptions();
  const options = optionsQuery.data?.data;
  const [creating, setCreating] = useState<'CABIN' | 'DAT' | null>(null);
  const [deleting, setDeleting] = useState('');
  const plans = query.data?.data ?? [];
  const cabins = plans.filter((p) => p.kind === 'CABIN');
  const dats = plans.filter((p) => p.kind === 'DAT');
  const error = query.error ?? optionsQuery.error;

  async function remove(plan: SchedulePlan) {
    if (deleting) return;
    setDeleting(plan.id);
    try {
      await deleteSchedulePlan(plan.id, { headers: ifMatchHeader('schedule_plans', plan.id, plan.version) });
      toast.success(`Đã xoá lịch ${plan.code}`);
    } catch (err) {
      const message = getErrorMessage(err);
      if (message) toast.error(message);
    } finally {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getListSchedulePlansQueryKey() }),
        queryClient.invalidateQueries({ queryKey: ['/api/v1/schedules'] }),
      ]);
      setDeleting('');
    }
  }
  const removeButton = (plan: SchedulePlan) => (
    <Button variant="outline" size="sm" disabled={!!deleting} onClick={() => void remove(plan)}>Xoá lịch</Button>
  );
  const list = (items: SchedulePlan[], card: (plan: SchedulePlan) => ReactNode, empty: string) =>
    items.length ? items.map(card) : !query.isLoading && !query.error && <p className="text-sm text-muted-foreground">{empty}</p>;

  return (
    <section className="timetable space-y-4">
      <Button asChild variant="ghost" size="sm"><Link to={adminPagePath('timetable')}><ChevronLeft size={15} />Thời khoá biểu</Link></Button>
      <header className="timetable-heading">
        <div>
          <h1>Lịch học cabin</h1>
          <p>Xếp tự động theo đầu mối nộp hồ sơ: học viên cùng thầy học cùng buổi để thầy báo qua điện thoại, Zalo. Chỉ xếp học viên đã đủ giờ lý thuyết, chưa đủ giờ cabin.</p>
        </div>
        <Button className="shrink-0" disabled={!options} onClick={() => setCreating('CABIN')}>Lập lịch cabin</Button>
      </header>
      {query.isLoading && <p role="status" className="text-sm text-muted-foreground">Đang tải lịch…</p>}
      {error && <p role="alert" className="text-sm text-destructive">{getErrorMessage(error)}</p>}
      {list(cabins, (plan) => <CabinCard key={plan.id} plan={plan} action={removeButton(plan)} />, 'Chưa có lịch cabin.')}

      <header className="timetable-heading">
        <div>
          <h1>Lịch chạy DAT</h1>
          <p>Xếp học viên chạy DAT lần lượt trên xe có thiết bị DAT: mỗi học viên một đợt vài ngày, hạng B số sàn có thêm xe số tự động. Lập lịch tự động theo khoá, nhà đầu tư, giáo viên.</p>
        </div>
        <Button className="shrink-0" disabled={!options} onClick={() => setCreating('DAT')}>Lập lịch mới</Button>
      </header>
      {list(dats, (plan) => <DatCard key={plan.id} plan={plan} action={removeButton(plan)} />, 'Chưa có lịch. Bấm "Lập lịch mới".')}

      {creating === 'CABIN' && options && <CabinPlanDialog options={options} onClose={() => setCreating(null)} />}
      {creating === 'DAT' && options && <DatPlanDialog options={options} onClose={() => setCreating(null)} />}
    </section>
  );
}

function PlanCard({ title, detail, badge, actions, children }: {
  title: string; detail: string; badge?: ReactNode; actions: ReactNode; children: ReactNode;
}) {
  return (
    <article className="timetable-assignment">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <b className="text-sm">{title}</b>
          <p className="text-xs text-muted-foreground">{detail}</p>
          {badge && <div className="mt-1">{badge}</div>}
        </div>
        <div className="flex flex-wrap gap-2">{actions}</div>
      </div>
      <div className="timetable-table plan-table">{children}</div>
    </article>
  );
}

function CabinCard({ plan, action }: { plan: SchedulePlan; action: ReactNode }) {
  const copy = async () => {
    if (await copyTextToClipboard(cabinMessage(plan))) toast.success('Đã sao chép, dán vào Zalo để gửi');
    else toast.error('Trình duyệt không cho phép truy cập clipboard');
  };
  return (
    <PlanCard
      title={`Lịch ${plan.code}`}
      detail={summary(`Từ ${fmtDate(plan.start_date)}`, `${plan.cabin_count ?? 0} cabin`, `ca ${plan.shifts.join(', ')}`, `${plan.items.length} học viên`, `đến ${fmtDate(lastDay(plan))}`)}
      actions={<><Button variant="outline" size="sm" onClick={() => void copy()}>Sao chép gửi Zalo theo đầu mối</Button>{action}</>}
    >
      <table>
        <thead><tr>{['Đầu mối (điện thoại, Zalo)', 'Học viên', 'Ngày', 'Ca', 'Cabin số'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {byLead(plan.items).flatMap(([lead, items]) => items.map((x, i) => (
            <tr key={x.seq}>
              {i === 0 && <td rowSpan={items.length} className="align-top"><b>{lead}</b></td>}
              <td>{x.student_name}</td>
              <td>{fmtDate(x.from_date)}</td>
              <td>{x.shift}</td>
              <td>{x.cabin_no}</td>
            </tr>
          )))}
        </tbody>
      </table>
    </PlanCard>
  );
}

function DatCard({ plan, action }: { plan: SchedulePlan; action: ReactNode }) {
  const today = vnDay(new Date());
  const isNow = (x: SchedulePlan['items'][number]) => x.from_date <= today && x.to_date >= today;
  const now = plan.items.find(isNow);
  const table = datTable(plan);
  return (
    <PlanCard
      title={`Lịch ${plan.code} · hạng ${plan.license_class ?? ''}`}
      detail={summary(
        `Bắt đầu ${fmtDate(plan.start_date)}`,
        `xe DAT ${plan.vehicle_plate ?? '—'}`,
        plan.auto_vehicle_plate && `xe số tự động ${plan.auto_vehicle_plate}`,
        `${plan.days_per_student ?? 0} ngày/học viên`,
        `${plan.items.length} học viên`,
        `kết thúc ${fmtDate(lastDay(plan))}`,
      )}
      badge={now && <span className="plan-now">Hôm nay: {now.student_name}</span>}
      actions={<><CopyTableButton scope="filtered" headers={table.headers} rows={() => table.rows} />{action}</>}
    >
      <table>
        <thead><tr>{['Đợt', 'Học viên', 'Khoá', 'Đầu mối', 'Giáo viên', 'Ngày chạy', 'DAT hiện có'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {plan.items.map((x) => (
            <tr key={x.seq} className={isNow(x) ? 'is-now' : undefined}>
              <td>{planOrder(x)}</td>
              <td><b>{x.student_name}</b></td>
              <td>{x.course_name}</td>
              <td>{x.investor_name}</td>
              <td>{x.instructor_name}</td>
              <td>{fmtDate(x.from_date)} – {fmtDate(x.to_date)}</td>
              <td>{x.dat_km.toLocaleString('vi-VN')} km{x.dat_done && <> <StatusBadge label="Đủ" tone="good" /></>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </PlanCard>
  );
}
