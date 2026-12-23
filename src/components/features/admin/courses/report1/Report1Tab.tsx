import { maskStudentIdentity } from '@/lib/mask-student-identity';
import { useState } from 'react';
import { FileDown, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { CopyTableButton } from '@/components/shared/CopyTableButton';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { hasAnyPermission, hasPermission, isAggregateOnlyRole, isEntityScopedRole } from '@/auth/permissions';
import { getErrorMessage } from '@/utils/error';
import { printPages, printTableHtml } from '@/lib/print';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { customInstance } from '@/api/mutator/custom-instance';
import { exportReport1, useApproveReport1, useFileReport1, usePreviewReport1, useSubmitReport1 } from '@/api/endpoints/report1/report1';
import type { Course, Report1PreviewResponse } from '@/api/models';
import { cn } from '@/lib/utils';
import { StatusBadge } from '@/components/features/admin/common';
import { fmtDate } from '@/components/features/admin/format';
import { REPORT1_LABELS } from '@/components/features/admin/courses/course-meta';
import { StageTable } from '@/components/features/admin/courses/plan/PlanTab';

export function Report1Tab({ course }: { course: Course }) {
  const courseId = course.id ?? '';
  const permissions = useAuthStore((s) => s.permissions);
  const role = useAuthStore((s) => s.user?.role);
  const canSubmit = hasAnyPermission(permissions, ['enrollment:write', 'report:approve']);
  const canApprove = hasPermission(permissions, 'report:approve');
  const canExport = permissions.has('report:read') && permissions.has('course:read') &&
    (canSubmit || permissions.has('data:export')) &&
    !isAggregateOnlyRole(role) && !isEntityScopedRole(role);
  const q = usePreviewReport1(courseId);
  const submit = useSubmitReport1();
  const approve = useApproveReport1();
  const file = useFileReport1();
  const [action, setAction] = useState<'submit' | 'approve' | 'file' | null>(null);
  const [exporting, setExporting] = useState(false);
  const pending = submit.isPending || approve.isPending || file.isPending;

  const run = async (kind: 'submit' | 'approve' | 'file') => {
    try {
      if (kind === 'submit') await submit.mutateAsync({ id: courseId });
      else if (kind === 'approve') await approve.mutateAsync({ id: courseId });
      else await file.mutateAsync({ id: courseId });
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/courses'] });
      setAction(null);
      toast.success(
        kind === 'submit'
          ? 'Đã nộp Báo cáo 1 (hồ sơ đủ điều kiện chuyển sang bước 2)'
          : kind === 'approve'
            ? 'Đã duyệt nội bộ Báo cáo 1'
            : 'Đã ghi nhận gửi Sở',
      );
    } catch (err) {
      setAction(null);
      toast.error(getErrorMessage(err));
    }
  };

  const onExport = async () => {
    if (!canExport || exporting) return;
    setExporting(true);
    try {
      const csv = await exportReport1(courseId);
      const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bao-cao-1-${course.code ?? courseId}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Đã xuất danh sách Báo cáo 1');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const reportHeaders = ['Mã HV', 'Họ tên', 'CCCD', 'Năm sinh', 'Nhà đầu tư', 'Giáo viên', 'Xe', 'Khám SK', 'Hồ sơ'];
  const loadExportRows = async (format: 'clipboard' | 'print') => {
    const response = await customInstance<Report1PreviewResponse>({
      method: 'POST',
      url: `/api/v1/courses/${courseId}/report1/export-data`,
      data: { format },
    });
    return (response.data?.students ?? []).map((s) => [
      s.student_code ?? '', s.full_name ?? '',
      format === 'clipboard' && s.cccd_number?.startsWith('0') ? "'" + s.cccd_number : (s.cccd_number ?? ''),
      s.birth_year ?? '',
      s.investor_code ?? s.investor_name ?? '', s.instructor_name ?? '',
      s.vehicle_plate ?? '', fmtDate(s.health_check_date),
      s.complete ? 'Đủ' : `Thiếu ${(s.missing ?? []).join('; ')}`,
    ]);
  };

  if (q.isPending) return <Loading label="Đang tải báo cáo..." />;
  if (q.isError)
    return (
      <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm text-destructive">
        {getErrorMessage(q.error)}
      </p>
    );
  const d = q.data?.data;
  if (!d) return <EmptyState />;

  const status = d.status ?? undefined;
  const badge = status ? REPORT1_LABELS[status] : undefined;
  const center = (d.center ?? {}) as Record<string, unknown>;
  const stages = d.training_plan?.stages ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <StatusBadge
            label={badge?.label ?? 'Chưa lập'}
            tone={badge?.tone ?? 'muted'}
          />
          {d.submitted_at && (
            <span className="text-muted-foreground">
              Nộp lúc {new Date(d.submitted_at).toLocaleString('vi-VN')}
            </span>
          )}
          {d.exceeds_target && (
            <StatusBadge label="Vượt chỉ tiêu khoá" tone="warn" />
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {canExport && (
            <>
              <CopyTableButton
                label="Sao chép sang Excel"
                scope="filtered"
                headers={reportHeaders}
                rows={() => loadExportRows('clipboard')}
              />
              <Button variant="outline" disabled={exporting} onClick={async () => {
                setExporting(true);
                try {
                  const rows = await loadExportRows('print');
                  await printPages(printTableHtml({
                    title: `Danh sách học viên — ${d.course?.name ?? course.code ?? ''}`,
                    subtitle: `Báo cáo 1 · ${rows.length} hồ sơ`,
                    headers: reportHeaders,
                    rows,
                    draftNote: 'Dữ liệu chuẩn bị cho mẫu 02. Sử dụng phôi theo yêu cầu của Sở.',
                  }));
                } catch (err) {
                  toast.error(getErrorMessage(err));
                } finally {
                  setExporting(false);
                }
              }}>
                <Printer className="h-4 w-4" />
                In danh sách HV
              </Button>
            </>
          )}
          {/* HDSD §9.2: "Bấm Sổ phân công GV, xe để in sổ phân công giáo viên, xe của khoá." */}
          <Button
            variant="outline"
            disabled={!d.instructors?.length}
            onClick={() =>
              void printPages(
                printTableHtml({
                  title: `Sổ phân công giáo viên — xe · ${d.course?.name ?? course.code ?? ''}`,
                  subtitle: `In lúc ${new Date().toLocaleString('vi-VN')}`,
                  headers: ['Mã GV', 'Họ tên', 'Loại', 'Xe', 'HV phụ trách', 'Đầu mối'],
                  rows: (d.instructors ?? []).map((i) => [
                    i.code ?? '',
                    i.full_name ?? '',
                    i.instructor_type ?? '',
                    i.vehicle_plate ?? '',
                    i.assigned_count ?? 0,
                    i.contact_count ?? 0,
                  ]),
                  draftNote: 'Bản in nội bộ — sổ phân công GV/xe của khoá.',
                }),
              )
            }
          >
            <Printer className="h-4 w-4" />
            In sổ phân công GV, xe
          </Button>
          {canExport && <Button variant="outline" onClick={onExport} disabled={exporting}>
            <FileDown className="h-4 w-4" />
            {exporting ? 'Đang xuất...' : 'Xuất CSV Báo cáo 1'}
          </Button>}
          {canSubmit && !status && (
            <Button onClick={() => setAction('submit')} disabled={pending}>
              Nộp báo cáo 1
            </Button>
          )}
          {canApprove && status === 'SUBMITTED' && (
            <Button variant="success" onClick={() => setAction('approve')} disabled={pending}>
              Duyệt nội bộ
            </Button>
          )}
          {canApprove && status === 'APPROVED' && (
            <Button onClick={() => setAction('file')} disabled={pending}>
              Ghi nhận đã gửi Sở
            </Button>
          )}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Dữ liệu chuẩn bị cho mẫu 01/02/03 + sổ phân công — KHÔNG phải biểu mẫu chính thức của
        Sở; "Ghi nhận đã gửi Sở" chỉ xác nhận thủ công, không kết nối hệ thống Sở.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-md border p-3 text-sm">
          <h3 className="mb-2 font-semibold">Khoá học</h3>
          <p>
            {d.course?.name} — hạng {d.course?.license_class} · {d.total_students} hồ sơ (
            <span className="text-success">{d.complete_count} đủ</span> ·{' '}
            <span className="text-warning">{d.incomplete_count} thiếu</span>) / chỉ tiêu{' '}
            {d.course?.target_students ?? '—'}
          </p>
          <p className="text-muted-foreground">
            {fmtDate(d.course?.start_date)} → {fmtDate(d.course?.end_date)}
          </p>
        </div>
        <div className="rounded-md border p-3 text-sm">
          <h3 className="mb-2 font-semibold">Trung tâm</h3>
          {Object.keys(center).length ? (
            <p>
              {String(center.name ?? '—')} · {String(center.address ?? '')}
            </p>
          ) : (
            <p className="text-amber-700">Chưa cấu hình tại Cài đặt → Thông tin trung tâm</p>
          )}
        </div>
      </div>

      {!!stages.length && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">Kế hoạch đào tạo</h3>
          <StageTable stages={stages} />
        </div>
      )}

      {!!d.quota_check?.length && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">Đối chiếu lưu lượng từng nhà đầu tư</h3>
          <div className="ops-table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Nhà đầu tư</th>
                  <th>Được nộp</th>
                  <th>Đã nộp (chốt)</th>
                  <th>Hồ sơ thực</th>
                </tr>
              </thead>
              <tbody>
                {d.quota_check.map((r) => (
                  <tr key={r.investor_id}>
                    <td className="font-medium">{r.code || r.investor_id}</td>
                    <td>{r.allocated_slots}</td>
                    <td>{r.submitted_slots}</td>
                    <td
                      className={cn(
                        (r.enrolled ?? 0) > (r.allocated_slots ?? 0) && 'font-semibold text-destructive',
                      )}
                    >
                      {r.enrolled}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!!d.instructors?.length && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">
            Giáo viên của khóa + lịch sử vào/ra ({d.instructors.length})
          </h3>
          <div className="ops-table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Mã GV</th>
                  <th>Họ tên</th>
                  <th>Loại</th>
                  <th>Trạng thái</th>
                  <th>Xe</th>
                  <th>HV phụ trách</th>
                  <th>Đầu mối</th>
                  <th>Vào/ra</th>
                </tr>
              </thead>
              <tbody>
                {d.instructors.map((i) => {
                  const hist = i.history ?? [];
                  const last = hist[hist.length - 1];
                  return (
                    <tr key={i.instructor_id}>
                      <td className="font-medium">{i.code}</td>
                      <td>{i.full_name}</td>
                      <td>{i.instructor_type ?? '—'}</td>
                      <td>
                        <StatusBadge
                          label={i.status === 'ACTIVE' ? 'Đang làm' : 'Nghỉ'}
                          tone={i.status === 'ACTIVE' ? 'good' : 'muted'}
                        />
                      </td>
                      <td>{i.vehicle_plate ?? '—'}</td>
                      <td>{i.assigned_count ?? 0}</td>
                      <td>{i.contact_count ?? 0}</td>
                      <td
                        title={hist
                          .map(
                            (h) =>
                              `${h.to === 'ACTIVE' ? 'Vào' : 'Ra'} ${fmtDate(h.at)}${h.note ? ` — ${h.note}` : ''}`,
                          )
                          .join('\n')}
                      >
                        {hist.length === 0
                          ? '—'
                          : `${hist.length} sự kiện${last ? ` · gần nhất: ${last.to === 'ACTIVE' ? 'Vào' : 'Ra'} ${fmtDate(last.at)}` : ''}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div>
        <h3 className="mb-2 text-sm font-semibold">
          Danh sách học viên + sổ phân công ({d.students?.length ?? 0})
        </h3>
        <div className="ops-table-scroll">
          <table>
            <thead>
              <tr>
                <th>Mã HV</th>
                <th>Họ tên</th>
                <th>CCCD</th>
                <th>Năm sinh</th>
                <th>Nhà đầu tư</th>
                <th>Giáo viên</th>
                <th>Xe</th>
                <th>Khám SK</th>
                <th>Hồ sơ</th>
              </tr>
            </thead>
            <tbody>
              {(d.students ?? []).map((s) => (
                <tr key={s.enrollment_id}>
                  <td className="font-medium">{s.student_code}</td>
                  <td>{s.full_name}</td>
                  <td>{maskStudentIdentity(s.cccd_number)}</td>
                  <td>{s.birth_year ?? '—'}</td>
                  <td>{s.investor_code ?? s.investor_name ?? '—'}</td>
                  <td>{s.instructor_name ?? '—'}</td>
                  <td>{s.vehicle_plate ?? '—'}</td>
                  <td>{fmtDate(s.health_check_date)}</td>
                  <td>
                    {s.complete ? (
                      <StatusBadge label="Đủ" tone="good" />
                    ) : (
                      <span title={(s.missing ?? []).join(', ')}>
                        <StatusBadge
                          label={`Thiếu ${s.missing?.length ?? 0}`}
                          tone="warn"
                        />
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        confirmLabel={
          action === 'submit'
            ? 'Nộp Báo cáo 1'
            : action === 'approve'
              ? 'Duyệt nội bộ'
              : 'Ghi nhận đã gửi Sở'
        }
        tone={action === 'approve' ? 'success' : 'warning'}
        open={action !== null}
        onOpenChange={(o) => !o && setAction(null)}
        title={
          action === 'submit'
            ? 'Nộp Báo cáo 1?'
            : action === 'approve'
              ? 'Duyệt nội bộ Báo cáo 1?'
              : 'Ghi nhận đã gửi Sở?'
        }
        description={
          action === 'submit'
            ? 'Xác nhận nộp Báo cáo 1 và chuyển các học viên đủ điều kiện sang bước 2.'
            : action === 'approve'
              ? 'Phê duyệt nội bộ — chưa gửi Sở.'
              : 'Chỉ ghi nhận thủ công — hệ thống không gửi dữ liệu đến Sở.'
        }
        pending={pending}
        onConfirm={() => action && void run(action)}
      />
    </div>
  );
}

// ---------- Tab Tiến độ — 5 chỉ số theo enrollment + eligibility list ----------
