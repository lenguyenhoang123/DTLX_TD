import { useEffect, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { StudentIdentityDetails } from '../StudentIdentityDetails';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck2,
  Loader2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  ADMISSIONS_LIST_KEY,
  getOnlineAdmissionDocumentUrl,
  useGetOnlineAdmission,
  useReviewOnlineAdmission,
  type ApiAdmissionStatus,
  type ApiReviewAction,
} from '@/api/admissions';
import { useListCourses } from '@/api/endpoints/courses/courses';
import { useListInstructors } from '@/api/endpoints/instructors/instructors';
import { useListInvestors } from '@/api/endpoints/investors/investors';
import { DetailRow, StatusBadge } from '@/components/features/admin/common';
import {
  courseFitsAdmission,
  formatVnDate,
  formatVnDateTime,
  getAdmissionFieldErrors,
  isUpgradeClass,
} from '@/components/features/admissions/admissions-domain';
import { Loading } from '@/components/shared/Feedback';
import { Field, Input, Select } from '@/components/shared/Field';
import { Button } from '@/components/ui/button';
import { toApiError } from '@/lib/api-error';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { useOrgModel } from '@/auth/org-meta';
import { getErrorMessage } from '@/utils/error';

const DOC_SLOTS_LABELS: ReadonlyArray<[string, string]> = [
  ['portrait', 'Ảnh chân dung'],
  ['cccd_front', 'Căn cước – mặt trước'],
  ['cccd_back', 'Căn cước – mặt sau'],
  ['health_check', 'Giấy khám sức khoẻ'],
  ['application_form', 'Đơn đề nghị học lái xe'],
  ['gplx', 'Giấy phép lái xe đang có'],
];

export function admissionStatusBadgeTone(
  status: ApiAdmissionStatus | string,
): 'good' | 'bad' | 'warn' | 'muted' {
  switch (status) {
    case 'APPROVED':
    case 'ENROLLED':
      return 'good';
    case 'NEED_SUPPLEMENT':
      return 'warn';
    case 'REJECTED':
      return 'bad';
    default:
      return 'muted';
  }
}

