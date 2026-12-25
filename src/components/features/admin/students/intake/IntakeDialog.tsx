import { maskStudentIdentity } from '@/lib/mask-student-identity';
import { useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Camera, QrCode } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { applyServerValidation } from '@/lib/api-validation';
import { toApiError } from '@/lib/api-error';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { useCreateStudent, useParseStudentQR } from '@/api/endpoints/students/students';
import { useCreateEnrollment, useMarkEnrollmentDocument } from '@/api/endpoints/enrollments/enrollments';
import { useListCourses } from '@/api/endpoints/courses/courses';
import { useListTrainingClasses } from '@/api/admissions';
import {
  detectQrFromDataUrl,
  isUpgradeClass,
  parseCccdQrPayload,
  readImageAsDataUrl,
} from '@/components/features/admissions/admissions-domain';
import { useListInvestors } from '@/api/endpoints/investors/investors';
import { useListInstructors, useUpdateInstructor } from '@/api/endpoints/instructors/instructors';
import type { CreateStudentRequest, Student } from '@/api/models';
import { completeIntake } from '@/components/features/admin/student-intake';
import { DOC_TYPES, type DocType } from '@/components/features/admin/enrollments/document-types';
import { intakeFullNameError, intakeSchema, type IntakeValues, INTAKE_RECEIVED_DOCS } from '@/components/features/admin/students/intake/intake.schema';
import { GENDER_LABELS, ID_DOCUMENT_TYPE_LABELS, THEORY_MODE_LABELS } from '@/lib/student-profile-labels';

