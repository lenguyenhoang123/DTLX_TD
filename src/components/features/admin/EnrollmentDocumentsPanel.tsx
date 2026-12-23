import { useRef, useState } from 'react';
import { Camera, Download, Eye, Lock, Plus, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/stores/auth';
import { useGetCourse } from '@/api/endpoints/courses/courses';
import {
  downloadEnrollmentDossier,
  useGetEnrollment,
  useGetEnrollmentDossierStatus,
  useMarkEnrollmentDocument,
  useUploadEnrollmentDocument,
} from '@/api/endpoints/enrollments/enrollments';
import type { DownloadUrlResponse, Enrollment, DocEntry, DocFileItem } from '@/api/models';
import { customInstance } from '@/api/mutator/custom-instance';
import { queryClient } from '@/lib/query-client';
import { getErrorMessage } from '@/utils/error';
import { StatusBadge } from './common';
import { fmtDate } from './format';
import { ALLOWED_DOC_EXT, validateUploadFile, prepareDocumentFile, MAX_DOC_SIZE } from './upload';

import { DOC_TYPES, type DocType } from './enrollments/document-types';

const DOC_LABELS = new Map<string, string>(DOC_TYPES);

function getDocFiles(d?: DocEntry): DocFileItem[] {
  if (d?.files && d.files.length > 0) return d.files;
  if (d?.file_key) {
    return [
      {
        file_key: d.file_key,
        title: d.title,
        file_size: d.file_size,
        uploaded_at: d.uploaded_at,
        uploaded_by: d.uploaded_by,
      },
    ];
  }
  return [];
}

export function EnrollmentDocumentsPanel({ enrollment }: { enrollment: Enrollment }) {
  const enrollmentId = enrollment.id ?? '';
  const mark = useMarkEnrollmentDocument();
  const upload = useUploadEnrollmentDocument();
  const dossier = useGetEnrollmentDossierStatus(enrollmentId);
  const permissions = useAuthStore((s) => s.permissions);
  const canWrite = permissions.has('enrollment:write');
  const canUpload = canWrite || permissions.has('document:write');
  const cameraRef = useRef<HTMLInputElement>(null);
  const inFlight = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const targetDocTypeRef = useRef<DocType>('cccd');
  const [downloading, setDownloading] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<{
    docType: DocType;
    current: number;
    total: number;
  } | null>(null);
  const detail = useGetEnrollment(enrollmentId, { query: { enabled: !!enrollmentId && permissions.has('enrollment:read') } });
  const courseId = detail.data?.data?.course_id ?? enrollment.course_id ?? '';
  const courseQuery = useGetCourse(courseId, {
    query: { enabled: !!courseId && permissions.has('course:read') },
  });
  const course = courseQuery.data?.data;
  const isReport1Locked =
    course?.report1_status === 'SUBMITTED' ||
    course?.report1_status === 'APPROVED' ||
    course?.report1_status === 'FILED';
  const docs = (detail.data?.data?.documents ?? enrollment.documents ?? {}) as Record<string, DocEntry | undefined>;
  const rules = dossier.data?.data;
  const statusByType = new Map((rules?.items ?? []).map((it) => [it.doc_type, it]));

  const togglePaper = (docType: DocType, has: boolean) => {
    if (!canWrite || !enrollmentId || mark.isPending) return;
    mark.mutate(
      { id: enrollmentId, docType, data: { has_paper: !has } },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: ['/api/v1/enrollments'] });
          void detail.refetch();
          void queryClient.invalidateQueries({
            queryKey: [`/api/v1/enrollments/${enrollmentId}/dossier-status`],
          });
          toast.success(!has ? 'Đã đánh dấu có bản giấy' : 'Đã bỏ đánh dấu bản giấy');
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  const onDownload = async (docType: DocType, fileKey?: string) => {
    if (!permissions.has('enrollment:read') || !enrollmentId || downloading) return;
    const busyId = 'dl-' + (fileKey || docType);
    setDownloading(busyId);
    try {
      const qs = fileKey ? `?file_key=${encodeURIComponent(fileKey)}` : '';
      const response = await customInstance<DownloadUrlResponse>({
        url: `/api/v1/enrollments/${enrollmentId}/documents/${docType}/download${qs}`,
        method: 'GET',
      });
      const url = response.data?.url;
      if (!url || !/^https?:\/\//i.test(url))
        throw new Error('Không nhận được liên kết tải hợp lệ.');
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDownloading(null);
    }
  };

  /** Xem trực tiếp trong trình duyệt (ảnh/PDF render inline — ?view=1). */
  const onView = async (docType: DocType, fileKey?: string) => {
    if (!permissions.has('enrollment:read') || !enrollmentId || downloading) return;
    const busyId = 'view-' + (fileKey || docType);
    setDownloading(busyId);
    try {
      const extra = fileKey ? `&file_key=${encodeURIComponent(fileKey)}` : '';
      const response = await customInstance<DownloadUrlResponse>({
        url: `/api/v1/enrollments/${enrollmentId}/documents/${docType}/download?view=1${extra}`,
        method: 'GET',
      });
      const url = response.data?.url;
      if (!url || !/^https?:\/\//i.test(url))
        throw new Error('Không nhận được liên kết xem hợp lệ.');
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDownloading(null);
    }
  };

  const onDeleteFile = async (docType: DocType, fileKey: string, title?: string) => {
    if (!canUpload || !enrollmentId || deletingKey) return;
    setDeletingKey(fileKey);
    try {
      await customInstance({
        url: `/api/v1/enrollments/${enrollmentId}/documents/${docType}?file_key=${encodeURIComponent(fileKey)}`,
        method: 'DELETE',
      });
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/enrollments'] });
      void queryClient.invalidateQueries({
        queryKey: [`/api/v1/enrollments/${enrollmentId}/dossier-status`],
      });
      await detail.refetch();
      toast.success(`Đã xóa tệp ${title ? `"${title}"` : ''}`.trim());
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeletingKey(null);
    }
  };

  const onDownloadDossier = async () => {
    if (!permissions.has('enrollment:read') || !enrollmentId || downloading) return;
    setDownloading('all');
    try {
      const blob = await downloadEnrollmentDossier(enrollmentId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `ho-so-${enrollmentId}.zip`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) { toast.error(getErrorMessage(error)); }
    finally { setDownloading(null); }
  };

  const triggerUpload = (docType: DocType, mode: 'file' | 'camera' = 'file') => {
    if (!canUpload || inFlight.current || upload.isPending) return;
    targetDocTypeRef.current = docType;
    if (mode === 'camera') cameraRef.current?.click();
    else fileRef.current?.click();
  };

  const onUploadFiles = async (fileList: FileList | File[], docType: DocType) => {
    const files = Array.from(fileList);
    if (!files.length || !canUpload || !enrollmentId || inFlight.current || upload.isPending)
      return;

    for (const f of files) {
      const error = validateUploadFile(f.name, f.size);
      if (error) {
        toast.error(`${f.name}: ${error}`);
        return;
      }
    }

    inFlight.current = true;
    let uploadedCount = 0;
    try {
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        setUploadProgress({ docType, current: i + 1, total: files.length });
        let prepared: File | null;
        try {
          prepared = await prepareDocumentFile(f);
        } catch {
          prepared = null;
        }
        if (!prepared || prepared.size > MAX_DOC_SIZE) {
          toast.error(`${f.name}: Không đọc được tệp hoặc dung lượng vượt quá 100 MB.`);
          continue;
        }
        await upload.mutateAsync({
          id: enrollmentId,
          data: { file: prepared, doc_type: docType },
        });
        uploadedCount++;
      }
      if (uploadedCount > 0) {
        void queryClient.invalidateQueries({ queryKey: ['/api/v1/enrollments'] });
        void queryClient.invalidateQueries({
          queryKey: [`/api/v1/enrollments/${enrollmentId}/dossier-status`],
        });
        await detail.refetch();
        const docLabel = DOC_LABELS.get(docType) ?? 'giấy tờ';
        toast.success(
          uploadedCount > 1
            ? `Đã tải lên ${uploadedCount} tệp cho ${docLabel}`
            : `Đã tải lên ${docLabel}`,
        );
      }
    } catch (err) {
      if (uploadedCount > 0) {
        void queryClient.invalidateQueries({ queryKey: ['/api/v1/enrollments'] });
        void detail.refetch();
      }
      toast.error(getErrorMessage(err));
    } finally {
      inFlight.current = false;
      setUploadProgress(null);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Tính “đã nộp” khi có <b>tệp tải lên</b> hoặc tích <b>bản giấy</b> (tối đa 100 MB/tệp, chọn
          được nhiều tệp)
          {rules?.rules_configured ? ' — đã áp dụng quy tắc bắt buộc theo hạng.' : '.'}
        </p>
        {permissions.has('enrollment:read') && (
          <Button
            variant="outline"
            size="sm"
            disabled={
              !!downloading ||
              detail.isError ||
              !Object.values(docs).some((d) => getDocFiles(d).length > 0)
            }
            loading={downloading === 'all'}
            onClick={() => void onDownloadDossier()}
          >
            <Download size={14} /> Tải bộ hồ sơ (.zip)
          </Button>
        )}
      </div>
      {isReport1Locked && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-md border border-sky-200 bg-sky-50 p-2.5 text-xs text-sky-900"
        >
          <Lock className="h-4 w-4 shrink-0 text-sky-700" />
          <span>
            Khóa học {course?.code ? <b>{course.code}</b> : 'này'} đã chốt Báo cáo 1 — danh sách học
            viên của khóa đã khóa, bạn vẫn có thể tải bổ sung tệp giấy tờ (Hình nhận dạng DAT, GPLX
            đã có, giấy khám sức khỏe gia hạn...).
          </span>
        </p>
      )}
      {rules?.rules_configured && (rules.missing_required?.length ?? 0) > 0 && (
        <p role="alert" className="rounded-md bg-warning-soft p-2 text-sm text-warning">
          Thiếu giấy tờ bắt buộc:{' '}
          {(rules.missing_required ?? []).map((k) => DOC_LABELS.get(k) ?? k).join(', ')}
        </p>
      )}
      {detail.isError && (
        <p role="alert" className="text-sm text-destructive">
          {getErrorMessage(detail.error)}
        </p>
      )}
      <div className="ops-table-scroll overflow-x-auto rounded-lg border">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className="w-[210px] whitespace-nowrap px-3.5 py-2.5 text-left">Giấy tờ</th>
              <th className="min-w-[270px] px-3.5 py-2.5 text-left">Tệp đính kèm</th>
              <th className="w-[128px] whitespace-nowrap px-3.5 py-2.5 text-left">Bản giấy</th>
              <th className="w-[106px] whitespace-nowrap px-3.5 py-2.5 text-right">Cập nhật</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {DOC_TYPES.map(([key, label]) => {
              const d = docs[key];
              const files = getDocFiles(d);
              const hasFile = files.length > 0;
              const hasPaper = !!d?.has_paper;
              const rule = statusByType.get(key);
              const rowUploading = uploadProgress?.docType === key;
              const uploadBtnLabel = rowUploading
                ? uploadProgress.total > 1
                  ? `Đang tải ${uploadProgress.current}/${uploadProgress.total}…`
                  : 'Đang tải…'
                : hasFile
                  ? 'Thêm'
                  : 'Tải lên';
              return (
                <tr key={key}>
                  <td className="w-[210px] whitespace-nowrap px-3.5 py-2.5 align-middle font-medium">
                    <div className="flex items-center gap-1.5">
                      <span>{label}</span>
                      {rules?.rules_configured && rule?.required && (
                        <StatusBadge label="Bắt buộc" tone="warn" />
                      )}
                    </div>
                  </td>
                  <td className="px-3.5 py-2 align-middle">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {files.map((item, idx) => {
                        const displayTitle = item.title || `${label} (${idx + 1})`;
                        const viewBusy = downloading === 'view-' + item.file_key;
                        const dlBusy = downloading === 'dl-' + item.file_key;
                        return (
                          <span
                            key={item.file_key || idx}
                            className="inline-flex h-[30px] max-w-[220px] items-center gap-1 rounded-md border border-success/30 bg-success-soft/90 pl-2.5 pr-1 text-xs font-medium text-success"
                          >
                            {permissions.has('enrollment:read') ? (
                              <button
                                type="button"
                                className="inline-flex min-w-0 items-center gap-1.5 hover:underline disabled:opacity-50"
                                title={'Xem ' + displayTitle}
                                disabled={!!downloading}
                                onClick={() => void onView(key, item.file_key)}
                              >
                                <Eye className="h-3.5 w-3.5 shrink-0 text-primary" />
                                <span className="max-w-[132px] truncate">
                                  {viewBusy ? 'Đang mở…' : displayTitle}
                                </span>
                              </button>
                            ) : (
                              <span className="max-w-[132px] truncate">{displayTitle}</span>
                            )}
                            <span
                              className="mx-0.5 h-3.5 w-px shrink-0 bg-primary-soft"
                              aria-hidden="true"
                            />
                            {permissions.has('enrollment:read') && (
                              <button
                                type="button"
                                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-primary transition-colors hover:bg-primary-soft/70 disabled:opacity-50"
                                title={'Tải về ' + displayTitle}
                                aria-label={'Tải về ' + displayTitle}
                                disabled={!!downloading || dlBusy}
                                onClick={() => void onDownload(key, item.file_key)}
                              >
                                <Download className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canUpload && (
                              <button
                                type="button"
                                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-primary/80 transition-colors hover:bg-destructive-soft hover:text-destructive disabled:opacity-50"
                                title={'Xóa tệp ' + displayTitle}
                                aria-label={'Xóa tệp ' + displayTitle}
                                disabled={!!deletingKey || upload.isPending}
                                onClick={() => void onDeleteFile(key, item.file_key, displayTitle)}
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </span>
                        );
                      })}
                      {canUpload ? (
                        <div
                          className={`inline-flex h-[30px] shrink-0 items-stretch overflow-hidden rounded-md border bg-white shadow-2xs ${
                            hasFile ? 'border-dashed border-slate-300' : 'border-slate-300'
                          }`}
                        >
                          <button
                            type="button"
                            className="inline-flex items-center gap-1.5 px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-primary-soft hover:text-primary-dark disabled:opacity-50"
                            disabled={upload.isPending || !!uploadProgress}
                            onClick={() => triggerUpload(key, 'file')}
                          >
                            {hasFile ? (
                              <Plus className="h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <Upload className="h-3.5 w-3.5 shrink-0" />
                            )}
                            <span className="whitespace-nowrap">{uploadBtnLabel}</span>
                          </button>
                          <span className="w-px bg-slate-200" aria-hidden="true" />
                          <button
                            type="button"
                            className="inline-flex w-[30px] items-center justify-center text-slate-500 transition-colors hover:bg-primary-soft hover:text-primary-dark disabled:opacity-50"
                            title={'Chụp ảnh ' + label}
                            aria-label={'Chụp ảnh ' + label}
                            disabled={upload.isPending || !!uploadProgress}
                            onClick={() => triggerUpload(key, 'camera')}
                          >
                            <Camera className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        !hasFile && <span className="text-muted-foreground">—</span>
                      )}
                    </div>
                  </td>
                  <td className="w-[128px] whitespace-nowrap px-3.5 py-2.5 align-middle">
                    <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium select-none">
                      <input
                        type="checkbox"
                        className="h-4 w-4 shrink-0 rounded border-slate-300 accent-primary"
                        checked={hasPaper}
                        disabled={!canWrite || mark.isPending}
                        onChange={() => togglePaper(key, hasPaper)}
                      />
                      <span className={hasPaper ? 'font-semibold text-success' : 'text-muted-foreground'}>
                        {hasPaper ? 'Đã nộp' : 'Chưa nộp'}
                      </span>
                    </label>
                  </td>
                  <td className="w-[106px] whitespace-nowrap px-3.5 py-2.5 text-right align-middle text-xs tabular-nums text-muted-foreground">
                    {d?.updated_at || d?.paper_at ? fmtDate(d.updated_at ?? d.paper_at) : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {canUpload && (
        <>
          <input
            ref={cameraRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const list = e.target.files;
              if (list?.length) void onUploadFiles(list, targetDocTypeRef.current);
              e.target.value = '';
            }}
          />
          <input
            ref={fileRef}
            type="file"
            multiple
            accept={ALLOWED_DOC_EXT.map((ext) => '.' + ext).join(',')}
            className="hidden"
            onChange={(e) => {
              const list = e.target.files;
              if (list?.length) void onUploadFiles(list, targetDocTypeRef.current);
              e.target.value = '';
            }}
          />
        </>
      )}
    </div>
  );
}