export function OnlineAdmissionReviewDrawer({
  admissionId,
  onDone,
}: {
  admissionId: string;
  onDone?: () => void;
}) {
  const permissions = useAuthStore((s) => s.permissions);
  const orgModel = useOrgModel();
  const canManage = orgModel === 'SCHOOL_ATTACHED' ? permissions.has('admission:write') : permissions.has('student:manage');
  const canEnroll = canManage && (orgModel !== 'SCHOOL_ATTACHED' ||
    (permissions.has('student:manage') && permissions.has('enrollment:write')));
  const detailQuery = useGetOnlineAdmission(admissionId);
  const reviewMutation = useReviewOnlineAdmission();

  const courses = useListCourses(
    { per_page: 100, status: 'OPEN' },
    { query: { enabled: canEnroll && permissions.has('course:read') } },
  );
  const investors = useListInvestors(
    { per_page: 100 },
    { query: { enabled: canEnroll && permissions.has('investor:read') } },
  );
  const instructors = useListInstructors(
    { per_page: 100 },
    { query: { enabled: canEnroll && permissions.has('instructor:read') } },
  );

  const adm = detailQuery.data?.data;

  const [action, setAction] = useState<ApiReviewAction>('APPROVE');
  const [reviewNote, setReviewNote] = useState('');
  const [courseId, setCourseId] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [investorId, setInvestorId] = useState('');
  const [instructorId, setInstructorId] = useState('');
  const [contactInstructorId, setContactInstructorId] = useState('');
  const [healthCheckDate, setHealthCheckDate] = useState('');
  const [openingDoc, setOpeningDoc] = useState<string | null>(null);
  const [previewDialog, setPreviewDialog] = useState<{
    open: boolean;
    url: string;
    title: string;
  }>({ open: false, url: '', title: '' });

  useEffect(() => {
    if (!adm) return;
    setCourseId(adm.course_id ?? '');
    setHealthCheckDate(adm.health_check_date ?? '');
    if (adm.status === 'APPROVED') {
      setAction(canEnroll ? 'ENROLL' : 'REQUEST_SUPPLEMENT');
    } else {
      setAction('APPROVE');
    }
  }, [adm, canEnroll]);

  if (detailQuery.isPending) {
    return <Loading label="Đang tải hồ sơ tuyển sinh..." />;
  }
  if (detailQuery.isError || !adm) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {getErrorMessage(detailQuery.error)}
      </p>
    );
  }

  const isFinal = adm.status === 'ENROLLED' || adm.status === 'REJECTED';
  const elig = adm.eligibility;
  // Khai số năm lái xe an toàn thấp hơn mức hạng này yêu cầu: máy chủ sẽ không cho tiếp nhận.
  const yearsShort = !!elig?.is_upgrade && adm.safe_driving_years != null &&
    adm.safe_driving_years < elig.required_seniority_years;
  const eligible = !!elig?.passed && !yearsShort;
  const isUpgrade = elig?.is_upgrade ?? isUpgradeClass(adm.training_class_code || adm.license_class || '');
  const reviewError = reviewMutation.variables?.id === adm.id && reviewMutation.error
    ? toApiError(reviewMutation.error)
    : null;
  const reviewFieldErrors = reviewError ? getAdmissionFieldErrors(reviewError) : {};

  // Chỉ khóa đúng hạng + cơ sở thí sinh đăng ký — khóa đã gắn sẵn
  // trên hồ sơ vẫn hiện kể cả khi nằm ngoài tập lọc.
  const enrollCourses = (courses.data?.data ?? []).filter((c) => courseFitsAdmission(c, adm));
  const courseOptions = enrollCourses.some((c) => c.id === courseId)
    ? enrollCourses
    : [
        ...(courses.data?.data ?? []).filter((c) => c.id === courseId),
        ...enrollCourses,
      ];

  const handleOpenDocument = async (docType: string, view: boolean) => {
    setOpeningDoc(`${docType}:${view ? '1' : '0'}`);
    try {
      const res = await getOnlineAdmissionDocumentUrl(adm.id, docType, view);
      if (view) {
        // Mở dialog xem file
        const docLabel = DOC_SLOTS_LABELS.find(([key]) => key === docType)?.[1] || 'Tệp đính kèm';
        setPreviewDialog({
          open: true,
          url: res.data.url,
          title: docLabel,
        });
      } else {
        // Download file
        window.open(res.data.url, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setOpeningDoc(null);
    }
  };

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!canManage || (action === 'ENROLL' && !canEnroll)) {
      toast.error('Tài khoản không được cấp quyền thực hiện thao tác này.');
      return;
    }
    if (
      (action === 'REQUEST_SUPPLEMENT' || action === 'REJECT') &&
      !reviewNote.trim()
    ) {
      toast.error('Vui lòng nhập nội dung phản hồi gửi thí sinh.');
      return;
    }
    if (action === 'ENROLL' && !courseId) {
      toast.error('Vui lòng chọn khóa học đang mở để tiếp nhận chính thức học viên.');
      return;
    }

    try {
      await reviewMutation.mutateAsync({
        id: adm.id,
        data: {
          action,
          review_note: reviewNote.trim() || null,
          course_id: courseId || null,
          student_code: action === 'ENROLL' && studentCode.trim() ? studentCode.trim() : null,
          investor_id: action === 'ENROLL' && investorId ? investorId : null,
          instructor_id: action === 'ENROLL' && instructorId ? instructorId : null,
          contact_instructor_id:
            action === 'ENROLL' && contactInstructorId ? contactInstructorId : null,
          health_check_date: healthCheckDate || null,
        },
      });
      void queryClient.invalidateQueries({ queryKey: [ADMISSIONS_LIST_KEY] });
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/students'] });
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/enrollments'] });
      setReviewNote('');
      toast.success('Đã cập nhật kết quả xét duyệt hồ sơ');
      onDone?.();
    } catch (err) {
      const error = toApiError(err);
      if (error.status === 409) return;

      const message = getAdmissionFieldErrors(error).safe_driving_years ?? getErrorMessage(error);
      if (message) toast.error(message);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Summary */}
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border bg-muted/30 p-3.5">
        <div>
          <p className="font-mono text-xs text-muted-foreground">
            Mã hồ sơ <strong>{adm.code}</strong> · gửi lúc {formatVnDateTime(adm.created_at)}
          </p>
          <h3 className="mt-0.5 text-lg font-bold text-foreground">{adm.full_name}</h3>
          <p className="text-xs text-muted-foreground">
            {adm.training_class_name || `Hạng ${adm.training_class_code}`}
            {adm.course_code || adm.intake_code
              ? ` · Khoá ${adm.course_code || adm.intake_code}`
              : ' · Khoá kế tiếp'}
            {adm.campus ? ` · ${adm.campus.short_name}` : ''}
          </p>
        </div>
        <StatusBadge label={adm.status_label} tone={admissionStatusBadgeTone(adm.status)} />
      </div>

      {/* Statutory DM_HangDT Eligibility Evaluation */}
      {elig && (
        <div
          className={`rounded-xl border p-3.5 text-sm ${
            eligible
              ? 'border-success/30 bg-success-soft/70 text-success'
              : 'border-destructive/30 bg-destructive-soft/80 text-destructive'
          }`}
        >
          <div className="flex items-center gap-2 font-semibold">
            {eligible ? (
              <CheckCircle2 size={17} className="text-success" />
            ) : (
              <AlertTriangle size={17} className="text-destructive" />
            )}
            <span>
              {eligible
                ? 'Đạt điều kiện độ tuổi & thâm niên theo danh mục hạng đào tạo'
                : 'Cảnh báo chưa đạt điều kiện độ tuổi / nâng hạng'}
            </span>
          </div>
          <p className="mt-1 text-xs opacity-90">
            Tuổi tại {elig.reference_label.charAt(0).toLowerCase() + elig.reference_label.slice(1)} ({formatVnDate(elig.reference_date)}):{' '}
            <strong>{elig.applicant_age} tuổi</strong> (tối thiểu {elig.min_age} tuổi · đủ tuổi từ{' '}
            {formatVnDate(elig.eligible_from_date)})
            {elig.is_upgrade && elig.required_seniority_years > 0
              ? ` · Thâm niên yêu cầu: ${elig.required_seniority_years} năm`
              : ''}
          </p>
          {yearsShort && (
            <p className="mt-1.5 text-xs font-medium">
              Thí sinh khai {adm.safe_driving_years} năm lái xe an toàn, hạng này cần ít nhất{' '}
              {elig.required_seniority_years} năm.
            </p>
          )}
          {elig.reasons && elig.reasons.length > 0 && (
            <ul className="mt-1.5 list-disc pl-5 text-xs font-medium">
              {elig.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Personal & Registration Information */}
      <div className="rounded-xl border p-3.5">
        <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Thông tin người đăng ký
        </h4>
        <StudentIdentityDetails key={admissionId} studentId={admissionId} cccd_number={adm.cccd_number} phone={adm.phone} admission />
        <DetailRow label="Ngày sinh">
          {formatVnDate(adm.date_of_birth)} {adm.gender ? `(${adm.gender})` : ''}
        </DetailRow>
        {adm.cccd_issued_at && (
          <DetailRow label="Ngày cấp căn cước">{formatVnDate(adm.cccd_issued_at)}</DetailRow>
        )}
        {adm.email && <DetailRow label="Email">{adm.email}</DetailRow>}
        <DetailRow label="Nơi cư trú">{adm.address}</DetailRow>
        {adm.campus && (
          <DetailRow label="Cơ sở ghi danh">
            {adm.campus.name} ({adm.campus.short_name})
          </DetailRow>
        )}
        {(isUpgrade ||
          adm.existing_license_class ||
          adm.existing_license_no ||
          adm.existing_license_issued_at ||
          adm.existing_license_expires_at ||
          adm.existing_license_issued_place ||
          adm.safe_driving_years != null ||
          adm.license_revoked != null) && (
          <>
            <DetailRow label="Số GPLX đã có">{adm.existing_license_no || '—'}</DetailRow>
            <DetailRow label="Hạng GPLX đã có">
              {adm.existing_license_class ? `Hạng ${adm.existing_license_class}` : '—'}
            </DetailRow>
            <DetailRow label="Ngày cấp GPLX đã có">
              {adm.existing_license_issued_at
                ? formatVnDate(adm.existing_license_issued_at)
                : '—'}
            </DetailRow>
            <DetailRow label="Ngày hết hạn GPLX đã có">
              {adm.existing_license_expires_at
                ? formatVnDate(adm.existing_license_expires_at)
                : '—'}
            </DetailRow>
            <DetailRow label="Nơi cấp GPLX đã có">
              {adm.existing_license_issued_place || '—'}
            </DetailRow>
            <DetailRow label="Số năm lái xe an toàn">
              {adm.safe_driving_years ?? '—'}
              {reviewFieldErrors.safe_driving_years && (
                <span role="alert" className="mt-1 block text-xs text-destructive">
                  {reviewFieldErrors.safe_driving_years}
                </span>
              )}
            </DetailRow>
            <DetailRow label="Đã từng bị tước giấy phép">
              {adm.license_revoked == null ? '—' : adm.license_revoked ? 'Có' : 'Không'}
            </DetailRow>
            {Boolean(adm.declared_safe_km) && (
              <DetailRow label="Km lái xe an toàn">
                {adm.declared_safe_km?.toLocaleString('vi-VN')} km
              </DetailRow>
            )}
          </>
        )}
        {isUpgrade && adm.safe_driving_years == null && (
          <p role="status" className="mt-2 text-xs text-warning">
            Chưa khai số năm lái xe an toàn, bổ sung sau khi tiếp nhận
          </p>
        )}
        {adm.health_check_date && (
          <DetailRow label="Ngày khám sức khoẻ">{formatVnDate(adm.health_check_date)}</DetailRow>
        )}
        {adm.referrer && <DetailRow label="Người giới thiệu">{adm.referrer}</DetailRow>}
        {adm.applicant_note && <DetailRow label="Ghi chú thí sinh">{adm.applicant_note}</DetailRow>}
        {adm.student_code && (
          <DetailRow label="Mã học viên đã cấp">
            <span className="font-mono font-bold text-primary-dark">{adm.student_code}</span>
          </DetailRow>
        )}
      </div>

      {/* Uploaded Dossier Files */}
      <div className="rounded-xl border p-3.5">
        <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Tệp &amp; ảnh giấy tờ đính kèm
        </h4>
        <div className="divide-y">
          {DOC_SLOTS_LABELS.map(([docType, label]) => {
            const entry = adm.documents?.[docType];
            const files = entry?.files ?? [];
            const hasFile = Boolean(files.length > 0 || entry?.file_key);
            const title = files[files.length - 1]?.title || entry?.title || '';
            return (
              <div
                key={docType}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-medium text-foreground">{label}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {hasFile ? title || 'Đã tải tệp lên' : 'Chưa đính kèm'}
                  </div>
                  {docType === 'portrait' && files.some((file) => file.low_resolution) && (
                    <div className="mt-1 text-xs text-warning">Ảnh chân dung có độ phân giải thấp</div>
                  )}
                </div>
                {hasFile ? (
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={openingDoc !== null}
                      onClick={() => void handleOpenDocument(docType, true)}
                    >
                      <ExternalLink size={13} />
                      Xem tệp
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={openingDoc !== null}
                      onClick={() => void handleOpenDocument(docType, false)}
                    >
                      <Download size={13} />
                    </Button>
                  </div>
                ) : (
                  <StatusBadge label="Chưa nộp" tone="muted" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Staff Review Action Form */}
      {canManage && !isFinal && (
        <form onSubmit={(e) => void handleSubmitReview(e)} className="space-y-3 rounded-xl border bg-card p-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Thẩm định &amp; xử lý hồ sơ
          </h4>

          <Field label="Quyết định xử lý" required error={reviewFieldErrors.action}>
            <Select
              value={action}
              onChange={(e) => setAction(e.target.value as ApiReviewAction)}
            >
              {adm.status !== 'APPROVED' && (
                <option value="APPROVE">Duyệt hồ sơ trực tuyến — hẹn nộp bản giấy</option>
              )}
              {canEnroll && (
                <option value="ENROLL">
                  Tiếp nhận chính thức vào khóa học &amp; cấp mã học viên
                </option>
              )}
              {adm.status !== 'APPROVED' && (
                <option value="MARK_REVIEWING">Đánh dấu Đang xem xét</option>
              )}
              <option value="REQUEST_SUPPLEMENT">Yêu cầu thí sinh bổ sung giấy tờ</option>
              <option value="REJECT">Từ chối tiếp nhận hồ sơ</option>
            </Select>
          </Field>

          {canEnroll && action === 'ENROLL' && (
            <div className="grid gap-3 rounded-lg border bg-muted/20 p-3 sm:grid-cols-2">
              <Field label="Khóa học tiếp nhận" required className="sm:col-span-2" error={reviewFieldErrors.course_id}>
                <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                  <option value="">— Chọn khóa học đang mở —</option>
                  {courseOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.name} (Hạng {c.license_class}
                      {c.campus_code ? ` · ${c.campus_code}` : ''})
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Mã học viên" hint="Để trống hệ thống tự cấp mã theo năm" error={reviewFieldErrors.student_code}>
                <Input
                  placeholder="Tự động cấp mã"
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value)}
                />
              </Field>
              <Field label="Ngày khám sức khoẻ" error={reviewFieldErrors.health_check_date}>
                <Input
                  type="date"
                  value={healthCheckDate}
                  onChange={(e) => setHealthCheckDate(e.target.value)}
                />
              </Field>
              <Field label="Nhà đầu tư" error={reviewFieldErrors.investor_id}>
                <Select value={investorId} onChange={(e) => setInvestorId(e.target.value)}>
                  <option value="">Không gắn nhà đầu tư</option>
                  {(investors.data?.data ?? []).map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.code} — {inv.full_name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Giáo viên phụ trách" error={reviewFieldErrors.instructor_id}>
                <Select value={instructorId} onChange={(e) => setInstructorId(e.target.value)}>
                  <option value="">Chưa phân công</option>
                  {(instructors.data?.data ?? []).map((ins) => (
                    <option key={ins.id} value={ins.id}>
                      {ins.code} — {ins.full_name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Đầu mối nộp hồ sơ (thầy)" className="sm:col-span-2" error={reviewFieldErrors.contact_instructor_id}>
                <Select
                  value={contactInstructorId}
                  onChange={(e) => setContactInstructorId(e.target.value)}
                >
                  <option value="">Chưa phân công</option>
                  {(instructors.data?.data ?? []).map((ins) => (
                    <option key={ins.id} value={ins.id}>
                      {ins.code} — {ins.full_name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          )}

          <Field
            label={
              action === 'REQUEST_SUPPLEMENT'
                ? 'Nội dung yêu cầu bổ sung gửi thí sinh'
                : action === 'REJECT'
                  ? 'Lý do từ chối tiếp nhận'
                  : 'Ghi chú phản hồi / lịch hẹn nộp bản giấy'
            }
            required={action === 'REQUEST_SUPPLEMENT' || action === 'REJECT'}
            error={reviewFieldErrors.review_note}
          >
            <textarea
              rows={2}
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              placeholder={
                action === 'REQUEST_SUPPLEMENT'
                  ? 'VD: Ảnh căn cước mặt sau bị mờ, vui lòng chụp lại rõ đủ 4 góc...'
                  : action === 'REJECT'
                    ? 'VD: Chưa đủ độ tuổi hoặc thời gian lái xe an toàn theo quy định...'
                    : 'VD: Đã duyệt hồ sơ – mời anh/chị mang bản gốc đến văn phòng hoàn tất thủ tục...'
              }
              className="ui-input w-full px-3 py-2 text-sm"
            />
          </Field>

          {reviewError?.status === 409 && (
            <p role="alert" className="text-sm text-destructive">{reviewError.message}</p>
          )}
          <div className="flex justify-end">
            <Button type="submit" disabled={reviewMutation.isPending}>
              {reviewMutation.isPending ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  Đang lưu...
                </>
              ) : (
                <>
                  <FileCheck2 size={15} />
                  Xác nhận xử lý
                </>
              )}
            </Button>
          </div>
        </form>
      )}

      {/* History Log */}
      <div className="rounded-xl border p-3.5">
        <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Lịch sử xử lý
        </h4>
        <div className="space-y-2.5">
          {[...(adm.history ?? [])].reverse().map((item, idx) => (
            <div key={`${item.at}-${idx}`} className="border-l-2 border-primary/60 pl-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-foreground">{item.actor}</strong>
                <span className="font-mono text-muted-foreground">
                  {formatVnDateTime(item.at)}
                </span>
              </div>
              <p className="mt-0.5 text-muted-foreground">{item.action}</p>
            </div>
          ))}
        </div>
      </div>

      {/* File Preview Dialog */}
      <Dialog.Root
        open={previewDialog.open}
        onOpenChange={(open) => setPreviewDialog({ ...previewDialog, open })}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="ui-overlay fixed inset-0 z-[100]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[110] w-[calc(100%-2rem)] max-w-6xl h-[90vh] -translate-x-1/2 -translate-y-1/2 rounded-xl bg-card shadow-xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b px-6 py-4 shrink-0">
              <Dialog.Title className="text-lg font-semibold">
                {previewDialog.title}
              </Dialog.Title>
              <Dialog.Close asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setPreviewDialog({ open: false, url: '', title: '' })}
                >
                  <X size={16} />
                </Button>
              </Dialog.Close>
            </div>
            <Dialog.Description className="sr-only">
              Xem trước tệp đính kèm
            </Dialog.Description>
            <div className="flex-1 min-h-0 overflow-auto bg-muted/30 flex items-center justify-center p-4">
              {previewDialog.url && (
                <img
                  src={previewDialog.url}
                  alt={previewDialog.title}
                  className="max-w-full max-h-full object-contain"
                />
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
