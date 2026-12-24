import { money } from './overview-format';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/premium-controls';
import { Field, Input, Select } from '@/components/shared/Field';
import { hasPermission } from '@/auth/permissions';
import { useOrgModel } from '@/auth/org-meta';
import { getErrorMessage } from '@/utils/error';
import { useAuthStore } from '@/stores/auth';
import { exportDebt, exportPayments } from '@/api/endpoints/finance/finance';
import { useDashboardExam, useDashboardFinance, useDashboardOverview, useDashboardTraining } from '@/api/endpoints/dashboard/dashboard';
import { useListCourses } from '@/api/endpoints/courses/courses';
import { useListInstructors } from '@/api/endpoints/instructors/instructors';
import { MetricCard as StatCard } from '@/components/features/admin/MetricCard';
import { fmtMoney } from '@/components/features/admin/format';
import { downloadCsv } from '@/components/features/admin/download';

const EXPENSE_KINDS: Record<string, string> = {
  FUEL: 'Xăng dầu',
  REPAIR: 'Sửa chữa',
  MAINTENANCE: 'Bảo dưỡng',
  PARTS: 'Phụ tùng',
  OTHER: 'Rửa xe & khác',
};

function DashFilterBar({
  filter,
  setFilter,
  enabled,
}: {
  enabled: boolean;
  filter: { from?: string; to?: string; course_id?: string; instructor_id?: string };
  setFilter: (k: string, v?: string) => void;
}) {
  const perms = useAuthStore((s) => s.permissions);
  const courses = useListCourses(
    { per_page: 100 },
    { query: { enabled: enabled && hasPermission(perms, 'course:read') } },
  );
  const instructors = useListInstructors(
    { per_page: 100 },
    { query: { enabled: enabled && hasPermission(perms, 'instructor:read') } },
  );
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Field label="Từ ngày">
        <Input
          type="date"
          value={filter.from ?? ''}
          onChange={(e) => setFilter('from', e.target.value || undefined)}
        />
      </Field>
      <Field label="Đến ngày">
        <Input
          type="date"
          value={filter.to ?? ''}
          onChange={(e) => setFilter('to', e.target.value || undefined)}
        />
      </Field>
      <Field label="Khóa học">
        <Select
          value={filter.course_id ?? ''}
          onChange={(e) => setFilter('course_id', e.target.value || undefined)}
        >
          <option value="">Mọi khóa</option>
          {(courses.data?.data ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.code}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Giáo viên">
        <Select
          value={filter.instructor_id ?? ''}
          onChange={(e) => setFilter('instructor_id', e.target.value || undefined)}
        >
          <option value="">Mọi giáo viên</option>
          {(instructors.data?.data ?? []).map((i) => (
            <option key={i.id} value={i.id}>
              {i.code} — {i.full_name}
            </option>
          ))}
        </Select>
      </Field>
    </div>
  );
}

// ============================ Tổng quan tài chính ============================

