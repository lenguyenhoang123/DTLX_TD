import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { Select } from '@/components/shared/Field';
import { roleScopeKind } from '@/auth/permissions';
import { fetchAllFiltered } from '@/lib/fetch-all';
import { getErrorMessage } from '@/utils/error';
import { useAuthStore } from '@/stores/auth';
import {
  getListInvestorInstructorsQueryKey, getListInvestorVehiclesQueryKey, listInvestorInstructors,
  listInvestorVehicles, useGetInvestorOverview, useListInvestors,
} from '@/api/endpoints/investors/investors';
import { useDashboardInvestor } from '@/api/endpoints/dashboard/dashboard';
import { useListStudentAlerts } from '@/api/endpoints/alerts/alerts';
import type { QuotaRow, UpcomingExamCandidatesItem } from '@/api/models';
import { StatusBadge } from '@/components/features/admin/common';
import { EnrollmentsTab } from '@/components/features/admin/enrollments/EnrollmentsTab';
import { fmtDate, fmtMoney } from '@/components/features/admin/format';
import { PortalCard } from '@/components/features/admin/PortalPresentation';
import { ScopedSubmissionButton, ScopedSubmissions } from '@/components/features/admin/PortalScopedLists';
import { investorSubmissionAvailability, remainingSubmissionSlots } from '@/components/features/admin/portal-scope';
import { Section, SimpleTable, Tile } from '@/components/features/admin/portals/portal-components';
import { fmtExamParts } from '@/components/features/admin/portals/portal-format';
import { vnToday } from '@/components/features/admin/vehicles/vehicle-meta';
import { useVehicleExpiryWarnDays } from '@/hooks/use-vehicle-expiry-warn-days';
import { groupAlerts, urgentStudentAlerts } from './group-alerts';
import { GroupInstructors } from './GroupInstructors';
import { GroupVehicles } from './GroupVehicles';

const ALERT_LIMIT = 8;

/**
 * Nhóm của tôi. Nhà đầu tư luôn xem nhóm của mình; người của trung tâm mở
 * trang này thì chọn nhóm cần xem.
 */
export function MyGroupPage() {
  const user = useAuthStore((s) => s.user);
  const own = roleScopeKind(user?.role) === 'investor';
  const [params, setParams] = useSearchParams();
  const investors = useListInvestors({ per_page: 100, sort: 'code' }, { query: { enabled: !own } });
  const choices = investors.data?.data ?? [];
  const id = own ? (user?.linked_entity_id ?? '') : (params.get('investor') ?? choices[0]?.id ?? '');

  if (!id) {
    if (!own && investors.isPending) return <Loading />;
    if (investors.isError) return <p role="alert" className="text-sm text-destructive">{getErrorMessage(investors.error)}</p>;
    return <EmptyState title={own ? 'Tài khoản chưa liên kết nhà đầu tư' : 'Chưa có nhà đầu tư nào'} />;
  }
  const picker = own ? null : (
    <Select aria-label="Chọn nhóm" className="w-64" value={id}
      onChange={(e) => setParams({ investor: e.target.value }, { replace: true })}>
      {choices.map((i) => <option key={i.id} value={i.id}>{i.full_name || i.code}</option>)}
    </Select>
  );
  return <Group key={id} id={id} own={own} picker={picker} />;
}

