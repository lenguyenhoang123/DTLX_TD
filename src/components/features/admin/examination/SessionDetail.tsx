import { useState } from 'react';
import { Download, Plus, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { CopyTableButton } from '@/components/shared/CopyTableButton';
import { printPages, printTableHtml } from '@/lib/print';
import { Can } from '@/auth/PermissionGuard';
import { hasPermission, isAggregateOnlyRole, isEntityScopedRole } from '@/auth/permissions';
import { customInstance } from '@/api/mutator/custom-instance';
import { sanitizeCell } from '@/lib/clipboard';
import { useAuthStore } from '@/stores/auth';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { StatusBadge } from '@/components/features/admin/common';
import { fmtDate } from '@/components/features/admin/format';
import { exportExamCandidates, useConfirmExamResultsImport, useConfirmExamSession, useConfirmSbdImport, useExamSessionStats, useListExamCandidates, useListExamRetakes, usePreviewExamResultsImport, usePreviewSbdImport, useRemoveExamCandidate } from '@/api/endpoints/examination/examination';
import { useExamSessionFees } from '@/api/endpoints/exam-fees/exam-fees';
import type { ExamCandidateView, ExamFeeRemitView, ExamSession } from '@/api/models';
import { panel, SESSION_STATUS, SESSION_TONE, RESULT_LABELS, RESULT_TONE, ELIGIBILITY_LABELS, ELIGIBILITY_TONE, partLabel, parseParts, sessionTabs, candidateColumns, candidateWarnings, resultOverview } from '@/components/features/admin/examination/exam-meta';
import type { SessionTabKey } from '@/components/features/admin/examination/exam-meta';
import { ResultDialog } from '@/components/features/admin/examination/ResultDialog';
import { SessionImportCard } from '@/components/features/admin/examination/SessionImportCard';
import { AddCandidateDialog } from '@/components/features/admin/examination/AddCandidateDialog';
import { PayFeeDialog } from '@/components/features/admin/examination/PayFeeDialog';
import { RemitExamFeeDialog } from '@/components/features/admin/examination/RemitExamFeeDialog';
import { RecordHistoryTab } from '@/components/features/admin/operations/audit/RecordHistoryTab';

const filingHeaders = ['SBD', 'Họ và tên', 'Số CCCD', 'Năm sinh', 'Hạng', 'Nội dung'];
type FilingCandidate = {
  sbd?: string;
  full_name: string;
  cccd_number?: string;
  birth_year?: number;
  license_class: string;
  exam_parts?: string;
};

export function SessionDetail({ session: sourceSession }: { session: ExamSession }) {
  const [confirmedHere, setConfirmedHere] = useState<string | null>(null);
  const session: ExamSession =
    sourceSession.id && sourceSession.id === confirmedHere
      ? { ...sourceSession, status: 'CONFIRMED' }
      : sourceSession;
  const isGrad = session.session_type === 'GRADUATION';
  const candidates = useListExamCandidates(session.id ?? '');
  const stats = useExamSessionStats(session.id ?? '');
  const [tab, setTab] = useState<SessionTabKey>('list');
  const retakes = useListExamRetakes(session.id ?? '', {
    query: { enabled: !isGrad && tab === 'retakes' },
  });
  const confirm = useConfirmExamSession();
  const remove = useRemoveExamCandidate();
  const [addOpen, setAddOpen] = useState(false);
  const [resultFor, setResultFor] = useState<ExamCandidateView | null>(null);
  const [payFor, setPayFor] = useState<ExamCandidateView | null>(null);
  const [removing, setRemoving] = useState<ExamCandidateView | null>(null);
  const [remitOpen, setRemitOpen] = useState(false);
  const [remitView, setRemitView] = useState<ExamFeeRemitView | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [feeDebtOnly, setFeeDebtOnly] = useState(false);
  const fees = useExamSessionFees(session.id ?? '', {
    query: { enabled: tab === 'fees' },
  });
  const [exporting, setExporting] = useState(false);
  const permissions = useAuthStore((s) => s.permissions);
  const user = useAuthStore((s) => s.user);
  const editable = session.status === 'OPEN';
  // [BUG-05] Thu lệ phí = finance:write (POST exam-candidates/:id/payments);
  // INVESTOR có finance:write nhưng bị BE chặn ghi thu (scoped) → ẩn nút.
  const canCollectFee =
    hasPermission(permissions, 'finance:write') && !isEntityScopedRole(user?.role);
  const canExportFiling = session.session_type === 'OFFICIAL_EXAM' &&
    permissions.has('exam:read') && permissions.has('exam:manage') &&
    !isEntityScopedRole(user?.role) && !isAggregateOnlyRole(user?.role);

  const loadFilingRows = async (format: 'clipboard' | 'csv' | 'print') => {
    if (!session.id || !canExportFiling) return [];
    const response = await customInstance<{ data: FilingCandidate[] }>({
      method: 'POST',
      url: `/api/v1/exam-sessions/${session.id}/candidates/filing-export`,
      data: { format },
    });
    return response.data.map((row) => [
      row.sbd ?? '', row.full_name,
      format === 'clipboard' && row.cccd_number?.startsWith('0') ? "'" + row.cccd_number : (row.cccd_number ?? ''),
      row.birth_year ?? '',
      row.license_class, parseParts(row.exam_parts).map(partLabel).join(' → '),
    ]);
  };

  const exportFiling = async (format: 'csv' | 'print') => {
    setExporting(true);
    try {
      const rows = await loadFilingRows(format);
      if (format === 'print') {
        await printPages(printTableHtml({
          title: 'Danh sách đăng ký dự sát hạch',
          subtitle: [session.code, session.name, fmtDate(session.exam_date)].filter(Boolean).join(' · '),
          headers: filingHeaders,
          rows,
        }));
        return;
      }
      const csv = [filingHeaders, ...rows].map((r) =>
        r.map((cell) => `"${sanitizeCell(cell).replaceAll('"', '""')}"`).join(','),
      ).join('\r\n');
      const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${session.code ?? 'ky-thi'}-dang-ky-sat-hach.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const onExport = async () => {
    if (!session.id || exporting) return;
    setExporting(true);
    try {
      const csv = await exportExamCandidates(session.id);
      const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${session.code ?? 'ky-thi'}-danh-sach.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Đã xuất danh sách (nội bộ)');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const onConfirm = async () => {
    if (!session.id || !editable || confirm.isPending || !hasPermission(permissions, 'exam:manage'))
      return;
    try {
      await confirm.mutateAsync({ id: session.id });
      setConfirmedHere(session.id);
      toast.success('Đã chốt kết quả kỳ thi.');
      setConfirmOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/exam-sessions'] });
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/enrollments'] });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const s = stats.data?.data;
  const overview = resultOverview(candidates.data?.data ?? []);
  const sbdPreview = usePreviewSbdImport();
  const sbdConfirm = useConfirmSbdImport();
  const resPreview = usePreviewExamResultsImport();
  const resConfirm = useConfirmExamResultsImport();

  return (
    <div className="space-y-4">
      <div className="ops-panel">
        <div className="ops-panel-head flex-wrap">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2>
                {session.code}
                {session.name ? ` — ${session.name}` : ''}
              </h2>
              <StatusBadge
                label={SESSION_STATUS[session.status ?? ''] ?? session.status}
                tone={SESSION_TONE[session.status ?? ''] ?? 'muted'}
              />
              {!!session.license_classes?.length && (
                <StatusBadge label={'Hạng: ' + session.license_classes.join(', ')} tone="muted" />
              )}
            </div>
            <p>
              {fmtDate(session.exam_date)}
              {session.exam_date_2 ? ` → ${fmtDate(session.exam_date_2)}` : ''}
              {session.exam_time ? ` · ${session.exam_time}` : ''}
              {session.location ? ` · ${session.location}` : ''}
              {session.reg_date ? ` · ĐK CSGT: ${fmtDate(session.reg_date)}` : ''}
            </p>
          </div>
          <div className="ops-heading-actions">
            <Can permission="exam:manage">
              <Button
                onClick={() => setAddOpen(true)}
                disabled={
                  session.status === 'CONFIRMED' ||
                  session.status === 'CANCELLED' ||
                  (!editable && !isGrad)
                }
              >
                <Plus size={15} />
                {isGrad ? 'Thêm học viên' : 'Thêm học viên đủ điều kiện'}
              </Button>
            </Can>
            <Button variant="outline" onClick={onExport} disabled={exporting}>
              <Download size={15} />
              Xuất danh sách nội bộ
            </Button>
            {canExportFiling && (
              <>
                <Button variant="outline" onClick={() => void exportFiling('csv')} disabled={exporting}>
                  Xuất CSV đăng ký sát hạch
                </Button>
                <CopyTableButton label="Sao chép danh sách dự sát hạch" scope="filtered"
                  headers={filingHeaders} rows={() => loadFilingRows('clipboard')} />
                <Button variant="outline" onClick={() => void exportFiling('print')} disabled={exporting}>
                  In danh sách đăng ký sát hạch
                </Button>
              </>
            )}
            {/* HDSD §16: "Bấm Sao chép danh sách dự sát hạch khi cần
                gửi danh sách." */}
            <CopyTableButton
              label="Sao chép danh sách nội bộ"
              scope="filtered"
              headers={[
                'Mã HV',
                'Họ tên',
                'Khoá',
                isGrad ? 'Điều kiện' : 'SBD',
                'Phần thi',
                'Lệ phí phải thu',
                'Lệ phí đã thu',
                'Kết quả',
              ]}
              rows={() =>
                (candidates.data?.data ?? []).map((c) => [
                  c.student_code ?? '',
                  c.full_name ?? '',
                  c.course_code ?? '',
                  isGrad
                    ? (ELIGIBILITY_LABELS[c.eligibility?.status ?? ''] ??
                      c.eligibility?.status ??
                      '')
                    : (c.sbd ?? ''),
                  parseParts(c.exam_parts).map(partLabel).join(' → '),
                  c.fee_amount ?? '',
                  c.fee_paid ?? '',
                  c.result_status ? (RESULT_LABELS[c.result_status] ?? c.result_status) : '',
                ])
              }
            />
            {/* ORM-082 — báo cáo tổng hợp kỳ cho Giám đốc: thống kê
                + danh sách kết quả, in nội bộ (không phải biểu mẫu Sở). */}
            <Button
              variant="outline"
              onClick={() => {
                const meta = [
                  session.code,
                  session.name,
                  fmtDate(session.exam_date),
                  session.location,
                ]
                  .filter(Boolean)
                  .join(' · ');
                const statRows = s
                  ? [
                      ['Tổng danh sách', s.total_candidates ?? 0],
                      ...(isGrad ? [] : [['Có SBD', s.with_sbd ?? 0]]),
                      ['Có kết quả', s.with_result ?? 0],
                      ['Đạt', s.pass ?? 0],
                      ['Không đạt', s.fail ?? 0],
                      [
                        'Lệ phí phải thu / đã thu / còn nợ',
                        `${(s.total_fee ?? 0).toLocaleString('vi-VN')}đ / ${(
                          s.total_paid ?? 0
                        ).toLocaleString('vi-VN')}đ / ${(s.total_debt ?? 0).toLocaleString(
                          'vi-VN',
                        )}đ`,
                      ],
                    ]
                  : [];
                void printPages(
                  printTableHtml({
                    title: `Báo cáo tổng hợp kỳ ${isGrad ? 'tốt nghiệp' : 'sát hạch'}`,
                    subtitle: meta,
                    headers: ['Chỉ số', 'Giá trị'],
                    rows: statRows,
                    draftNote: 'Bản in nội bộ — không phải biểu mẫu cơ quan quản lý',
                  }) +
                    printTableHtml({
                      title: 'Danh sách kết quả',
                      subtitle: session.code ?? '',
                      headers: [
                        'Mã HV',
                        'Họ tên',
                        'Khoá',
                        isGrad ? 'Điều kiện' : 'SBD',
                        'Kết quả',
                      ],
                      rows: (candidates.data?.data ?? []).map((c) => [
                        c.student_code ?? '',
                        c.full_name ?? '',
                        c.course_code ?? '',
                        isGrad
                          ? (ELIGIBILITY_LABELS[c.eligibility?.status ?? ''] ?? '')
                          : (c.sbd ?? ''),
                        c.result_status
                          ? (RESULT_LABELS[c.result_status] ?? c.result_status)
                          : '',
                      ]),
                    }),
                );
              }}
            >
              <Printer size={15} />
              In báo cáo tổng hợp
            </Button>
            <Can permission="exam:manage">
              <Button
                variant="warning"
                onClick={() => setConfirmOpen(true)}
                disabled={session.status !== 'OPEN' || confirm.isPending}
              >
                Chốt kỳ
              </Button>
            </Can>
          </div>
        </div>
        <div className="ops-panel-body space-y-4">
          {s && (
            <div className="flex flex-wrap gap-2 text-sm">
              <StatusBadge label={`${s.total_candidates ?? 0} danh sách`} tone="muted" />
              {!isGrad && <StatusBadge label={`${s.with_sbd ?? 0} có SBD`} tone="muted" />}
              <StatusBadge label={`${s.with_result ?? 0} có KQ`} tone="muted" />
              <StatusBadge label={`${s.pass ?? 0} đạt`} tone="good" />
              <StatusBadge label={`${s.fail ?? 0} không đạt`} tone="bad" />
              {!isGrad && (
                <StatusBadge
                  label={`Nợ phí ${(s.total_debt ?? 0).toLocaleString('vi-VN')}đ`}
                  tone={(s.total_debt ?? 0) > 0 ? 'warn' : 'good'}
                />
              )}
            </div>
          )}
          <div className="ui-tabs mb-0" role="tablist" aria-label="Phân mục kỳ thi">
            {sessionTabs(isGrad, hasPermission(permissions, 'data:import')).map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                aria-pressed={tab === t.key}
                onClick={() => setTab(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {(isGrad || tab === 'list') && (
        <div className="ops-data-table">
          {!isGrad && hasPermission(permissions, 'data:import') && (
            <div className="ops-table-toolbar">
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => setImportOpen((v) => !v)}>
                  Nhập tệp số báo danh
                </Button>
              </div>
            </div>
          )}
          {!isGrad && importOpen && (
            <div className="p-3">
              {session.status === 'CONFIRMED' || session.status === 'CANCELLED' ? (
                <p className="text-sm text-muted-foreground">Kỳ đã đóng, không thể nhập thêm dữ liệu.</p>
              ) : (
                <SessionImportCard
                  title="Nhập danh sách số báo danh"
                  description="Tên cột Excel: student_code (mã học viên hoặc số CCCD), sbd; cột tuỳ chọn cccd. Không cho phép nhập khi kỳ thi đã chốt."
                  preview={sbdPreview}
                  confirm={sbdConfirm}
                  sessionId={session.id ?? ''}
                />
              )}
            </div>
          )}
          <div className="ops-table-scroll">
            <table>
              <thead>
                <tr>
                  {candidateColumns(isGrad).map((col) => (
                    <th key={col} className={col === 'Thao tác' ? 'text-right' : undefined}>
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(candidates.data?.data ?? []).map((c) => {
                  const warnings = candidateWarnings(c, { official: !isGrad });
                  return (
                    <tr key={c.id}>
                      {!isGrad && (
                        <td>
                          <span className="font-mono font-semibold">{c.sbd || '—'}</span>
                        </td>
                      )}
                      <td>
                        <p className="font-semibold text-foreground">{c.student_code}</p>
                        <p className="text-xs text-muted-foreground">{c.full_name}</p>
                      </td>
                      <td className="text-xs font-medium">{c.course_code ?? '—'}</td>
                      {isGrad && (
                        <td>
                          <StatusBadge
                            label={
                              ELIGIBILITY_LABELS[c.eligibility?.status ?? ''] ??
                              c.eligibility?.status ??
                              '—'
                            }
                            tone={ELIGIBILITY_TONE[c.eligibility?.status ?? ''] ?? 'muted'}
                          />
                        </td>
                      )}
                      <td className="text-xs">
                        {c.license_class || session.license_classes?.join(', ') || '—'}
                      </td>
                      <td className="text-xs">
                        {parseParts(c.exam_parts).map(partLabel).join(' → ') || '—'}
                      </td>
                      <td className="text-xs">
                        {c.instructor_name || '—'}
                        <span className="block text-muted-foreground">
                          {c.investor_name || '—'}
                        </span>
                      </td>
                      <td>
                        {warnings.length ? (
                          <div className="flex flex-wrap gap-1">
                            {warnings.map((w) => (
                              <span key={w.key} title={w.title}>
                                <StatusBadge label={w.label} tone={w.tone} />
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="text-xs font-mono">
                        {(c.fee_amount ?? 0).toLocaleString('vi-VN')}đ /{' '}
                        {(c.fee_paid ?? 0).toLocaleString('vi-VN')}đ
                        {(c.fee_amount ?? 0) > (c.fee_paid ?? 0) && (
                          <span className="block font-sans font-semibold text-warning">
                            Nợ {((c.fee_amount ?? 0) - (c.fee_paid ?? 0)).toLocaleString('vi-VN')}đ
                          </span>
                        )}
                      </td>
                      <td>
                        {c.result_status ? (
                          <StatusBadge
                            label={RESULT_LABELS[c.result_status] ?? c.result_status}
                            tone={RESULT_TONE[c.result_status] ?? 'muted'}
                          />
                        ) : (
                          <span className="text-xs text-muted-foreground">Chưa có</span>
                        )}
                      </td>
                      <td>
                        <div className="ui-row-actions justify-end">
                          <Button
                            variant={editable && hasPermission(permissions, 'exam:manage') ? 'soft' : 'outline'}
                            size="sm"
                            onClick={() => setResultFor(c)}
                          >
                            {editable && hasPermission(permissions, 'exam:manage')
                              ? 'Ghi kết quả'
                              : 'Xem kết quả'}
                          </Button>
                          {canCollectFee && (
                            <Button variant="outline" size="sm" onClick={() => setPayFor(c)}>
                              Thu phí
                            </Button>
                          )}
                          <Can permission="exam:manage">
                            <Button
                              variant="outline"
                              size="sm"
                              className="border-destructive/30 text-destructive hover:bg-destructive-soft"
                              disabled={!editable}
                              onClick={() => setRemoving(c)}
                            >
                              Loại khỏi kỳ
                            </Button>
                          </Can>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!candidates.data?.data?.length && (
                  <tr>
                    <td
                      colSpan={candidateColumns(isGrad).length}
                      className="p-6 text-center text-muted-foreground"
                    >
                      {candidates.isPending ? 'Đang tải...' : 'Chưa có danh sách.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!isGrad && tab === 'retakes' && (
        <div className="ops-data-table">
          <div className="ops-table-toolbar">
            <div>
              <h3 className="font-display text-sm font-bold">Thi lại &amp; bảo lưu</h3>
              <p className="text-xs text-muted-foreground">
                Thời hạn bảo lưu tính theo cấu hình của trung tâm. Thí sinh vắng thi phải dự thi lại toàn bộ
                các phần đã đăng ký.
              </p>
            </div>
            <CopyTableButton
              label="Sao chép danh sách thi lại"
              scope="filtered"
              headers={['Học viên', 'Trạng thái', 'Phần phải thi lại', 'Còn bảo lưu', 'Hết bảo lưu', 'Lệ phí dự kiến']}
              rows={() =>
                (retakes.data?.data ?? []).map((r) => [
                  `${r.student_code ?? ''} ${r.full_name ?? ''}`.trim(),
                  r.absent ? 'Vắng thi' : 'Không đạt',
                  (r.parts_to_retake ?? []).map(partLabel).join(', '),
                  (r.retained_valid ?? []).map(partLabel).join(', '),
                  (r.retained_expired ?? []).map(partLabel).join(', '),
                  r.fee_estimate != null
                    ? `${r.fee_estimate.toLocaleString('vi-VN')}đ`
                    : 'Chưa cấu hình phí',
                ])
              }
            />
          </div>
          <div className="ops-table-scroll">
            <table>
              <thead>
                <tr>
                  {['Học viên', 'Trạng thái', 'Phần phải thi lại', 'Còn bảo lưu', 'Hết bảo lưu', 'Lệ phí dự kiến'].map(
                    (c) => (
                      <th key={c}>{c}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {(retakes.data?.data ?? []).map((r) => (
                  <tr key={r.candidate_id}>
                    <td className="font-medium">
                      {r.student_code} {r.full_name}
                    </td>
                    <td>
                      <StatusBadge
                        label={r.absent ? 'Vắng thi' : 'Không đạt'}
                        tone={r.absent ? 'warn' : 'bad'}
                      />
                    </td>
                    <td className="text-xs">
                      {(r.parts_to_retake ?? []).map(partLabel).join(', ') || '—'}
                    </td>
                    <td className="text-xs font-medium text-success">
                      {(r.retained_valid ?? []).map(partLabel).join(', ') || '—'}
                    </td>
                    <td className="text-xs font-medium text-destructive">
                      {(r.retained_expired ?? []).map(partLabel).join(', ') || '—'}
                    </td>
                    <td className="font-mono text-xs">
                      {/* ORM-101 — lệ phí thi lại tính theo Cài đặt (fees.schedule); null = chưa cấu hình. */}
                      {r.fee_estimate != null ? (
                        `${r.fee_estimate.toLocaleString('vi-VN')}đ`
                      ) : (
                        <span className="font-sans text-muted-foreground">Chưa cấu hình phí</span>
                      )}
                    </td>
                  </tr>
                ))}
                {!retakes.data?.data?.length && (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-muted-foreground">
                      Không có thí sinh thi lại.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'history' && session.id && (
        <RecordHistoryTab entityType="exam_sessions" entityId={session.id} />
      )}
      {tab === 'fees' && (
        <div className="space-y-4">
          <div className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold">
                {isGrad ? 'Lệ phí xét tốt nghiệp' : 'Công nợ lệ phí sát hạch'}
              </h3>
              {fees.data?.data && (
                <div className="flex flex-wrap gap-2 text-sm">
                  <StatusBadge
                    label={`Phải thu ${(fees.data.data.total_fee ?? 0).toLocaleString('vi-VN')}đ`}
                    tone="muted"
                  />
                  <StatusBadge
                    label={`Đã thu ${(fees.data.data.total_paid ?? 0).toLocaleString('vi-VN')}đ`}
                    tone="good"
                  />
                  <StatusBadge
                    label={`Nợ ${(fees.data.data.total_debt ?? 0).toLocaleString('vi-VN')}đ`}
                    tone={(fees.data.data.total_debt ?? 0) > 0 ? 'warn' : 'good'}
                  />
                </div>
              )}
            </div>
            {!isGrad && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 p-3.5 text-sm">
                <div>
                  <p className="font-semibold">Nộp cơ quan quản lý</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Lệ phí sát hạch là khoản thu hộ — trung tâm nộp cho cơ quan quản lý, không tính
                    doanh thu. Tổng nộp không vượt tổng đã thu hộ của kỳ.
                  </p>
                  {remitView && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <StatusBadge
                        label={`Đã nộp ${(remitView.remitted ?? 0).toLocaleString('vi-VN')}đ`}
                        tone="good"
                      />
                      <StatusBadge
                        label={`Còn giữ ${(remitView.outstanding ?? 0).toLocaleString('vi-VN')}đ`}
                        tone={(remitView.outstanding ?? 0) > 0 ? 'warn' : 'muted'}
                      />
                    </div>
                  )}
                </div>
                {canCollectFee && (
                  <Button variant="outline" onClick={() => setRemitOpen(true)}>
                    Ghi nộp cơ quan
                  </Button>
                )}
              </div>
            )}
          </div>
          <div className="ops-data-table">
            <div className="ops-table-toolbar">
              {/* ORM-098 (HDSD §16) — lọc "Chưa đóng" chỉ hiện HV còn nợ phí. */}
              <label className="ui-check-label">
                <input
                  type="checkbox"
                  className="ui-checkbox"
                  checked={feeDebtOnly}
                  onChange={(e) => setFeeDebtOnly(e.target.checked)}
                />
                <span>Chỉ hiện chưa đóng</span>
              </label>
              <CopyTableButton
                label="Sao chép danh sách chưa đóng"
                scope="filtered"
                headers={['Học viên', 'Phải thu', 'Đã thu', 'Còn nợ']}
                rows={() =>
                  (fees.data?.data?.candidates ?? [])
                    .filter((f) => (f.debt ?? 0) > 0)
                    .map((f) => [
                      `${f.student_code ?? ''} ${f.full_name ?? ''}`.trim(),
                      f.fee_amount ?? 0,
                      f.fee_paid ?? 0,
                      f.debt ?? 0,
                    ])
                }
              />
            </div>
            <div className="ops-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Học viên</th>
                    <th>Phải thu</th>
                    <th>Đã thu</th>
                    <th>Còn nợ</th>
                    <th className="text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {(fees.data?.data?.candidates ?? [])
                    .filter((f) => !feeDebtOnly || (f.debt ?? 0) > 0)
                    .map((f) => (
                      <tr key={f.candidate_id}>
                        <td className="font-medium">
                          {f.student_code} {f.full_name}
                        </td>
                        <td className="font-mono text-xs">
                          {(f.fee_amount ?? 0).toLocaleString('vi-VN')}đ
                        </td>
                        <td className="font-mono text-xs">
                          {(f.fee_paid ?? 0).toLocaleString('vi-VN')}đ
                        </td>
                        <td className="font-mono text-xs">
                          {(f.debt ?? 0) > 0 ? (
                            <span className="font-semibold text-warning">
                              {(f.debt ?? 0).toLocaleString('vi-VN')}đ
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="text-right">
                          {(f.debt ?? 0) > 0 && canCollectFee && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const c = (candidates.data?.data ?? []).find(
                                  (x) => x.id === f.candidate_id,
                                );
                                if (c) setPayFor(c);
                              }}
                            >
                              Thu phí
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  {!fees.isPending &&
                    !(fees.data?.data?.candidates ?? []).filter(
                      (f) => !feeDebtOnly || (f.debt ?? 0) > 0,
                    ).length && (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-muted-foreground">
                          {feeDebtOnly ? 'Không còn học viên nợ phí.' : 'Chưa có dữ liệu lệ phí.'}
                        </td>
                      </tr>
                    )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'results' && (
        <div className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-3">
            <div className={panel}>
              <p className="text-xs text-muted-foreground">Đã nhập kết quả</p>
              <p className="font-display text-xl font-bold">
                {overview.entered}/{overview.total}
              </p>
            </div>
            <div className={panel}>
              <p className="text-xs text-muted-foreground">Vắng thi</p>
              <p className="font-display text-xl font-bold">{overview.absent}</p>
            </div>
            <div className={panel}>
              <p className="text-xs text-muted-foreground">Đạt toàn bộ</p>
              <p className="font-display text-xl font-bold">{overview.passedAll}</p>
            </div>
          </div>
          <div className={panel}>
            <h3 className="font-display text-base font-bold">Tỷ lệ đạt từng phần</h3>
            {overview.rates.length ? (
              overview.rates.map((r) => {
                const pct = r.taken ? Math.round((r.passed / r.taken) * 100) : 0;
                return (
                  <div key={r.part} className="mt-3">
                    <div className="flex justify-between text-sm">
                      <span>{partLabel(r.part)}</span>
                      <b>
                        {r.passed} / {r.taken}
                        {r.taken ? ` · ${pct}%` : ''}
                      </b>
                    </div>
                    <div className="mt-1 h-2 rounded bg-muted">
                      <div className="h-2 rounded bg-primary" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">Chưa có kết quả phần thi.</p>
            )}
          </div>
          {!isGrad &&
            hasPermission(permissions, 'data:import') &&
            session.status !== 'CONFIRMED' &&
            session.status !== 'CANCELLED' && (
              <SessionImportCard
                title="Nhập kết quả sát hạch"
                description="Đối chiếu theo số báo danh (ưu tiên), mã học viên hoặc CCCD. Tên cột Excel: score_lt/sh/dt/mp/th/cc, result_lt/sh/dt/mp/th/cc, result_status."
                preview={resPreview}
                confirm={resConfirm}
                sessionId={session.id ?? ''}
              />
            )}
        </div>
      )}

      {isGrad &&
        tab === 'imports' &&
        (session.status === 'CONFIRMED' || session.status === 'CANCELLED' ? (
          <p className="text-sm text-muted-foreground">Kỳ đã đóng, không thể nhập thêm dữ liệu.</p>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Biểu mẫu nhập liệu nội bộ — kiểm tra chặt chẽ thứ tự các môn thi tương tự nhập thủ công; không cho phép cập nhật khi kỳ thi đã khóa kết quả.
            </p>
            <SessionImportCard
              title="Nhập danh sách số báo danh"
              description="Tên cột Excel: student_code (mã học viên hoặc số CCCD), sbd; cột tuỳ chọn cccd. Không cho phép nhập khi kỳ thi đã chốt."
              preview={sbdPreview}
              confirm={sbdConfirm}
              sessionId={session.id ?? ''}
            />
            <SessionImportCard
              title="Nhập kết quả sát hạch"
              description="Đối chiếu theo số báo danh (ưu tiên), mã học viên hoặc CCCD. Tên cột Excel: score_lt/sh/dt/mp/th/cc, result_lt/sh/dt/mp/th/cc, result_status."
              preview={resPreview}
              confirm={resConfirm}
              sessionId={session.id ?? ''}
            />
          </div>
        ))}

      <AddCandidateDialog session={addOpen ? session : null} onClose={() => setAddOpen(false)} />
      <ResultDialog
        key={`result-${resultFor?.id ?? 'none'}`}
        session={session}
        candidate={resultFor}
        onClose={() => setResultFor(null)}
      />
      <PayFeeDialog key={`pay-${payFor?.id ?? 'none'}`} candidate={payFor} onClose={() => setPayFor(null)} />
      <RemitExamFeeDialog
        key={remitOpen ? session.id : 'closed'}
        session={remitOpen ? session : null}
        collected={fees.data?.data?.total_paid ?? 0}
        onClose={() => setRemitOpen(false)}
        onDone={setRemitView}
      />
      <ConfirmDialog
        confirmLabel="Chốt kỳ"
        tone="warning"
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Chốt ${isGrad ? 'kỳ xét tốt nghiệp' : 'kỳ sát hạch'}?`}
        description={
          isGrad
            ? 'Đạt → bước 6 (chờ sát hạch), không đạt → bước 4 (đang đào tạo). Hành động không hoàn tác tự ý được.'
            : 'Chốt danh sách kết quả kỳ sát hạch: Đạt → bước 9, không đạt/vắng → bước 8 (thi lại). Kết quả đã chốt là bất biến.'
        }
        pending={confirm.isPending}
        onConfirm={onConfirm}
      />
      <ConfirmDialog
        confirmLabel="Loại khỏi danh sách"
        tone="destructive"
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Loại ${removing?.student_code ?? ''} khỏi danh sách?`}
        description={
          isGrad
            ? 'Học viên quay lại bước 4 nếu đã chuyển; có thể thêm lại sau.'
            : 'Huỷ đăng ký sát hạch của thí sinh này khỏi kỳ.'
        }
        pending={remove.isPending}
        onConfirm={async () => {
          if (!removing?.id || !session.id) return;
          try {
            await remove.mutateAsync({ id: session.id, cid: removing.id });
            toast.success('Đã loại khỏi danh sách');
            setRemoving(null);
            void queryClient.invalidateQueries({
              queryKey: [`/api/v1/exam-sessions/${session.id}/candidates`],
            });
          } catch (err) {
            toast.error(getErrorMessage(err));
          }
        }}
      />
    </div>
  );
}

// ============================ Pages ===================================