export function IntakeDialog({ onClose, existing }: { onClose: () => void; existing?: Student }) {
  const [savedId, setSavedId] = useState<string | null>(existing?.id ?? null);
  const savedIdRef = useRef<string | null>(existing?.id ?? null);
  const inFlight = useRef(false);
  const [uncertain, setUncertain] = useState(false);
  const permissions = useAuthStore((state) => state.permissions);
  const parseQR = useParseStudentQR();
  const [qrReading, setQrReading] = useState(false);
  const qrImageInput = useRef<HTMLInputElement>(null);
  const createStudent = useCreateStudent();
  const createEnrollment = useCreateEnrollment();
  const markDoc = useMarkEnrollmentDocument();
  const courses = useListCourses(
    { per_page: 100, status: 'OPEN' },
    { query: { enabled: permissions.has('course:read') } },
  );
  const trainingClasses = useListTrainingClasses(
    { active_only: true },
    permissions.has('course:read'),
  );
  const investors = useListInvestors(
    { per_page: 100 },
    { query: { enabled: permissions.has('investor:read') } },
  );
  const instructors = useListInstructors(
    { per_page: 100 },
    { query: { enabled: permissions.has('instructor:read') } },
  );
  const updateInstructor = useUpdateInstructor();
  const canWriteInstructor = permissions.has('instructor:manage');
  const [receivedDocs, setReceivedDocs] = useState<Set<DocType>>(() => new Set());
  const [cccdWarning, setCccdWarning] = useState('');
  const pending =
    createStudent.isPending ||
    createEnrollment.isPending ||
    markDoc.isPending ||
    parseQR.isPending ||
    qrReading;
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    watch,
    formState: { errors },
  } = useForm<IntakeValues>({
    resolver: zodResolver(intakeSchema),
    defaultValues: {
      qr_data: '',
      code: existing?.code ?? '',
      full_name: existing?.full_name ?? '',
      cccd_number: '',
      gender: existing?.gender ?? '',
      id_document_type: existing?.id_document_type === 'PASSPORT' ? 'PASSPORT' : 'CCCD',
      cccd_issued_at: existing?.cccd_issued_at?.slice(0, 10) ?? '',
      cccd_issued_place: existing?.cccd_issued_place ?? '',
      email: existing?.email ?? '',
      data_consent: !!existing?.data_consent_at,
      birth_year: existing?.birth_year ? String(existing.birth_year) : '',
      phone: existing?.phone ?? '',
      address: existing?.address ?? '',
      course_id: '',
      investor_id: '',
      instructor_id: '',
      contact_instructor_id: '',
      health_check_date: '',
      existing_license_no: '',
      existing_license_class: '',
      existing_license_issued_at: '',
      existing_license_expires_at: '',
      existing_license_issued_place: '',
      safe_driving_years: '',
      license_revoked: '',
      theory_mode: 'CENTER',
    },
  });

  const idDocumentType = watch('id_document_type');
  const selectedCourse = (courses.data?.data ?? []).find((c) => c.id === watch('course_id'));
  const matchedTrainingClass = (trainingClasses.data?.data ?? []).find(
    (tc) =>
      selectedCourse?.license_class &&
      tc.code.toUpperCase() === selectedCourse.license_class.toUpperCase(),
  );
  const isUpgradeCourse = matchedTrainingClass
    ? matchedTrainingClass.is_upgrade
    : selectedCourse?.license_class
      ? isUpgradeClass(selectedCourse.license_class)
      : false;
  const existingGplxChoices = matchedTrainingClass?.allowed_existing_classes
    ? matchedTrainingClass.allowed_existing_classes
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : ['A1', 'A', 'B.01', 'B1', 'B', 'B2', 'C1', 'C', 'D1', 'D2', 'D', 'BE', 'C1E', 'CE', 'DE'];

  const selectedInstructor = (instructors.data?.data ?? []).find(
    (t) => t.id === watch('contact_instructor_id'),
  );

  const applyParsed = (d: NonNullable<Awaited<ReturnType<typeof parseQR.mutateAsync>>>) => {
    setValue('id_document_type', 'CCCD');
    if (d.cccd_number) setValue('cccd_number', d.cccd_number);
    if (d.gender) setValue('gender', d.gender);
    if (d.full_name) setValue('full_name', d.full_name);
    if (d.birth_year) setValue('birth_year', String(d.birth_year));
    if (d.address) setValue('address', d.address);
    if (d.cccd_exists && d.existing_student_id && d.existing_student_code) {
      savedIdRef.current = d.existing_student_id;
      setSavedId(d.existing_student_id);
      setValue('code', d.existing_student_code);
      setCccdWarning(
        d.address_differs
          ? 'Địa chỉ QR khác hồ sơ đã lưu. Kiểm tra và cập nhật tại màn hình hồ sơ nếu cần; ghi danh không sửa thông tin gốc.'
          : 'Đã tìm thấy hồ sơ trong phạm vi của bạn. Chỉ tạo ghi danh mới.',
      );
    } else if (d.cccd_exists) {
      setCccdWarning(
        `CCCD ${maskStudentIdentity(d.cccd_number)} đã có hồ sơ${d.existing_student_code ? ` (${d.existing_student_code})` : ' ngoài phạm vi của bạn'} — mở hồ sơ hiện có để ghi danh, không tạo trùng.`,
      );
    }
    toast.success('Đã đọc QR — kiểm tra lại trước khi lưu (đọc QR ≠ xác thực định danh)');
  };

  const onParseQR = async () => {
    const raw = watch('qr_data').trim();
    if (!raw || pending || savedIdRef.current || inFlight.current) return;
    setCccdWarning('');
    try {
      const d = await parseQR.mutateAsync({ data: { qr_data: raw } });
      if (d) applyParsed(d);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const onPickQRImage = async (file: File | undefined) => {
    if (!file || pending || savedIdRef.current || inFlight.current) return;
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 100 * 1024 * 1024) {
      toast.error('Chọn ảnh JPEG/PNG không quá 100 MB.');
      return;
    }
    setCccdWarning('');
    setQrReading(true);
    try {
      // Giải mã cục bộ trên thiết bị (giống trang tuyển sinh) —
      // BarcodeDetector trước, jsQR nhiều mức phân giải/crop sau.
      const raw = await detectQrFromDataUrl(await readImageAsDataUrl(file));
      if (!raw) {
        toast.error(
          'Không nhận diện được mã QR CCCD trong ảnh — thử ảnh rõ mã QR hơn.',
        );
        return;
      }
      try {
        const d = await parseQR.mutateAsync({ data: { qr_data: raw } });
        if (d) applyParsed(d);
      } catch {
        // Endpoint parse không dùng được → điền từ parse cục bộ
        // (mất phần kiểm tra hồ sơ tồn tại, vẫn còn guard CONFLICT khi lưu).
        const p = parseCccdQrPayload(raw)!;
        setValue('id_document_type', 'CCCD');
        setValue('cccd_number', p.cccd);
        setValue('full_name', p.fullName);
        if (p.birthDate) setValue('birth_year', p.birthDate.slice(0, 4));
        if (p.address) setValue('address', p.address);
        toast.success('Đã đọc QR — kiểm tra lại trước khi lưu (đọc QR ≠ xác thực định danh)');
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setQrReading(false);
    }
  };

  const onSubmit = handleSubmit(async (values) => {
    if (pending || inFlight.current || uncertain || (!savedIdRef.current && cccdWarning)) return;
    if (
      !permissions.has('enrollment:write') ||
      (!savedIdRef.current && !permissions.has('student:manage'))
    )
      return;
    const fullNameError = intakeFullNameError(values.full_name, !!savedIdRef.current);
    if (fullNameError) {
      setError('full_name', { type: 'manual', message: fullNameError });
      return;
    }
    if (
      values.existing_license_issued_at &&
      values.existing_license_expires_at &&
      values.existing_license_expires_at < values.existing_license_issued_at
    ) {
      setError('existing_license_expires_at', {
        type: 'manual',
        message: 'Ngày hết hạn không được nhỏ hơn ngày cấp',
      });
      return;
    }
    if (isUpgradeCourse) {
      let missingUpgradeInfo = false;
      if (!values.existing_license_no.trim()) {
        setError('existing_license_no', {
          type: 'manual',
          message: 'Bắt buộc nhập số GPLX đã có khi nâng hạng',
        });
        missingUpgradeInfo = true;
      }
      if (!values.existing_license_class.trim()) {
        setError('existing_license_class', {
          type: 'manual',
          message: 'Bắt buộc chọn hạng GPLX đã có khi nâng hạng',
        });
        missingUpgradeInfo = true;
      }
      if (!values.existing_license_issued_at) {
        setError('existing_license_issued_at', {
          type: 'manual',
          message: 'Bắt buộc nhập ngày cấp GPLX đã có',
        });
        missingUpgradeInfo = true;
      }
      if (!values.existing_license_expires_at) {
        setError('existing_license_expires_at', {
          type: 'manual',
          message: 'Bắt buộc nhập ngày hết hạn GPLX đã có',
        });
        missingUpgradeInfo = true;
      }
      if (!values.existing_license_issued_place.trim()) {
        setError('existing_license_issued_place', {
          type: 'manual',
          message: 'Bắt buộc nhập nơi cấp GPLX đã có khi nâng hạng',
        });
        missingUpgradeInfo = true;
      }
      if (!values.safe_driving_years.trim()) {
        setError('safe_driving_years', {
          type: 'manual',
          message: 'Bắt buộc nhập số năm lái xe an toàn khi nâng hạng',
        });
        missingUpgradeInfo = true;
      }
      if (missingUpgradeInfo) return;
    }
    inFlight.current = true;
    const studentData: CreateStudentRequest = {
      code: values.code.trim(),
      full_name: values.full_name.trim(),
      ...(values.cccd_number ? { cccd_number: values.cccd_number.trim() } : {}),
      ...(values.gender ? { gender: values.gender } : {}),
      id_document_type: values.id_document_type,
      ...(values.cccd_issued_at ? { cccd_issued_at: values.cccd_issued_at } : {}),
      ...(values.cccd_issued_place.trim() ? { cccd_issued_place: values.cccd_issued_place.trim() } : {}),
      ...(values.email.trim() ? { email: values.email.trim() } : {}),
      ...(values.data_consent ? { data_consent: true } : {}),
      ...(values.birth_year ? { birth_year: Number(values.birth_year) } : {}),
      ...(values.phone ? { phone: values.phone } : {}),
      ...(values.address ? { address: values.address } : {}),
    };
    try {
      await completeIntake(
        savedIdRef.current,
        studentData,
        {
          course_id: values.course_id,
          ...(values.investor_id ? { investor_id: values.investor_id } : {}),
          ...(values.instructor_id ? { instructor_id: values.instructor_id } : {}),
          ...(values.contact_instructor_id ? { contact_instructor_id: values.contact_instructor_id } : {}),
          ...(values.health_check_date ? { health_check_date: values.health_check_date } : {}),
          ...(values.existing_license_no.trim()
            ? { existing_license_no: values.existing_license_no.trim() }
            : {}),
          ...(values.existing_license_class.trim()
            ? { existing_license_class: values.existing_license_class.trim() }
            : {}),
          ...(values.existing_license_issued_at
            ? { existing_license_issued_at: values.existing_license_issued_at }
            : {}),
          ...(values.existing_license_expires_at
            ? { existing_license_expires_at: values.existing_license_expires_at }
            : {}),
          ...(values.existing_license_issued_place.trim()
            ? { existing_license_issued_place: values.existing_license_issued_place.trim() }
            : {}),
          ...(values.safe_driving_years.trim()
            ? { safe_driving_years: Number(values.safe_driving_years) }
            : {}),
          ...(values.license_revoked !== ''
            ? { license_revoked: values.license_revoked === 'true' }
            : {}),
          theory_mode: values.theory_mode,
        },
        {
          createStudent: async (data) => {
            const res = await createStudent.mutateAsync({ data });
            if (!res.data?.id) {
              setUncertain(true);
              void queryClient.invalidateQueries({ queryKey: ['/api/v1/students'] });
            }
            return res.data?.id;
          },
          onStudentSaved: (id) => {
            savedIdRef.current = id;
            setSavedId(id);
            void queryClient.invalidateQueries({ queryKey: ['/api/v1/students'] });
          },
          createEnrollment: async (data) => {
            const result = await createEnrollment.mutateAsync({ data });
            const eid = result.data?.id;
            if (eid) {
              const outcomes = await Promise.allSettled([...receivedDocs].map((docType) => markDoc.mutateAsync({ id: eid, docType, data: { has_paper: true } })));
              if (outcomes.some((outcome) => outcome.status === 'rejected')) toast.error('Đã ghi danh, một số giấy tờ chưa được đánh dấu. Kiểm tra lại hồ sơ.');
            }
            return result;
          },
        },
      );
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/enrollments'] });
      toast.success('Đã ghi danh học viên vào khoá');
      onClose();
    } catch (err) {
      if (savedIdRef.current) {
        const mapped = applyServerValidation(err, setError);
        setError('root', {
          type: 'server',
          message: mapped
            ? 'Hồ sơ đã được lưu. Sửa các ô báo lỗi ở phần ghi danh rồi thử lại.'
            : `Hồ sơ đã được lưu. Có thể sửa thông tin ghi danh và thử lại: ${getErrorMessage(err)}`,
        });
      } else if (toApiError(err).code === 'CONFLICT') {
        setError('cccd_number', {
          type: 'server',
          message: 'CCCD hoặc mã đã tồn tại — chọn hồ sơ hiện có để ghi danh.',
        });
      } else if (!applyServerValidation(err, setError)) {
        setError('root', { type: 'server', message: getErrorMessage(err) });
      }
    } finally {
      inFlight.current = false;
    }
  });

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && !pending && !inFlight.current && onClose()}
      pending={pending}
      title={savedId ? 'Ghi danh hồ sơ hiện có' : 'Tiếp nhận hồ sơ + ghi danh'}
      description="Quét hoặc dán dữ liệu mã QR trên thẻ CCCD (từ máy quét/ứng dụng) hoặc nhập thủ công. Hệ thống giải mã nội bộ an toàn, không gửi dữ liệu ra bên ngoài."
      className="max-w-4xl"
    >
      {/* [§11.1] Luồng hai bước theo tài liệu: hồ sơ gốc khai báo ở
          hệ thống của Sở trước, DTLX 360 chỉ ghi nhận để theo dõi —
          không giả lập xác nhận từ hệ thống Sở. */}
      <p className="mb-3 rounded-md bg-blue-50 p-2 text-sm text-blue-800">
        Hồ sơ học viên được nhập vào hệ thống quản lý, giám sát đào
        tạo lái xe của Sở trước, sau đó ghi nhận vào DTLX 360 để theo
        dõi. Khi Lưu, phần mềm kiểm tra lưu lượng của nhà đầu tư — hết
        lưu lượng sẽ báo.
      </p>
      <form onSubmit={onSubmit} className="ops-dialog-form space-y-4">
        {!savedId && (
          <div className="rounded-md border p-3">
            <Field
              label="Nội dung mã QR căn cước"
              hint="Dạng: cccd|cmnd_cũ|họ tên|ddMMyyyy|giới tính|địa chỉ|…"
            >
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  className="flex-1"
                  placeholder="0790…|…|NGUYEN VAN A|01011990|Nam|…|…"
                  {...register('qr_data')}
                />
                <Button type="button" variant="outline" onClick={onParseQR} disabled={pending}>
                  <QrCode className="h-4 w-4" />
                  {parseQR.isPending ? 'Đang đọc...' : 'Đọc QR'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => qrImageInput.current?.click()}
                  disabled={pending}
                >
                  <Camera className="h-4 w-4" />
                  {qrReading ? 'Đang giải mã...' : 'QR từ ảnh'}
                </Button>
                <input
                  ref={qrImageInput}
                  type="file"
                  accept="image/jpeg,image/png"
                  className="hidden"
                  onChange={(e) => {
                    void onPickQRImage(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </div>
            </Field>
            <p className="mt-1 text-xs text-muted-foreground">
              Ảnh thẻ CCCD chứa mã QR (JPEG/PNG ≤ 100 MB) — mã QR được đọc ngay trên thiết
              bị này, ảnh không được lưu lại.
            </p>
            {cccdWarning && (
              <p role="alert" className="mt-2 rounded-md bg-warning-soft p-2 text-sm text-warning">
                {cccdWarning}
              </p>
            )}
          </div>
        )}
        {savedId && (
          <p
            role="status"
            className="rounded-md border border-warning/30 bg-warning-soft p-3 text-sm text-warning"
          >
            Hồ sơ gốc đã có. Không tạo lại hoặc sửa hồ sơ tại bước này. {cccdWarning}
          </p>
        )}

        <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-3">
          <Field label="Mã học viên" error={errors.code?.message}>
            <Input placeholder="Để trống — tự sinh HV-<năm>-<STT>" readOnly={!!savedId} {...register('code')} />
          </Field>
          <Field
            label="Họ tên"
            required
            error={errors.full_name?.message}
            className="sm:col-span-2"
          >
            <Input readOnly={!!savedId} {...register('full_name')} />
          </Field>
          <Field
            label={idDocumentType === 'PASSPORT' ? 'Số hộ chiếu' : 'Số căn cước công dân'}
            hint={idDocumentType === 'PASSPORT' ? 'Gồm 6–20 chữ hoặc số.' : 'Gồm đúng 12 chữ số.'}
            error={errors.cccd_number?.message}
          >
            {savedId ? <span>{maskStudentIdentity(existing?.cccd_number ?? watch('cccd_number'))}</span> : <Input type="password" inputMode={idDocumentType === 'PASSPORT' ? 'text' : 'numeric'} autoComplete="off" {...register('cccd_number')} />}
          </Field>
          <Field label="Giới tính" error={errors.gender?.message}>
            <Select disabled={!!savedId} {...register('gender')}>
              <option value="">—</option>
              {Object.entries(GENDER_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </Field>
          <Field label="Loại giấy tờ" error={errors.id_document_type?.message}>
            <Select disabled={!!savedId} {...register('id_document_type')}>
              {Object.entries(ID_DOCUMENT_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </Field>
          <Field label="Ngày cấp" error={errors.cccd_issued_at?.message}>
            <Input type="date" readOnly={!!savedId} {...register('cccd_issued_at')} />
          </Field>
          <Field label="Nơi cấp" error={errors.cccd_issued_place?.message}>
            <Input readOnly={!!savedId} {...register('cccd_issued_place')} />
          </Field>
          <Field label="Email" error={errors.email?.message}>
            <Input type="email" readOnly={!!savedId} {...register('email')} />
          </Field>
          <Field label="Năm sinh" error={errors.birth_year?.message}>
            <Input type="number" min={1900} readOnly={!!savedId} {...register('birth_year')} />
          </Field>
          <Field label="Điện thoại" error={errors.phone?.message}>
            {savedId ? <span>{maskStudentIdentity(existing?.phone ?? watch('phone'))}</span> : <Input type="password" inputMode="tel" autoComplete="off" {...register('phone')} />}
          </Field>
          <Field label="Địa chỉ" error={errors.address?.message} className="sm:col-span-3">
            <Input readOnly={!!savedId} {...register('address')} />
          </Field>
          <label className="flex items-center gap-2 text-sm sm:col-span-3">
            <input type="checkbox" disabled={!!savedId} {...register('data_consent')} />
            Đồng ý xử lý dữ liệu cá nhân
          </label>
        </fieldset>

        <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
          <Field label="Khoá ghi danh" required error={errors.course_id?.message}>
            <Select {...register('course_id')}>
              <option value="">Chọn khoá</option>
              {(courses.data?.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name} ({c.license_class})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Nhà đầu tư" error={errors.investor_id?.message}>
            <Select {...register('investor_id')}>
              <option value="">Không gắn NĐT</option>
              {(investors.data?.data ?? []).map((i) => (
                <option key={i.id} value={i.id}>
                  {i.code} — {i.full_name}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Giáo viên phụ trách"
            error={errors.instructor_id?.message}
            hint="GV dạy/phụ trách học viên — khác với đầu mối nộp hồ sơ"
          >
            <Select {...register('instructor_id')}>
              <option value="">Chưa phân công</option>
              {(instructors.data?.data ?? []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.code} — {t.full_name}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Đầu mối nộp hồ sơ (thầy)"
            error={errors.contact_instructor_id?.message}
            hint={
              selectedInstructor
                ? `SĐT: ${selectedInstructor.phone ?? '—'} · Zalo: ${selectedInstructor.has_zalo ? 'Có' : 'Không'} · Lịch cabin/DAT xếp theo đầu mối này`
                : 'Lịch cabin, DAT được xếp theo đầu mối này'
            }
          >
            <Select {...register('contact_instructor_id')}>
              <option value="">Chưa phân công</option>
              {(instructors.data?.data ?? []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.code} — {t.full_name}
                </option>
              ))}
            </Select>
            {/* ORM-049 ([D] §11.1) — toggle "Thầy có Zalo" ngay tại
                intake: PATCH instructor.has_zalo của đầu mối đang
                chọn (chỉ khi có quyền instructor:write). */}
            {selectedInstructor?.id && canWriteInstructor && (
              <label className="mt-2 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={!!selectedInstructor.has_zalo}
                  disabled={updateInstructor.isPending}
                  onChange={(e) =>
                    updateInstructor.mutate(
                      {
                        id: selectedInstructor.id!,
                        data: { has_zalo: e.target.checked },
                      },
                      {
                        onSuccess: () => {
                          toast.success(
                            e.target.checked
                              ? 'Đã đánh dấu thầy có Zalo'
                              : 'Đã bỏ đánh dấu Zalo',
                          );
                          void queryClient.invalidateQueries({
                            queryKey: ['/api/v1/instructors'],
                          });
                        },
                        onError: (err) => toast.error(getErrorMessage(err)),
                      },
                    )
                  }
                />
                Thầy có Zalo
              </label>
            )}
          </Field>
          <Field label="Ngày khám sức khoẻ" error={errors.health_check_date?.message}>
            <Input type="date" {...register('health_check_date')} />
          </Field>
        </fieldset>

        <fieldset
          disabled={pending}
          className={`space-y-3 rounded-md border p-3 ${
            isUpgradeCourse ? 'border-warning/30 bg-warning-soft/40' : ''
          }`}
        >
          <legend className="px-1 text-xs font-medium text-muted-foreground">
            Thông tin GPLX đã có{' '}
            {isUpgradeCourse
              ? '(Bắt buộc đối với khoá nâng hạng)'
              : '(Nhập khi học viên đã có GPLX hoặc ghi danh nâng hạng)'}
          </legend>
          <div className="grid gap-3 sm:grid-cols-4">
            <Field
              label="Số GPLX đã có"
              required={isUpgradeCourse}
              error={errors.existing_license_no?.message}
            >
              <Input placeholder="VD: 790201234567" {...register('existing_license_no')} />
            </Field>
            <Field
              label="Hạng GPLX đã có"
              required={isUpgradeCourse}
              error={errors.existing_license_class?.message}
            >
              <Select {...register('existing_license_class')}>
                <option value="">— Chưa có —</option>
                {existingGplxChoices.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls.startsWith('Hạng') ? cls : `Hạng ${cls}`}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Ngày cấp GPLX đã có"
              required={isUpgradeCourse}
              error={errors.existing_license_issued_at?.message}
            >
              <Input type="date" {...register('existing_license_issued_at')} />
            </Field>
            <Field
              label="Ngày hết hạn GPLX đã có"
              required={isUpgradeCourse}
              error={errors.existing_license_expires_at?.message}
            >
              <Input type="date" {...register('existing_license_expires_at')} />
            </Field>
            <Field
              label="Nơi cấp GPLX đã có"
              required={isUpgradeCourse}
              error={errors.existing_license_issued_place?.message}
            >
              <Input {...register('existing_license_issued_place')} />
            </Field>
            <Field
              label="Số năm lái xe an toàn"
              required={isUpgradeCourse}
              error={errors.safe_driving_years?.message}
            >
              <Input type="number" min={0} max={60} step={1} {...register('safe_driving_years')} />
            </Field>
            <Field label="Đã bị tước giấy phép" error={errors.license_revoked?.message}>
              <Select {...register('license_revoked')}>
                <option value="">Chưa khai</option>
                <option value="false">Không</option>
                <option value="true">Có</option>
              </Select>
            </Field>
            <Field label="Hình thức học lý thuyết" error={errors.theory_mode?.message}>
              <Select {...register('theory_mode')}>
                {Object.entries(THEORY_MODE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </Select>
            </Field>
          </div>
        </fieldset>

        {/* [§11.1] Đánh dấu giấy tờ bản giấy đã nhận khi tiếp nhận —
            ghi has_paper, không phải upload file. */}
        <fieldset className="space-y-2 rounded-md border p-3">
          <legend className="px-1 text-xs font-medium text-muted-foreground">
            Giấy tờ đã nhận (bản giấy)
          </legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {INTAKE_RECEIVED_DOCS.map((dt) => {
              const label =
                DOC_TYPES.find(([k]) => k === dt)?.[1] ?? dt;
              const checked = receivedDocs.has(dt);
              return (
                <label
                  key={dt}
                  className="flex items-center gap-2 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setReceivedDocs((s) => {
                        const n = new Set(s);
                        if (e.target.checked) n.add(dt);
                        else n.delete(dt);
                        return n;
                      })
                    }
                  />
                  {label}
                </label>
              );
            })}
          </div>
        </fieldset>

        {errors.root?.message && (
          <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm text-destructive">
            {errors.root.message}
          </p>
        )}
        <div className="ops-dialog-actions">
          <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
            Huỷ
          </Button>
          <Button type="submit" disabled={pending || uncertain || (!savedId && !!cccdWarning)}>
            {pending ? 'Đang xử lý...' : savedId ? 'Ghi danh' : 'Tiếp nhận & ghi danh'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}

// ---------- Per-student alerts (ORM-054 / [D] §11.3) ----------
