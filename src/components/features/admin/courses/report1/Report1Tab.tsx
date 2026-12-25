import { useState } from 'react';
import { FileDown, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { hasAnyPermission, hasPermission, isAggregateOnlyRole, isEntityScopedRole } from '@/auth/permissions';
import { getErrorMessage } from '@/utils/error';
import { printPages, printTableHtml } from '@/lib/print';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { report1ExportData, useApproveReport1, useFileReport1, usePreviewReport1, useSubmitReport1 } from '@/api/endpoints/report1/report1';
import type { Course } from '@/api/models';
import { cn } from '@/lib/utils';
import { StatusBadge } from '@/components/features/admin/common';
import { fmtDate } from '@/components/features/admin/format';
import { missingLabels, REPORT1_LABELS } from '@/components/features/admin/courses/course-meta';
import { INSTRUCTOR_TYPE_LABELS } from '@/components/features/admin/instructors/instructor-meta';
import { report1DocumentHtml } from './report1-document';
import { saveWord } from '@/lib/download';

export function Report1Tab({ course }: { course: Course }) {
  const courseId = course.id ?? '';
  const permissions = useAuthStore((s) => s.permissions);
  const role = useAuthStore((s) => s.user?.role);
  const canSubmit = hasAnyPermission(permissions, ['enrollment:write', 'report:approve']);
  const canApprove = hasPermission(permissions, 'report:approve');
  const canExport = permissions.has('report:read') && permissions.has('report:download') &&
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
      const response = await report1ExportData(courseId, { format: 'word' });
      const report = response.data;
      if (!report) throw new Error('Không nhận được dữ liệu Báo cáo 1.');
      saveWord(report1DocumentHtml(report), `bao-cao-1-${course.code ?? courseId}.doc`);
      if (report.center?.name) toast.success('Đã tải Báo cáo 1');
      else toast.warning('Đã tải Báo cáo 1 nhưng chưa có tên trung tâm. Bổ sung tại Cài đặt → Thông tin trung tâm.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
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
            <Button variant="outline" onClick={onExport} disabled={exporting}>
              <FileDown className="h-4 w-4" />
              {exporting ? 'Đang tải...' : 'Tải Báo cáo 1'}
            </Button>
          )}
          {!canExport && <span className="self-center text-xs text-muted-foreground">Chỉ Phòng Đào tạo và Ban lãnh đạo tải được Báo cáo 1.</span>}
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
                    INSTRUCTOR_TYPE_LABELS[i.instructor_type ?? ''] ?? '—',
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
        {d.total_students ?? 0} hồ sơ: {d.complete_count ?? 0} đủ, {d.incomplete_count ?? 0} thiếu. "Ghi nhận đã gửi Sở" chỉ là xác nhận thủ
        công, phần mềm không tự gửi.
      </p>

      <section className="rounded-md border p-4">
        <h3 className="mb-2 text-sm font-semibold">Hồ sơ còn thiếu</h3>
        {(d.students ?? []).length ? (
          <div className="ops-table-scroll">
            <table>
              <thead><tr><th>Mã học viên</th><th>Họ tên</th><th>Còn thiếu</th></tr></thead>
              <tbody>{(d.students ?? []).map((student) => (
                <tr key={student.enrollment_id}>
                  <td>{student.student_code}</td>
                  <td>{student.full_name}</td>
                  <td>{missingLabels(student.missing)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="text-sm text-muted-foreground">{d.total_students ? 'Tất cả học viên đã đủ hồ sơ' : 'Khoá chưa có học viên'}</p>}
      </section>

      <details className="rounded-md border p-3">
        <summary className="cursor-pointer text-sm font-semibold">Đối chiếu nội bộ: lưu lượng, phân công giáo viên và xe</summary>
        <div className="mt-3 space-y-4">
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
                      <td>{INSTRUCTOR_TYPE_LABELS[i.instructor_type ?? ''] ?? '—'}</td>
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

        </div>
      </details>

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