export function FinanceOverviewDetails({ path, year, enabled, canOpen }: { path: (p: string) => string; year: number; enabled: boolean; canOpen: (p: string) => boolean }) {
  const topApprover = useOrgModel() === 'SCHOOL_ATTACHED' ? 'Hiệu trưởng' : 'Chủ sở hữu';
  const [filter, setFilterState] = useState<{
    from?: string;
    to?: string;
    course_id?: string;
    instructor_id?: string;
  }>({});
  const setFilter = (k: string, v?: string) => setFilterState((f) => ({ ...f, [k]: v }));
  const perms = useAuthStore((s2) => s2.permissions);
  const canDash = enabled && hasPermission(perms, 'dashboard:read');
  const start = `${year}-01-01`;
  const end = `${year}-12-31`;
  const scoped = { ...filter, from: filter.from ?? start, to: filter.to ?? end, year };
  const query = useDashboardFinance(scoped, { query: { enabled } });
  const overview = useDashboardOverview(scoped, { query: { enabled: canDash } });
  const training = useDashboardTraining(scoped, { query: { enabled: canDash } });
  const exam = useDashboardExam(scoped, { query: { enabled: canDash } });
  const s = query.data?.data;
  const t = training.data?.data;
  const e = exam.data?.data?.stats;
  const r = overview.data?.data?.resources;
  const canExport = enabled && hasPermission(perms, 'data:export');
  const [finTab, setFinTab] = useState<'obligations' | 'yard' | 'operations'>('obligations');

  return (
    <div className="space-y-5">
      <div className="ops-dashboard-section">
        <h2>Bộ lọc báo cáo</h2>
        <DashFilterBar filter={scoped} setFilter={setFilter} enabled={enabled} />
      </div>

      <div className="ops-dashboard-section">
        <h2>Dòng tiền thực tế</h2>
        {!enabled && <p>Tài khoản chưa có quyền xem</p>}
        {query.isError && <Button onClick={() => void query.refetch()}>Thử tải lại</Button>}
        <div className="ops-finance-focus">
          <StatCard
            className="ops-metric-featured"
            label="Tổng thực thu"
            value={money(s?.total_in)}
            hint="Khoản tiền đã thực nhận"
          />
          <StatCard
            label="Tổng thực chi"
            value={money(s?.total_out)}
            hint="Khoản tiền đã thực chi"
          />
        </div>
      </div>

      <Tabs
        label="Chi tiết phân tích tài chính"
        value={finTab}
        onChange={setFinTab}
        items={[
          { value: 'obligations', label: 'Công nợ & Nghĩa vụ thanh toán' },
          { value: 'yard', label: 'Thu hộ & Tập sân' },
          { value: 'operations', label: 'Chỉ số điều hành' },
        ]}
      />

      {finTab === 'obligations' && enabled && (
        <div className="ops-dashboard-section">
          <h2>Công nợ và nghĩa vụ thanh toán</h2>
          <div className="ops-metric-grid">
            <StatCard label="Phải chi (đã ghi HĐ)" value={money(s?.invoice_expected)} />
            <StatCard
              label="Đã duyệt chưa chi"
              value={money(s?.approved_unpaid)}
              warn={(s?.approved_unpaid ?? 0) > 0}
              hint="Đã duyệt nhưng chưa chi — ghi thực chi tại Hóa đơn"
            />
            <StatCard
              label="Chờ duyệt"
              value={money(s?.invoice_pending)}
              hint={`Giám đốc ${money(s?.invoice_pending_director)} · ${topApprover} ${money(s?.invoice_pending_owner)}`}
            />
            <StatCard
              label="Lệ phí đã thu"
              value={money(s?.exam_fee_collected)}
              hint={`trong đó lệ phí XTN ${money(s?.graduation_fee_collected)}`}
            />
            <StatCard
              label="Đã nộp cơ quan"
              value={money(s?.exam_fee_remitted)}
              hint="thu hộ ≠ doanh thu"
            />
            <StatCard
              label="Công nợ lệ phí"
              value={money(s?.exam_fee_debt)}
              warn={(s?.exam_fee_debt ?? 0) > 0}
            />
            <StatCard
              label="Phiếu nộp còn nợ"
              value={money(s?.submission_expected == null || s.submission_paid == null ? undefined : s.submission_expected - s.submission_paid)}
              hint={`${s?.submission_count ?? 0} phiếu`}
            />
          </div>
          {(s?.expense_by_kind ?? []).length > 0 && (
            <div className="ops-mini-table mt-4"><table>
              <thead>
                <tr className="border-b text-left">
                  <th className="p-2">Nhóm chi phí</th>
                  <th className="p-2 text-right">Số HĐ</th>
                  <th className="p-2 text-right">Thực chi</th>
                </tr>
              </thead>
              <tbody>
                {(s?.expense_by_kind ?? []).map((k) => (
                  <tr key={k.kind} className="border-b last:border-none">
                    <td className="p-2">{EXPENSE_KINDS[k.kind ?? ''] ?? 'Chi phí khác'}</td>
                    <td className="p-2 text-right tabular-nums">{k.count}</td>
                    <td className="p-2 text-right tabular-nums">{fmtMoney(k.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
          {canExport && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    downloadCsv(await exportPayments({ from: scoped.from, to: scoped.to }), 'thanh-toan.csv');
                  } catch (err) {
                    toast.error(getErrorMessage(err));
                  }
                }}
              >
                <Download size={14} /> CSV thanh toán
              </Button>
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    downloadCsv(await exportDebt(), 'cong-no.csv');
                  } catch (err) {
                    toast.error(getErrorMessage(err));
                  }
                }}
              >
                <Download size={14} /> CSV công nợ
              </Button>
            </div>
          )}
        </div>
      )}

      {finTab === 'yard' && enabled && (
        <div className="ops-dashboard-section">
          <h2>Thu hộ và nộp hộ – tập sân</h2>
          <div className="ops-metric-grid">
            <StatCard label="Tập sân — phải thu" value={money(s?.yard_expected)} />
            <StatCard label="GV đã thu hộ" value={money(s?.yard_collected)} hint="chưa phải thực thu" />
            <StatCard label="GV đã nộp TT" value={money(s?.yard_remitted)} hint="thực thu (đã xác nhận)" />
            <StatCard
              label="Chờ xác nhận nộp"
              value={money(s?.yard_remit_pending)}
              hint="GV khai báo — chưa thực thu"
              warn={(s?.yard_remit_pending ?? 0) > 0}
            />
            <StatCard
              label="Tập sân — công nợ"
              value={fmtMoney((s?.yard_expected ?? 0) - (s?.yard_remitted ?? 0))}
            />
          </div>
        </div>
      )}

      {finTab === 'operations' && !canDash && <p>Tài khoản chưa có quyền xem</p>}
      {finTab === 'operations' && canDash && (
        <div className="ops-dashboard-section">
          <h2>Điều hành</h2>
          <div className="ops-metric-grid">
            <StatCard
              label="Khóa học đang mở"
              value={t?.courses_active ?? '—'}
              hint={`tổng ${t?.courses_total ?? 0}`}
            />
            <StatCard
              label="Học viên"
              value={t?.students_total ?? '—'}
              hint={`${t?.enrollments_total ?? 0} lượt ghi danh`}
            />
            <StatCard
              label="Nhà đầu tư"
              value={r?.investors_total ?? '—'}
              hint={`${r?.investors_active ?? 0} đang hợp tác`}
            />
            <StatCard
              label="Xe / Giáo viên"
              value={`${r?.vehicles_total ?? '—'} / ${r?.instructors_total ?? '—'}`}
            />
            <StatCard label="Kỳ sát hạch" value={e?.official_sessions ?? '—'} />
            <StatCard label="Lượt thi" value={e?.attempts ?? '—'} hint={`${e?.unique_students ?? 0} thí sinh`} />
            <StatCard label="Đạt / Trượt" value={`${e?.pass ?? 0} / ${e?.fail ?? 0}`} hint="theo lượt thi" />
            <StatCard label="Thi lại" value={e?.retake ?? '—'} />
          </div>
          {t?.by_workflow_step && (
            <p className="mt-3 text-xs text-muted-foreground">
              Ghi danh theo bước quy trình:{' '}
              {Object.entries(t.by_workflow_step as Record<string, number>)
                .sort(([a], [b]) => Number(a) - Number(b))
                .map(([k, v]) => `B${k}: ${v}`)
                .join(' · ')}
            </p>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-3 text-sm">
        {canOpen('submissions') && <Link className="text-primary underline" to={path('submissions')}>Phiếu nộp hồ sơ</Link>}
        {canOpen('expenses') && <Link className="text-primary underline" to={path('expenses')}>Hóa đơn phương tiện</Link>}
        {canOpen('transactions') && <Link className="text-primary underline" to={path('transactions')}>Sổ cái giao dịch</Link>}
        {canOpen('reconcile') && <Link className="text-primary underline" to={path('reconcile')}>Đối soát tài chính</Link>}
        {canOpen('finance-alerts') && <Link className="text-primary underline" to={path('finance-alerts')}>Cảnh báo tài chính</Link>}
        {canOpen('yard-bookings') && <Link className="text-primary underline" to={path('yard-bookings')}>Giờ tập sân</Link>}
      </div>
    </div>
  );
}

// ============================ Sổ cái giao dịch ============================