function Group({ id, own, picker }: { id: string; own: boolean; picker: React.ReactNode }) {
  const canAlerts = useAuthStore((s) => s.permissions.has('alert:read'));
  const overview = useGetInvestorOverview(id);
  const dashboard = useDashboardInvestor(id);
  const vehicles = useQuery({
    queryKey: [...getListInvestorVehiclesQueryKey(id), 'all'],
    queryFn: () => fetchAllFiltered((page) => listInvestorVehicles(id, page)),
  });
  const instructors = useQuery({
    queryKey: [...getListInvestorInstructorsQueryKey(id), 'all'],
    queryFn: () => fetchAllFiltered((page) => listInvestorInstructors(id, page)),
  });
  const students = useListStudentAlerts(own ? undefined : { investor_id: id }, { query: { enabled: canAlerts } });
  const { days: warnDays } = useVehicleExpiryWarnDays();
  const o = overview.data?.data;
  const dash = dashboard.data?.data;
  const name = o?.full_name || o?.code || '';
  const cars = vehicles.data?.rows;
  const teachers = instructors.data?.rows;
  const alerts = useMemo(
    () => groupAlerts({
      investor: name, vehicles: cars ?? [], instructors: teachers ?? [], warnDays,
      urgentStudents: urgentStudentAlerts(students.data?.data),
    }),
    [name, cars, teachers, warnDays, students.data],
  );
  const availability = investorSubmissionAvailability(
    dash?.quota ?? [], id, dashboard.isError ? 'error' : dashboard.isPending ? 'loading' : 'ready',
  );
  const today = vnToday();
  const opening = (dash?.quota ?? []).filter((row) => row.start_date && row.start_date.slice(0, 10) >= today);
  const exam = dash?.upcoming_exam;
  const due = exam?.candidates.reduce((sum, c) => sum + c.fee_due, 0) ?? 0;
  const failed = [overview, dashboard, vehicles, instructors, students].find((q) => q.isError);

  return (
    <div className="space-y-5">
      <header className="ops-page-heading">
        <div>
          <h1>Nhóm của tôi</h1>
          <p>{name} · chỉ thấy dữ liệu của nhóm mình</p>
        </div>
        {picker ?? <ScopedSubmissionButton availability={availability} label="Nộp hồ sơ học viên" />}
      </header>
      {failed && <p role="alert" className="rounded-md border p-3 text-sm text-destructive">{getErrorMessage(failed.error)}</p>}

      <div className="grid grid-cols-4 gap-3">
        <Tile label="Xe" value={String(o?.vehicles_total ?? '—')} />
        <Tile label="Giáo viên đang dạy" value={String(o?.instructors_active ?? '—')} />
        <Tile label="Điểm lưu lượng" value={o?.quota_points?.toLocaleString('vi-VN') ?? '—'} />
        <Tile label="Lệ phí kỳ sát hạch tới còn phải nộp" value={dash ? fmtMoney(due) : '—'} />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <PortalCard title="Lưu lượng các khoá sắp khai giảng">
          {dashboard.isPending ? <Loading /> : opening.length ? (
            <SimpleTable
              rowKey={(r: QuotaRow) => r.course_id ?? ''}
              rows={opening}
              cols={[
                { h: 'Khoá', c: (r: QuotaRow) => r.course_name || r.course_code },
                { h: 'Được nộp', c: (r: QuotaRow) => <b>{r.allocated_slots ?? 0}</b> },
                { h: 'Đã nộp', c: (r: QuotaRow) => r.filed_count ?? '—' },
                { h: 'Còn', c: (r: QuotaRow) => remainingSubmissionSlots(r) },
              ] as never}
            />
          ) : <p className="text-sm text-muted-foreground">Chưa có khoá sắp khai giảng được phân bổ cho nhóm.</p>}
        </PortalCard>
        <PortalCard title={`Cảnh báo (${alerts.length})`}>
          {vehicles.isPending || instructors.isPending ? <Loading /> : alerts.length ? (
            <ul>
              {alerts.slice(0, ALERT_LIMIT).map((a) => (
                <li key={a.title} className="flex items-start gap-3 border-t py-2.5 text-sm first:border-t-0 first:pt-0">
                  <StatusBadge label={a.level === 'bad' ? 'Gấp' : 'Chú ý'} tone={a.level} />
                  <div><div className="font-semibold">{a.title}</div><div className="text-xs text-muted-foreground">{a.detail}</div></div>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Không có cảnh báo.</p>}
        </PortalCard>
      </div>

      <Section title="Phiếu nộp hồ sơ"><ScopedSubmissions investorId={id} /></Section>
      {!!exam?.candidates.length && (
        <Section title={`Học viên của nhóm ở kỳ sát hạch ${exam.code} (${fmtDate(exam.exam_date)})`}>
          <SimpleTable
            rowKey={(c: UpcomingExamCandidatesItem) => c.enrollment_id}
            rows={exam.candidates}
            cols={[
              { h: 'SBD', c: (c: UpcomingExamCandidatesItem) => c.sbd || '—' },
              { h: 'Học viên', c: (c: UpcomingExamCandidatesItem) => c.full_name },
              { h: 'Nội dung', c: (c: UpcomingExamCandidatesItem) => fmtExamParts(c.exam_parts) || '—' },
              { h: 'Còn phải nộp', c: (c: UpcomingExamCandidatesItem) => (c.fee_due ? fmtMoney(c.fee_due) : <StatusBadge label="Đã nộp" tone="good" />) },
            ] as never}
          />
        </Section>
      )}
      <Section title="Học viên của nhóm"><EnrollmentsTab groupId={id} /></Section>
      <Section title="Xe của nhóm">
        {vehicles.isPending ? <Loading /> : <GroupVehicles vehicles={cars ?? []} warnDays={warnDays} />}
      </Section>
      <Section title="Giáo viên của nhóm">
        {instructors.isPending ? <Loading /> : <GroupInstructors instructors={teachers ?? []} warnDays={warnDays} />}
      </Section>
    </div>
  );
}
