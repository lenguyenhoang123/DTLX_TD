import { useState } from 'react';
import { Download, Printer, Upload, Camera } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/shared/Field';
import { Loading } from '@/components/shared/Feedback';
import { Can } from '@/auth/PermissionGuard';
import { getErrorMessage } from '@/utils/error';
import { useAuthStore } from '@/stores/auth';
import { queryClient } from '@/lib/query-client';
import { useGetEnrollmentProgress, useUploadEnrollmentDocument, downloadEnrollmentDocument } from '@/api/endpoints/enrollments/enrollments';
import { useExamHistory } from '@/api/endpoints/examination/examination';
import { certPreview } from '@/api/endpoints/report2/report2';
import { downloadStudentCardPng, printPages, studentCardPageHtml } from '@/lib/print';
import { ALLOWED_DOC_EXT, validateAndPrepareDocumentFile } from '@/components/features/admin/upload';
import { hasPermission } from '@/auth/permissions';
import type { CertPrintView, Enrollment, ProgressView } from '@/api/models';
import { fmtMoney } from '@/components/features/admin/format';
import { fmtExamParts } from '@/components/features/admin/portals/portal-format';

export function TeacherStudentRow({
  e,
  studentName,
  courseLabel,
}: {
  e: Enrollment;
  studentName: string;
  courseLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const progress = useGetEnrollmentProgress(e.id ?? '', { query: { enabled: open } });
  const examHist = useExamHistory(e.id ?? '', { query: { enabled: open && !!e.id } });
  const upload = useUploadEnrollmentDocument();
  const [docType, setDocType] = useState('dat_photo');
  const [cardBusy, setCardBusy] = useState(false);
  const canWrite = hasPermission(useAuthStore((s) => s.permissions), 'document:write');
  const pv = progress.data?.data as ProgressView | undefined;
  const p = pv?.progress;
  const attempts = examHist.data?.data ?? [];
  const nextExam = attempts.find((a) => !a.result_status);
  const totalFeeDebt = attempts.reduce(
    (acc, a) => acc + Math.max(0, (a.fee_amount ?? 0) - (a.fee_paid ?? 0)),
    0,
  );

  const loadCardData = async () => {
    if (!e.id) throw new Error('Thiếu mã hồ sơ');
    const res = await certPreview(e.id);
    let photo: string | undefined;
    try {
      photo = (await downloadEnrollmentDocument(e.id, 'portrait')).data?.url;
    } catch {
      photo = undefined;
    }
    return { view: res.data as CertPrintView, photo };
  };

  const printCard = async () => {
    if (!e.id || cardBusy) return;
    setCardBusy(true);
    try {
      const { view, photo } = await loadCardData();
      await printPages(studentCardPageHtml(view, photo));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setCardBusy(false);
    }
  };

  const downloadCardPng = async () => {
    if (!e.id || cardBusy) return;
    setCardBusy(true);
    try {
      const { view, photo } = await loadCardData();
      await downloadStudentCardPng(view, photo);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setCardBusy(false);
    }
  };

  const onPickFile = async (file: File | null) => {
    if (!file || !e.id) return;
    const result = await validateAndPrepareDocumentFile(file);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    upload.mutate(
      { id: e.id, data: { file: result.file, doc_type: docType } },
      {
        onSuccess: () => {
          toast.success('Đã tải giấy tờ lên');
          void queryClient.invalidateQueries({ queryKey: ['/api/v1/enrollments'] });
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  return (
    <div className="rounded-md border">
      <button
        type="button"
        className="flex w-full flex-wrap items-center gap-2 px-3 py-2 text-left text-sm"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span className="min-w-0 flex-1 truncate font-medium">{studentName}</span>
        <span className="text-xs text-muted-foreground">{courseLabel}</span>
        <span className="rounded bg-muted px-1.5 py-0.5 text-xs">
          Bước {e.workflow_step ?? '—'}/9
        </span>
      </button>
      {open && (
        <div className="space-y-3 border-t px-3 py-3 text-sm">
          {progress.isPending ? (
            <Loading label="Đang tải tiến độ..." />
          ) : progress.isError ? (
            <p role="alert" className="text-destructive">
              {getErrorMessage(progress.error)}
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-5">
              <div>
                <p className="text-xs text-muted-foreground">Lý thuyết</p>
                <p className="font-medium tabular-nums">{p?.theory?.hours ?? 0} giờ</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Cabin</p>
                <p className="font-medium tabular-nums">{p?.cabin?.hours ?? 0} giờ</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">DAT</p>
                <p className="font-medium tabular-nums">
                  {p?.dat?.km ?? 0} km · {p?.dat?.hours ?? 0} giờ
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">DAT ban đêm</p>
                <p className="font-medium tabular-nums">{p?.dat?.night_hours ?? 0} giờ</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">DAT số tự động</p>
                <p className="font-medium tabular-nums">{p?.dat?.auto_hours ?? 0} giờ</p>
              </div>
            </div>
          )}
          {(nextExam || totalFeeDebt > 0) && (
            <div className="flex flex-wrap gap-2 rounded-md bg-muted/40 p-2 text-xs">
              {nextExam && (
                <span>
                  Lượt thi sắp tới: <b>SBD {nextExam.sbd || 'chưa cấp'}</b>
                  {nextExam.exam_parts ? ` (${fmtExamParts(nextExam.exam_parts)})` : ''}
                </span>
              )}
              {totalFeeDebt > 0 && (
                <span className="font-medium text-warning">
                  Còn nợ lệ phí thi: {fmtMoney(totalFeeDebt)}
                </span>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-end gap-2">
            <Can permission="exam:read">
              <Button variant="outline" disabled={cardBusy} onClick={printCard}>
                <Printer className="h-4 w-4" />
                {cardBusy ? 'Đang chuẩn bị…' : 'In thẻ HV'}
              </Button>
              <Button variant="outline" disabled={cardBusy} onClick={() => void downloadCardPng()}>
                <Download className="h-4 w-4" />
                Tải thẻ PNG
              </Button>
            </Can>
            {canWrite && (
              <>
                <Select
                  aria-label="Loại giấy tờ"
                  value={docType}
                  onChange={(ev) => setDocType(ev.target.value)}
                  className="w-48"
                >
                  <option value="dat_photo">Hình nhận dạng DAT</option>
                  <option value="portrait">Ảnh chân dung</option>
                  <option value="cccd">Căn cước công dân</option>
                  <option value="health_check">Giấy khám sức khỏe</option>
                  <option value="gplx">GPLX đã có</option>
                  <option value="other">Giấy tờ khác</option>
                </Select>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm">
                  <Upload className="h-4 w-4" />
                  {upload.isPending ? 'Đang tải…' : 'Tải ảnh/tệp'}
                  <input
                    type="file"
                    accept={ALLOWED_DOC_EXT.map((ext) => `.${ext}`).join(',')}
                    className="sr-only"
                    disabled={upload.isPending}
                    onChange={(ev) => {
                      void onPickFile(ev.target.files?.[0] ?? null);
                      ev.target.value = '';
                    }}
                  />
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm">
                  <Camera className="h-4 w-4" />
                  Chụp trực tiếp
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="sr-only"
                    disabled={upload.isPending}
                    onChange={(ev) => {
                      void onPickFile(ev.target.files?.[0] ?? null);
                      ev.target.value = '';
                    }}
                  />
                </label>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
