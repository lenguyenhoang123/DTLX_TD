import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/premium-controls';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { useAuthStore } from '@/stores/auth';
import { queryClient } from '@/lib/query-client';
import { useDashboardMe, useDashboardFinance, useDashboardQuality } from '@/api/endpoints/dashboard/dashboard';
import { useListFinancialAlerts, useListInvoices, useApproveInvoice, useRejectInvoice } from '@/api/endpoints/finance/finance';
import { canAccessUserPage, hasPermission } from '@/auth/permissions';
import type { FinancialAlert, InvoiceView, OwnerDashboard, QualityReport } from '@/api/models';
import { fmtDate, fmtInlineMoney, fmtMoney } from '@/components/features/admin/format';
import { StatusBadge } from '@/components/features/admin/common';
import { Tile, Section, SimpleTable } from '@/components/features/admin/portals/portal-components';
import { fmtPct, fmtPctRaw } from '@/components/features/admin/portals/portal-format';

export function MyCenterPage() {
  const user = useAuthStore((s) => s.user);
  const perms = useAuthStore((s) => s.permissions);
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const range = useMemo(
    () => ({ from: `${year}-01-01`, to: `${year}-12-31` }),
    [year],
  );
  const me = useDashboardMe(range);
  const dash = me.data?.data as OwnerDashboard | undefined;
  const fin = useDashboardFinance(range);
  const f = fin.data?.data;
  const quality = useDashboardQuality(range);
  const q = quality.data?.data as QualityReport | undefined;
  const alerts = useListFinancialAlerts();

  const canApproveLarge = hasPermission(perms, 'owner:approve_large');
  const canFinDetail = hasPermission(perms, 'owner:finance_detail');
  const canDebtView = hasPermission(perms, 'owner:debt_view');
  const canReportDl = hasPermission(perms, 'owner:report_download');
  const hasSalaryView = hasPermission(perms, 'owner:salary_view');

  // Tầng OWNER — chỉ khoản BE gắn required_tier=OWNER mới duyệt được;
  // hóa đơn tầng DIRECTOR vẫn ẩn (BE cũng reject nếu duyệt nhầm).
  const pendingOwner = useListInvoices(
    { status: 'PENDING', per_page: 50 },
    { query: { enabled: canApproveLarge } },
  );
  const ownerQueue = (pendingOwner.data?.data ?? []).filter(
    (i: InvoiceView) => i.required_tier === 'OWNER',
  );
  const approve = useApproveInvoice();
  const reject = useRejectInvoice();
  const [rejecting, setRejecting] = useState<InvoiceView | null>(null);
  const [reason, setReason] = useState('');
  const invalidateInvoices = () => {
    void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance/invoices'] });
    void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance/alerts'] });
    void queryClient.invalidateQueries({ queryKey: ['/api/v1/dashboard/finance'] });
  };

  const sess = dash?.latest_session;
  const belowTarget = (q?.instructors ?? []).filter((i) => i.below_target === true);
  const alertsList = (alerts.data?.data ?? []) as FinancialAlert[];
  const [tab, setTab] = useState<'overview' | 'finance' | 'quality'>('overview');

  return (
    <div className="space-y-5">
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">Tổng quan chủ sở hữu</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Dữ liệu tổng hợp theo quyền Chủ sở hữu — không hiển thị hồ sơ cá nhân.
          </p>
        </div>
        <Field label="Năm" className="w-32">
          <Select
            aria-label="Lọc theo năm"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {Array.from({ length: 5 }, (_, i) => thisYear - i).map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>
        </Field>
      </header>

      <Tabs
        label="Phân hệ chủ sở hữu"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'overview', label: `Tổng quan & Lưu lượng${alertsList.length ? ` (${alertsList.length} cảnh báo)` : ''}` },
          { value: 'finance', label: `Tài chính & Phê duyệt${canApproveLarge && ownerQueue.length ? ` (${ownerQueue.length})` : ''}` },
          { value: 'quality', label: 'Chất lượng đào tạo' },
        ]}
      />

      {tab === 'overview' && (
        <>
          <Section title="Hoạt động đào tạo & sát hạch">
            {me.isPending ? (
              <Loading />
            ) : me.isError ? (
              <p role="alert" className="text-sm text-destructive">
                {getErrorMessage(me.error)}
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Tile label="HV đang học (bước 1–5)" value={String(dash?.students_in_training ?? 0)} />
                <Tile
                  label="HV chờ sát hạch (bước 6–7)"
                  value={String(dash?.students_await_exam ?? 0)}
                />
                <Tile label="HV đang thi lại (bước 8)" value={String(dash?.students_retaking ?? 0)} />
                <Tile
                  label={`Tỷ lệ đạt kỳ gần nhất${sess?.session_code ? ` — ${sess.session_code}` : ''}`}
                  value={sess ? fmtPctRaw(sess.pass_rate) : '—'}
                  sub={
                    sess
                      ? `${fmtDate(sess.exam_date)} · ${sess.pass ?? 0}/${(sess.pass ?? 0) + (sess.fail ?? 0)} đạt`
                      : 'Chưa có kỳ SH có kết quả'
                  }
                />
              </div>
            )}
          </Section>

          <Section title="Lưu lượng">
            <div className="grid gap-3 sm:grid-cols-3">
              <Tile
                label="Lưu lượng được phép"
                value={dash?.quota_allowed == null ? '—' : String(dash.quota_allowed)}
                sub={dash?.quota_allowed == null ? 'Chưa thiết lập hạn mức lưu lượng tối đa' : undefined}
              />
              <Tile label="Đã phân bổ" value={String(dash?.quota_allocated ?? 0)} />
              <Tile label="Đã nộp (sử dụng)" value={String(dash?.quota_submitted ?? 0)} />
            </div>
          </Section>

          <Section title="Cảnh báo">
            {alerts.isPending ? (
              <Loading />
            ) : alerts.isError ? (
              <p role="alert" className="text-sm text-destructive">
                {getErrorMessage(alerts.error)}
              </p>
            ) : alertsList.length === 0 ? (
              <EmptyState title="Không có cảnh báo" />
            ) : (
              <ul className="space-y-1.5">
                {alertsList.map((a, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 rounded-md border bg-card px-3 py-2 text-sm">
                    <span>{fmtInlineMoney(a.message ?? a.type)}</span>
                    <StatusBadge
                      label={a.severity === 'warning' ? 'Cần xử lý' : 'Thông tin'}
                      tone={a.severity === 'warning' ? 'warn' : 'muted'}
                    />
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </>
      )}

      {tab === 'finance' && (
        <>
          <Section title="Tài chính tổng hợp">
            {fin.isPending ? (
              <Loading />
            ) : fin.isError ? (
              <p role="alert" className="text-sm text-destructive">
                {getErrorMessage(fin.error)}
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Tile label="Thực thu" value={fmtMoney(f?.total_in)} />
                <Tile label="Thực chi" value={fmtMoney(f?.total_out)} />
                <Tile label="Phải thu hồ sơ" value={fmtMoney(f?.submission_expected)} sub={`Đã thu ${fmtMoney(f?.submission_paid)}`} />
                <Tile
                  label="Hóa đơn chờ duyệt"
                  value={fmtMoney(f?.invoice_pending)}
                  sub={`GĐ ${fmtMoney(f?.invoice_pending_director)} · CSH ${fmtMoney(f?.invoice_pending_owner)}`}
                />
              </div>
            )}
            {(canFinDetail || canDebtView || canReportDl) && (
              <div className="flex flex-wrap gap-2 pt-1 text-sm">
                {canFinDetail && (
                  <Button asChild variant="outline">
                    <Link to="/transactions">Sổ thu chi</Link>
                  </Button>
                )}
                {canDebtView && (
                  <Button asChild variant="outline">
                    <Link to="/reconcile">Đối soát & công nợ</Link>
                  </Button>
                )}
                {canReportDl && (
                  <Button asChild variant="outline">
                    <Link to="/submissions">Xuất phiếu nộp / báo cáo</Link>
                  </Button>
                )}
              </div>
            )}
            {!canFinDetail && !canDebtView && !canReportDl && (
              <p className="text-xs text-muted-foreground">
                Chưa được cấp quyền mở rộng xem chi tiết tài chính — chỉ hiển thị số tổng hợp.
              </p>
            )}
          </Section>

          {canApproveLarge && (
            <Section title="Hóa đơn cần Chủ sở hữu duyệt">
              {pendingOwner.isPending ? (
                <Loading />
              ) : ownerQueue.length === 0 ? (
                <EmptyState title="Không có hóa đơn chờ duyệt" />
              ) : (
                <SimpleTable
                  rowKey={(r: InvoiceView) => r.id ?? ''}
                  rows={ownerQueue}
                  cols={
                    [
                      { h: 'Mã', c: (r: InvoiceView) => r.id?.slice(0, 8) },
                      { h: 'Đối tượng', c: (r: InvoiceView) => r.investor_name ?? r.paid_by ?? '—' },
                      { h: 'Số tiền', c: (r: InvoiceView) => fmtMoney(r.amount) },
                      {
                        h: 'Thao tác',
                        c: (r: InvoiceView) => (
                          <div className="flex gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={approve.isPending}
                              onClick={() =>
                                approve.mutate(
                                  { id: r.id! },
                                  {
                                    onSuccess: () => {
                                      toast.success('Đã duyệt hóa đơn');
                                      invalidateInvoices();
                                    },
                                    onError: (e) => toast.error(getErrorMessage(e)),
                                  },
                                )
                              }
                            >
                              Duyệt
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => setRejecting(r)}>
                              Từ chối
                            </Button>
                          </div>
                        ),
                      },
                    ] as never
                  }
                />
              )}
            </Section>
          )}

          {hasSalaryView && (
            <Section title="Lương & ngân sách">
              <div className="flex flex-wrap gap-2 text-sm">
                {canAccessUserPage(user, 'payroll', perms) && (
                  <Button asChild variant="outline">
                    <Link to="/payroll">Bảng lương & bảo hiểm nhân viên</Link>
                  </Button>
                )}
                {canAccessUserPage(user, 'budgets', perms) && (
                  <Button asChild variant="outline">
                    <Link to="/budgets">Ngân sách & dự toán năm</Link>
                  </Button>
                )}
                {canAccessUserPage(user, 'finance-reports', perms) && (
                  <Button asChild variant="outline">
                    <Link to="/finance-reports">Báo cáo tài chính tổng hợp</Link>
                  </Button>
                )}
              </div>
            </Section>
          )}
        </>
      )}

      {tab === 'quality' && (
        <Section title="Chất lượng đào tạo">
          {quality.isPending ? (
            <Loading />
          ) : quality.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {getErrorMessage(quality.error)}
            </p>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Tile
                  label="Đạt lần đầu"
                  value={fmtPct(q?.attempts?.first_attempt_pass_rate)}
                  sub={`${q?.attempts?.first_attempt_pass ?? 0}/${q?.attempts?.first_attempt_denom ?? 0} lượt đầu`}
                />
                <Tile
                  label="Chỉ tiêu đạt"
                  value={
                    q?.targets?.first_attempt_pass_target == null
                      ? 'Chưa cấu hình'
                      : fmtPct(q.targets.first_attempt_pass_target)
                  }
                  sub="Ngưỡng chỉ tiêu chất lượng trung tâm"
                />
                <Tile
                  label="Hài lòng TB"
                  value={q?.satisfaction?.avg_score == null ? '—' : `${q.satisfaction.avg_score.toFixed(2)}/5`}
                  sub={`${q?.satisfaction?.responded ?? 0}/${q?.satisfaction?.surveyed ?? 0} phản hồi`}
                />
                <Tile
                  label="GV dưới chỉ tiêu"
                  value={q?.targets_configured ? String(belowTarget.length) : '—'}
                  sub={q?.targets_configured ? undefined : 'Chưa cấu hình chỉ tiêu — không xếp GV'}
                />
              </div>
              {q?.targets_configured && belowTarget.length > 0 && (
                <SimpleTable
                  rowKey={(r: { instructor_id?: string }) => r.instructor_id ?? ''}
                  rows={belowTarget}
                  cols={
                    [
                      { h: 'Giáo viên', c: (r: { instructor_name?: string }) => r.instructor_name },
                      {
                        h: 'Đạt lần đầu',
                        c: (r: { first_attempt_pass_rate?: number | null; first_attempt_pass?: number; first_attempt_denom?: number }) =>
                          `${fmtPct(r.first_attempt_pass_rate)} (${r.first_attempt_pass ?? 0}/${r.first_attempt_denom ?? 0})`,
                      },
                    ] as never
                  }
                />
              )}
            </>
          )}
        </Section>
      )}

      <FormDialog
        open={!!rejecting}
        onOpenChange={(o) => !o && setRejecting(null)}
        title="Từ chối hóa đơn"
        description={`Hóa đơn ${rejecting?.id?.slice(0, 8) ?? ''} — ${fmtMoney(rejecting?.amount)}`}
      >
        <Field label="Lý do từ chối" required>
          <Input
            value={reason}
            maxLength={300}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Lý do…"
          />
        </Field>
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="outline" onClick={() => setRejecting(null)}>
            Huỷ
          </Button>
          <Button
            disabled={reject.isPending}
            onClick={() =>
              reject.mutate(
                { id: rejecting!.id!, data: { reason: reason || undefined } },
                {
                  onSuccess: () => {
                    toast.success('Đã từ chối hóa đơn');
                    setRejecting(null);
                    setReason('');
                    invalidateInvoices();
                  },
                  onError: (e) => toast.error(getErrorMessage(e)),
                },
              )
            }
          >
            Từ chối
          </Button>
        </div>
      </FormDialog>
    </div>
  );
}

/* ================= INVESTOR — Nhóm của tôi ================= */

/** Phần lẻ chuyển khóa sau của NĐT trong 1 khóa — tổng
 * quota_allocations.next_remainder (đã scope về nhóm mình). */