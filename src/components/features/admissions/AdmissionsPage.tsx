import { maskStudentIdentity } from '@/lib/mask-student-identity';
import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  QrCode,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  lookupOnlineAdmission,
  usePublicAdmissionCatalog,
  useSubmitOnlineAdmission,
  useSupplementOnlineAdmission,
  type ApiPublicAdmissionLookup,
  type ApiPublicAdmissionReceipt,
} from '@/api/admissions';
import { appRoutes } from '@/configs/app-routes';
import { copyTextToClipboard } from '@/lib/clipboard';
import { cn } from '@/lib/utils';
import { getErrorMessage } from '@/utils/error';
import { MAX_DOC_SIZE_MB, prepareDocumentFile } from '@/components/features/admin/upload';
import {
  V10LacBanner,
  V10Footer,
  V10Steps,
  V10StepHead,
  vnDate,
  v10Btn,
  v10BtnPri,
  v10Card,
  v10Field,
  v10Input,
  v10Pill,
} from '@/components/shared/v10-landing';
import {
  publicBannerFees,
  publicCenterDetails,
  publicPhoneLink,
  splitPublicPhones,
} from '@/lib/public-center';
import {
  API_TO_DOC_SLOT,
  ADMISSION_DOC_SLOTS,
  DOC_SLOT_TO_API,
  addMonthsIso,
  ageAtOffsetDays,
  allowedExistingLicenses,
  apiStatusToVietnamese,
  appendUpgradeLicenseFields,
  campusById,
  defaultIntakeForSelection,
  detectQrFromDataUrl,
  digitsOnly,
  existingLicenseHint,
  formatFileSizeShort,
  formatVnDate,
  formatVnDateTime,
  getAdmissionFieldErrors,
  intakesForSelection,
  intakeStatus,
  isCourseCompatibleWithProgram,
  isLowResolutionPortrait,
  isPdfFileOrUrl,
  isUpgradeClass,
  mapApiCampuses,
  mapApiCoursesToIntakes,
  mapApiPrograms,
  parseCccdQrPayload,
  programById,
  programsForCampus,
  readImageAsDataUrl,
  readImageDimensions,
  readRecentSubmissionRef,
  saveRecentSubmissionRef,
  todayIsoDate,
  validateAdmissionApplication,
  visibleDocSlots,
  type AdmissionClass,
  type AdmissionFormInput,
  type AdmissionProgram,
  type CampusId,
  type DocSlot,
  type OnlineApplicationStatus,
  type RecentAdmissionRef,
} from './admissions-domain';

export type AdmissionsViewMode = 'apply' | 'lookup';

interface SelectedDocFile {
  file: File;
  previewUrl: string;
  isPdf: boolean;
  sizeLabel: string;
  lowResolution?: boolean;
}

const INITIAL_FORM: AdmissionFormInput = {
  campus: '',
  licenseClass: 'B',
  courseId: undefined,
  intakeCode: '',
  existingLicense: '',
  existingLicenseNo: '',
  existingLicenseDate: '',
  existingLicenseExpiryDate: '',
  existingLicenseIssuedPlace: '',
  safeDrivingYears: '',
  licenseRevoked: undefined,
  declaredSafeKm: '',
  fullName: '',
  birthDate: '',
  gender: 'Nam',
  cccd: '',
  cccdIssueDate: '',
  phone: '',
  email: '',
  healthCheckDate: '',
  address: '',
  referrer: '',
  note: '',
  committed: false,
};

const FEATURED_PRIORITY_ORDER = ['B', 'B.01', 'C1', 'D', 'C', 'A1', 'A'];

const feeText = (phi: number | null | undefined) =>
  phi ? `${phi.toLocaleString('vi-VN')}đ` : 'Liên hệ';

const PILL_TONE_BY_STATUS: Record<OnlineApplicationStatus, Parameters<typeof v10Pill>[0]> = {
  'Mới nộp': 'blue',
  'Đang xem xét': 'gray',
  'Cần bổ sung': 'warn',
  'Đã bổ sung': 'blue',
  'Đã duyệt': 'ok',
  'Đã tiếp nhận': 'ok',
  'Từ chối': 'bad',
};

function organizeProgramsForGrid(programs: readonly AdmissionProgram[]): {
  featured: AdmissionProgram[];
  extra: AdmissionProgram[];
} {
  if (programs.length <= 6) {
    return { featured: [...programs], extra: [] };
  }
  const nonPair = programs.filter((p) => !p.id.includes('-'));
  const sortedPrimary = [...nonPair].sort((a, b) => {
    const ia = FEATURED_PRIORITY_ORDER.indexOf(a.id.toUpperCase());
    const ib = FEATURED_PRIORITY_ORDER.indexOf(b.id.toUpperCase());
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.id.localeCompare(b.id);
  });
  const featured = sortedPrimary.slice(0, 6);
  const featuredIds = new Set(featured.map((f) => f.id.toUpperCase()));
  const extra = programs.filter((p) => !featuredIds.has(p.id.toUpperCase()));
  return { featured, extra };
}

const radioCard =
  'flex cursor-pointer items-start gap-2 rounded-[10px] border border-border bg-white p-2.5 text-[13px] text-foreground has-[:checked]:border-primary has-[:checked]:bg-primary-soft [&_input]:mt-[3px]';

function DocumentUploadSlot({
  slot,
  label,
  required,
  hint,
  localFile,
  error,
  serverPreviewUrl,
  serverFileName,
  alreadyOnServer,
  maxUploadMB,
  busy,
  onSelectFile,
  onClear,
  onPreview,
}: {
  slot: DocSlot;
  label: string;
  required: boolean;
  hint: string;
  localFile?: SelectedDocFile;
  error?: string;
  serverPreviewUrl?: string;
  serverFileName?: string;
  alreadyOnServer?: boolean;
  maxUploadMB: number;
  busy?: boolean;
  onSelectFile: (slot: DocSlot, file: File) => void;
  onClear: (slot: DocSlot) => void;
  onPreview: (title: string, url: string, isPdf: boolean) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const effectiveUrl = localFile?.previewUrl || serverPreviewUrl;
  const effectiveIsPdf = localFile
    ? localFile.isPdf
    : isPdfFileOrUrl(serverFileName || serverPreviewUrl);
  const effectiveName = localFile?.file.name || serverFileName || label;
  const ready = Boolean(localFile || alreadyOnServer);

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) onSelectFile(slot, file);
  };

  return (
    <div
      className={cn(
        'flex flex-col gap-2 rounded-[10px] border border-dashed border-primary/35 bg-background p-2.5',
        ready && 'border-solid border-success/30 bg-success-soft',
        dragging && 'border-solid border-primary bg-primary-soft',
      )}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={handleDrop}
    >
      <div className="text-[13px] font-semibold">
        {label}
        {required ? (
          <span className="text-destructive"> *</span>
        ) : (
          <span className="font-normal text-muted-foreground"> (nộp sau được)</span>
        )}
        {ready && (
          <span className="ml-1.5 align-middle text-[11px] font-semibold text-success">
            {localFile ? localFile.sizeLabel : 'Đã có'}
          </span>
        )}
      </div>

      <div className="grid h-[110px] place-items-center overflow-hidden rounded-lg bg-muted p-1 text-center text-xs text-muted-foreground">
        {effectiveUrl && !effectiveIsPdf ? (
          <img
            src={effectiveUrl}
            alt={`Xem trước ${label}`}
            className="h-full w-full object-cover"
          />
        ) : effectiveUrl && effectiveIsPdf ? (
          <span className="flex flex-col items-center gap-1">
            <FileText size={24} className="text-primary" />
            <span className="max-w-full truncate px-1 font-semibold text-foreground">
              {effectiveName}
            </span>
            <span className="text-[11px]">Tệp PDF đã đính kèm</span>
          </span>
        ) : alreadyOnServer ? (
          <span className="flex flex-col items-center gap-1">
            <CheckCircle2 size={22} className="text-success" />
            <span className="max-w-full truncate px-1 font-medium text-success">
              {serverFileName || 'Đã có tệp trong hồ sơ'}
            </span>
          </span>
        ) : (
          <span className="flex flex-col items-center gap-1 px-1">
            {slot === 'don' || slot === 'suckhoe' ? (
              <Upload size={22} />
            ) : (
              <Camera size={22} />
            )}
            <span>
              {alreadyOnServer ? 'Đã có ảnh – chụp lại nếu cần' : 'Chưa có ảnh'} · ≤{' '}
              {maxUploadMB} MB
            </span>
          </span>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf,.pdf"
        className="sr-only"
        aria-label={`Tải ảnh/tệp ${label}`}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onSelectFile(slot, file);
          e.target.value = '';
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture={slot === 'anh' ? 'user' : 'environment'}
        className="sr-only"
        aria-label={`Chụp trực tiếp ${label}`}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onSelectFile(slot, file);
          e.target.value = '';
        }}
      />

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          className={cn(v10Btn, 'flex flex-1 items-center justify-center gap-1.5 px-2 py-1.5 text-xs')}
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={13} />
          Tải ảnh/tệp
        </button>
        <button
          type="button"
          className={cn(v10Btn, 'flex flex-1 items-center justify-center gap-1.5 px-2 py-1.5 text-xs')}
          disabled={busy}
          onClick={() => cameraInputRef.current?.click()}
        >
          <Camera size={13} />
          Chụp trực tiếp
        </button>
        {effectiveUrl && (
          <button
            type="button"
            className={cn(v10Btn, 'px-2 py-1.5')}
            aria-label={`Xem ${label}`}
            title={effectiveIsPdf ? 'Mở tệp PDF' : 'Phóng to ảnh'}
            onClick={() => onPreview(label, effectiveUrl, effectiveIsPdf)}
          >
            {effectiveIsPdf ? <ExternalLink size={13} /> : <Eye size={13} />}
          </button>
        )}
        {localFile && (
          <button
            type="button"
            className={cn(v10Btn, 'px-2 py-1.5 text-destructive hover:border-destructive/30')}
            aria-label={`Xoá ${label}`}
            onClick={() => onClear(slot)}
          >
            <Trash2 size={13} />
          </button>
        )}
      </div>
      <p className="-mt-1 text-[11px] leading-snug text-muted-foreground">{hint}</p>
      {localFile?.lowResolution && (
        <p role="status" className="-mt-1 text-[11px] leading-snug text-warning">
          Ảnh nhỏ hơn 400 x 600, nên chọn ảnh rõ hơn
        </p>
      )}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

function FieldV10({
  label,
  required,
  hint,
  full,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  full?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={cn(v10Field, full && 'col-span-full')}>
      <span>
        {label}
        {required && <span className="text-destructive"> *</span>}
      </span>
      {children}
      {error && <span role="alert" className="text-xs text-destructive">{error}</span>}
      {hint && <span className="text-xs font-normal text-muted-foreground">{hint}</span>}
    </label>
  );
}

export default function AdmissionsPage({
  initialTab = 'apply',
}: {
  initialTab?: AdmissionsViewMode;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const errorBannerRef = useRef<HTMLDivElement>(null);
  const qrFileRef = useRef<HTMLInputElement>(null);

  const catalogQuery = usePublicAdmissionCatalog();
  const submitMutation = useSubmitOnlineAdmission();
  const supplementMutation = useSupplementOnlineAdmission();

  const catalog = catalogQuery.data?.data;
  const maxUploadMB = Math.min(catalog?.max_upload_mb ?? MAX_DOC_SIZE_MB, MAX_DOC_SIZE_MB);

  const campuses = useMemo(() => mapApiCampuses(catalog?.campuses), [catalog?.campuses]);
  // Danh sách dự phòng là dữ liệu mẫu, chỉ dùng cho giá trị mặc định của form.
  const listedCampuses = catalog?.campuses?.length ? campuses : [];
  const programs = useMemo(() => mapApiPrograms(catalog?.classes), [catalog?.classes]);
  const intakes = useMemo(
    () => mapApiCoursesToIntakes(catalog?.courses),
    [catalog?.courses],
  );

  const publicCenter = useMemo(
    () => publicCenterDetails(catalog?.center),
    [catalog?.center],
  );

  const centerInfo = useMemo(() => {
    const raw = (catalog?.center ?? {}) as Record<string, unknown>;
    const str = (key: string) =>
      publicCenter.configured && typeof raw[key] === 'string' ? String(raw[key]).trim() : '';
    return {
      parentOrg: publicCenter.parentOrg,
      centerName: publicCenter.name,
      slogan: publicCenter.slogan,
      admissionPhones: publicCenter.admissionPhones,
      note: str('admission_note') || str('note'),
    };
  }, [catalog?.center, publicCenter]);

  const activeTab: AdmissionsViewMode = useMemo(() => {
    const hash = location.hash.toLowerCase();
    if (hash === '#tracuu') return 'lookup';
    if (hash === '#dangky') return 'apply';
    if (location.pathname === appRoutes.admissionsLookup) return 'lookup';
    return initialTab;
  }, [initialTab, location.hash, location.pathname]);

  const [recentRef, setRecentRef] = useState<RecentAdmissionRef | null>(
    readRecentSubmissionRef,
  );

  // Apply form state
  const [form, setForm] = useState<AdmissionFormInput>(INITIAL_FORM);
  const [docFiles, setDocFiles] = useState<Partial<Record<DocSlot, SelectedDocFile>>>({});
  const [busySlot, setBusySlot] = useState<DocSlot | 'qr' | null>(null);
  const [qrRawInput, setQrRawInput] = useState('');
  const [qrNotice, setQrNotice] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [serverFieldErrors, setServerFieldErrors] = useState<Record<string, string>>({});
  const [submittedReceipt, setSubmittedReceipt] = useState<ApiPublicAdmissionReceipt | null>(
    null,
  );

  // Lookup & supplement state
  const [lookupCode, setLookupCode] = useState('');
  const [lookupLast4, setLookupLast4] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [foundLookup, setFoundLookup] = useState<ApiPublicAdmissionLookup | null>(null);
  const [supplementFiles, setSupplementFiles] = useState<
    Partial<Record<DocSlot, SelectedDocFile>>
  >({});
  const [supplementNote, setSupplementNote] = useState('');
  const [showOptionalSupplementBox, setShowOptionalSupplementBox] = useState(false);

  // Lightbox preview
  const [lightbox, setLightbox] = useState<{ title: string; url: string } | null>(null);

  // Revoke object URLs on unmount
  const docFilesRef = useRef(docFiles);
  docFilesRef.current = docFiles;
  const suppFilesRef = useRef(supplementFiles);
  suppFilesRef.current = supplementFiles;
  useEffect(() => {
    return () => {
      Object.values(docFilesRef.current).forEach((item) => {
        if (item?.previewUrl.startsWith('blob:')) URL.revokeObjectURL(item.previewUrl);
      });
      Object.values(suppFilesRef.current).forEach((item) => {
        if (item?.previewUrl.startsWith('blob:')) URL.revokeObjectURL(item.previewUrl);
      });
    };
  }, []);

  const campusPrograms = useMemo(
    () => programsForCampus(form.campus, programs, campuses),
    [form.campus, programs, campuses],
  );
  const { featured: featuredPrograms, extra: extraPrograms } = useMemo(
    () => organizeProgramsForGrid(campusPrograms),
    [campusPrograms],
  );

  // Ensure selected campus & class remain valid once dynamic catalog arrives
  useEffect(() => {
    if (!catalog) return;
    setForm((prev) => {
      const nextCampus = campuses.some((c) => c.id.toUpperCase() === prev.campus.toUpperCase())
        ? prev.campus
        : (campuses[0]?.id ?? '');
      const allowedAtCampus = programsForCampus(nextCampus, programs, campuses);
        const pool = allowedAtCampus;
      const nextClass = pool.some((p) => p.id.toUpperCase() === prev.licenseClass.toUpperCase())
        ? prev.licenseClass
        : (pool.find((p) => p.id === 'B')?.id ?? pool[0]?.id ?? '');
      const prog = programById(nextClass, pool);
      const opts = intakesForSelection(nextCampus, nextClass, todayIsoDate(), intakes, prog);
      const matchedOpt =
        opts.find((o) => o.isOpen && o.value === prev.intakeCode) ??
        opts.find((o) => o.isOpen && o.value !== '') ??
        opts[opts.length - 1];
      return {
        ...prev,
        campus: nextCampus,
        licenseClass: nextClass,
        intakeCode: matchedOpt?.value ?? '',
        courseId: matchedOpt?.courseId,
      };
    });
  }, [catalog, campuses, programs, intakes]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeTab, submittedReceipt]);

  const switchTab = (next: AdmissionsViewMode) => {
    setFormError(null);
    setServerFieldErrors({});
    setLookupError(null);
    navigate(next === 'lookup' ? appRoutes.admissionsLookup : appRoutes.admissions);
  };

  const today = todayIsoDate();
  const selectedProgram = useMemo(
    () => programById(form.licenseClass, programs),
    [form.licenseClass, programs],
  );
  const selectedExtraProgram = useMemo(
    () =>
      extraPrograms.find((p) => p.id.toUpperCase() === form.licenseClass.toUpperCase()) ?? null,
    [extraPrograms, form.licenseClass],
  );
  const intakeOptions = useMemo(
    () => intakesForSelection(form.campus, form.licenseClass, today, intakes, selectedProgram),
    [form.campus, form.licenseClass, today, intakes, selectedProgram],
  );
  const allowedGplx = useMemo(
    () => allowedExistingLicenses(form.licenseClass, selectedProgram),
    [form.licenseClass, selectedProgram],
  );
  const gplxHint = useMemo(
    () => existingLicenseHint(form.licenseClass, selectedProgram),
    [form.licenseClass, selectedProgram],
  );
  const upgradeSelected = isUpgradeClass(form.licenseClass, selectedProgram);
  const activeDocSlots = useMemo(() => visibleDocSlots(upgradeSelected), [upgradeSelected]);
  const showExistingLicenseDetails = upgradeSelected || form.existingLicense !== '';
  const safeKm = selectedProgram.safeKm;
  const showSafeKm = upgradeSelected && safeKm !== undefined && safeKm > 0;
  const displayedErrorFields = [
    'campus_code', 'training_class_code', 'course_id', 'intake_code', 'existing_license_class',
    'full_name', 'date_of_birth', 'gender', 'cccd_number', 'cccd_issued_at', 'phone', 'email',
    'health_check_date', 'address', 'referrer', 'applicant_note',
    ...activeDocSlots.map(({ docType }) => docType),
  ];
  if (showExistingLicenseDetails) {
    displayedErrorFields.push('existing_license_no', 'existing_license_issued_at', 'existing_license_expires_at');
  }
  if (upgradeSelected) {
    displayedErrorFields.push('existing_license_issued_place', 'safe_driving_years', 'license_revoked');
  }
  if (showSafeKm) displayedErrorFields.push('declared_safe_km');
  const otherFieldErrors = Object.entries(serverFieldErrors)
    .filter(([field]) => !displayedErrorFields.includes(field));

  const programFee = (p: AdmissionProgram) => p.tuitionFee ?? null;

  const bannerFees = useMemo(
    () =>
      publicCenter.configured ? publicBannerFees(featuredPrograms) : [],
    [featuredPrograms, publicCenter.configured],
  );

  const handleCampusOrClassChange = (nextCampus: CampusId, requestedClass: AdmissionClass) => {
    const allowedAtNextCampus = programsForCampus(nextCampus, programs, campuses);
    const pool = allowedAtNextCampus;
    const nextClass = pool.some((p) => p.id.toUpperCase() === requestedClass.toUpperCase())
      ? requestedClass
      : (pool.find((p) => p.id === 'B')?.id ?? pool[0]?.id ?? requestedClass);
    const nextProg = programById(nextClass, pool);
    const nextAllowed = allowedExistingLicenses(nextClass, nextProg);
    const nextExisting = nextAllowed.includes(form.existingLicense)
      ? form.existingLicense
      : (nextAllowed[0] ?? '');
    const nextOpts = intakesForSelection(nextCampus, nextClass, today, intakes, nextProg);
    const defCode = defaultIntakeForSelection(nextCampus, nextClass, today, intakes, nextProg);
    const defOpt = nextOpts.find((o) => o.value === defCode);
    setForm((prev) => ({
      ...prev,
      campus: nextCampus,
      licenseClass: nextClass,
      intakeCode: defCode,
      courseId: defOpt?.courseId,
      existingLicense: nextExisting,
    }));
    setFormError(null);
  };

  const applyParsedQr = (rawPayload: string, sourceLabel: string) => {
    const parsed = parseCccdQrPayload(rawPayload);
    if (!parsed) {
      setQrNotice({
        tone: 'warn',
        text: 'Không nhận diện được định dạng mã QR căn cước 12 số. Vui lòng chụp rõ góc mã QR hoặc nhập tay bên dưới.',
      });
      return false;
    }
    setForm((prev) => ({
      ...prev,
      fullName: parsed.fullName || prev.fullName,
      cccd: parsed.cccd,
      birthDate: parsed.birthDate || prev.birthDate,
      gender: parsed.gender,
      address: parsed.address || prev.address,
      cccdIssueDate: parsed.issueDate || prev.cccdIssueDate,
    }));
    setQrNotice({
      tone: 'ok',
      text: `Đã tự động điền thông tin từ ${sourceLabel}. Vui lòng kiểm tra ngày sinh, giới tính, ngày cấp và cập nhật nơi cư trú hiện tại nếu khác địa chỉ trên căn cước.`,
    });
    toast.success('Đã điền thông tin từ mã QR căn cước');
    return true;
  };

  const buildSelectedDocFile = async (file: File): Promise<SelectedDocFile | null> => {
    const maxBytes = maxUploadMB * 1024 * 1024;
    if (file.size > maxBytes) {
      toast.error(`Tệp "${file.name}" vượt quá giới hạn ${maxUploadMB} MB.`);
      return null;
    }
    const isPdf = isPdfFileOrUrl(file.name, file.type);
    const isImg = file.type.startsWith('image/');
    if (!isPdf && !isImg) {
      toast.error('Chỉ hỗ trợ tệp hình ảnh (JPG, PNG, WEBP) hoặc PDF.');
      return null;
    }
    // Ảnh được thu nhỏ trước khi gửi; PDF và tệp khác giữ nguyên.
    const prepared = await prepareDocumentFile(file);
    if (!prepared) {
      toast.error('Không đọc được tệp — vui lòng chọn lại.');
      return null;
    }
    if (prepared.size > maxBytes) {
      toast.error(`Tệp "${file.name}" vượt quá giới hạn ${maxUploadMB} MB sau khi nén.`);
      return null;
    }
    const previewUrl = URL.createObjectURL(prepared);
    return {
      file: prepared,
      previewUrl,
      isPdf,
      sizeLabel: formatFileSizeShort(prepared.size),
    };
  };

  const clearSlotFile = (slot: DocSlot, target: 'apply' | 'supplement') => {
    const setter = target === 'apply' ? setDocFiles : setSupplementFiles;
    setter((prev) => {
      const cur = prev[slot];
      if (cur?.previewUrl.startsWith('blob:')) URL.revokeObjectURL(cur.previewUrl);
      const next = { ...prev };
      delete next[slot];
      return next;
    });
  };

  const handleQrImagePick = async (file: File | undefined) => {
    if (!file) return;
    // Khoá nút ngay khi bắt đầu nén để không gửi hồ sơ lúc ảnh chưa sẵn sàng.
    setBusySlot('qr');
    setQrNotice(null);
    try {
      const wrapped = await buildSelectedDocFile(file);
      if (!wrapped) return;
      setDocFiles((prev) => {
        if (prev.cccdT?.previewUrl.startsWith('blob:'))
          URL.revokeObjectURL(prev.cccdT.previewUrl);
        return { ...prev, cccdT: wrapped };
      });
      if (!wrapped.isPdf) {
        const dataUrl = await readImageAsDataUrl(file);
        const rawQr = await detectQrFromDataUrl(dataUrl);
        if (rawQr) {
          setQrRawInput(rawQr);
          applyParsedQr(rawQr, 'ảnh chụp căn cước');
        } else {
          setQrNotice({
            tone: 'warn',
            text: 'Đã lưu ảnh vào mục Căn cước – mặt trước. Chưa đọc được mã QR căn cước hợp lệ. Hãy chụp rõ mã QR, tránh lóa, không che góc mã, hoặc dán chuỗi QR để điền thông tin.',
          });
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không xử lý được ảnh căn cước.');
    } finally {
      setBusySlot(null);
    }
  };

  const handlePickDocFile = async (
    slot: DocSlot,
    file: File,
    target: 'apply' | 'supplement' = 'apply',
  ) => {
    setBusySlot(slot);
    try {
      const wrapped = await buildSelectedDocFile(file);
      if (!wrapped) return;
      const setFiles = target === 'apply' ? setDocFiles : setSupplementFiles;
      setFiles((prev) => {
        const previousFile = prev[slot];
        if (previousFile?.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(previousFile.previewUrl);
        }
        return { ...prev, [slot]: wrapped };
      });
      if (slot === 'anh' && !wrapped.isPdf) {
        void readImageDimensions(file).then((dimensions) => {
          if (!dimensions || !isLowResolutionPortrait(dimensions.width, dimensions.height)) return;
          setFiles((prev) => prev.anh === wrapped
            ? { ...prev, anh: { ...wrapped, lowResolution: true } }
            : prev);
        });
      }
      if (target === 'apply' && slot === 'cccdT' && !wrapped.isPdf && !form.cccd.trim()) {
        const dataUrl = await readImageAsDataUrl(file);
        const rawQr = await detectQrFromDataUrl(dataUrl);
        if (rawQr) {
          setQrRawInput(rawQr);
          applyParsedQr(rawQr, 'ảnh căn cước mặt trước');
        } else {
          setQrNotice({ tone: 'warn', text: 'Đã lưu ảnh căn cước. Chưa đọc được QR hợp lệ; vui lòng chọn ảnh rõ mã QR hoặc nhập tay.' });
        }
      }
      setFormError(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể đọc tệp đã chọn.');
    } finally {
      setBusySlot(null);
    }
  };

  const handlePreviewFile = (title: string, url: string, isPdf: boolean) => {
    if (isPdf) {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    setLightbox({ title, url });
  };

  const executeLookup = async (codeRaw: string, last4Raw: string) => {
    const cleanCode = codeRaw.trim();
    const cleanLast4 = digitsOnly(last4Raw).slice(0, 4);
    if (!cleanCode || cleanLast4.length !== 4) {
      setLookupError('Vui lòng nhập mã hồ sơ (ví dụ: OL-0001) và đúng 4 số cuối căn cước.');
      return;
    }
    setLookupLoading(true);
    setLookupError(null);
    try {
      const res = await lookupOnlineAdmission(cleanCode, cleanLast4);
      setFoundLookup(res.data);
      setSupplementFiles({});
      setSupplementNote('');
      setShowOptionalSupplementBox(false);
    } catch (err) {
      setFoundLookup(null);
      setLookupError(getErrorMessage(err));
    } finally {
      setLookupLoading(false);
    }
  };

  const handleSubmitApplication = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    setServerFieldErrors({});
    if (listedCampuses.length === 0) {
      setFormError('Chưa tải được danh sách cơ sở ghi danh. Vui lòng tải lại trang rồi thử lại.');
      return;
    }
    if (form.intakeCode && !intakeOptions.some((opt) => opt.value === form.intakeCode && opt.isOpen)) {
      setFormError('Khoá đã chọn đã ngừng nhận hồ sơ. Vui lòng chọn khoá khác.');
      return;
    }
    const uploadedSet = new Set(
      (Object.keys(docFiles) as DocSlot[]).filter((key) => Boolean(docFiles[key])),
    );
    const validationMessage = validateAdmissionApplication(
      form,
      uploadedSet,
      [],
      new Date(),
      selectedProgram,
    );
    if (validationMessage) {
      setFormError(validationMessage);
      setTimeout(() => {
        errorBannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 40);
      return;
    }

    const fd = new FormData();
    fd.append('full_name', form.fullName.trim().replace(/\s+/g, ' '));
    fd.append('date_of_birth', form.birthDate);
    fd.append('gender', form.gender);
    fd.append('cccd_number', form.cccd.trim());
    if (form.cccdIssueDate) fd.append('cccd_issued_at', form.cccdIssueDate);
    fd.append('phone', digitsOnly(form.phone));
    if (form.email.trim()) fd.append('email', form.email.trim());
    fd.append('address', form.address.trim());
    if (form.healthCheckDate) fd.append('health_check_date', form.healthCheckDate);
    fd.append('campus_code', form.campus);
    fd.append('training_class_code', form.licenseClass);
    if (form.courseId) fd.append('course_id', form.courseId);
    if (form.intakeCode) fd.append('intake_code', form.intakeCode);
    if (form.existingLicense) fd.append('existing_license_class', form.existingLicense);
    if (form.existingLicenseNo?.trim()) {
      fd.append('existing_license_no', form.existingLicenseNo.trim());
    }
    if (form.existingLicenseDate) {
      fd.append('existing_license_issued_at', form.existingLicenseDate);
    }
    if (form.existingLicenseExpiryDate) {
      fd.append('existing_license_expires_at', form.existingLicenseExpiryDate);
    }
    appendUpgradeLicenseFields(fd, form, selectedProgram);
    if (form.declaredSafeKm && digitsOnly(form.declaredSafeKm)) {
      fd.append('declared_safe_km', digitsOnly(form.declaredSafeKm));
    }
    if (form.referrer.trim()) fd.append('referrer', form.referrer.trim());
    if (form.note.trim()) fd.append('applicant_note', form.note.trim());

    for (const [slot, item] of Object.entries(docFiles) as Array<
      [DocSlot, SelectedDocFile | undefined]
    >) {
      if (!item) continue;
      const apiField = DOC_SLOT_TO_API[slot] ?? slot;
      fd.append(apiField, item.file, item.file.name);
    }

    try {
      const res = await submitMutation.mutateAsync(fd);
      const receipt = res.data;
      const ref: RecentAdmissionRef = {
        code: receipt.code,
        cccdLast4: receipt.cccd_last4 || digitsOnly(form.cccd).slice(-4),
        fullName: receipt.full_name,
        programLabel: receipt.training_class_name || selectedProgram.label,
        submittedAt: receipt.created_at,
      };
      saveRecentSubmissionRef(ref);
      setRecentRef(ref);
      setFormError(null);
      setSubmittedReceipt(receipt);
      toast.success(`Đã gửi hồ sơ thành công · Mã ${receipt.code}`);
    } catch (err) {
      const fieldErrors = getAdmissionFieldErrors(err);
      setServerFieldErrors(fieldErrors);
      const message = Object.keys(fieldErrors).length ? null : getErrorMessage(err);
      setFormError(message);
      if (message) toast.error(message);
      setTimeout(() => {
        formElement.querySelector('[role="alert"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 40);
    }
  };

  const handleLookupSubmit = (event: FormEvent) => {
    event.preventDefault();
    void executeLookup(lookupCode, lookupLast4);
  };

  const handleSendSupplement = async (event: FormEvent, record: ApiPublicAdmissionLookup) => {
    event.preventDefault();
    const addedSlots = (Object.keys(supplementFiles) as DocSlot[]).filter((k) =>
      Boolean(supplementFiles[k]),
    );
    if (!addedSlots.length && !supplementNote.trim()) {
      toast.error('Vui lòng chụp/chọn ít nhất 1 tệp bổ sung hoặc nhập ghi chú gửi trung tâm.');
      return;
    }

    const last4 = digitsOnly(lookupLast4).slice(0, 4) || digitsOnly(record.masked_cccd).slice(-4);
    const fd = new FormData();
    fd.append('cccd_last4', last4);
    if (supplementNote.trim()) fd.append('applicant_note', supplementNote.trim());
    for (const slot of addedSlots) {
      const item = supplementFiles[slot];
      if (!item) continue;
      const apiField = DOC_SLOT_TO_API[slot] ?? slot;
      fd.append(apiField, item.file, item.file.name);
    }

    try {
      const res = await supplementMutation.mutateAsync({
        code: record.code,
        formData: fd,
      });
      setFoundLookup(res.data);
      setSupplementFiles({});
      setSupplementNote('');
      setShowOptionalSupplementBox(false);
      toast.success('Đã gửi bổ sung hồ sơ tới trung tâm');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const healthCheckExpiryWarning = useMemo(() => {
    if (!form.healthCheckDate) return null;
    const expiry = addMonthsIso(form.healthCheckDate, 12);
    if (!expiry) return null;
    if (expiry < today) {
      return `Giấy khám sức khoẻ khám ngày ${formatVnDate(form.healthCheckDate)} đã quá hạn 12 tháng (${formatVnDate(expiry)}). Bạn vẫn có thể nộp hồ sơ và khám bổ sung sau.`;
    }
    return null;
  }, [form.healthCheckDate, today]);

  const submitText = submitMutation.isPending ? 'Đang gửi hồ sơ...' : 'Gửi hồ sơ';

  return (
    <div className="min-h-screen bg-background font-sans text-[14px] leading-[1.45] text-foreground">
      <main>
        <V10LacBanner
          compact
          side="photos"
          bg={activeTab === 'lookup' ? 'daxe' : 'xe'}
          pos={activeTab === 'lookup' ? 'center 40%' : 'center 65%'}
          catalog={catalog}
          catalogError={catalogQuery.isError}
          fees={bannerFees}
        />
        {activeTab === 'apply' ? (
        submittedReceipt ? (
          /* ============ Màn xác nhận đã gửi ============ */
          <div className="mx-auto max-w-[640px] px-4 py-[18px] pb-[34px]">
            <div className={cn(v10Card, 'px-5 py-7 text-center')}>
              <div className="mx-auto mb-2.5 grid h-14 w-14 place-items-center rounded-full bg-success-soft text-success">
                <Check size={30} />
              </div>
              <h1 className="text-[22px] font-bold">Đã gửi hồ sơ</h1>
              <p className="text-muted-foreground">
                Trung tâm đã nhận hồ sơ của <b>{submittedReceipt.full_name}</b> –{' '}
                {submittedReceipt.training_class_name ||
                  programById(submittedReceipt.training_class_code, programs).label}
                {submittedReceipt.course_code || submittedReceipt.intake_code
                  ? `, khoá ${submittedReceipt.course_code || submittedReceipt.intake_code}`
                  : ''}
                .
              </p>
              <div className="mt-3.5 text-[13px] text-muted-foreground">Mã hồ sơ</div>
              <div className="flex items-center justify-center gap-3">
                <span className="text-[30px] font-bold tracking-[0.04em] text-primary-dark">
                  {submittedReceipt.code}
                </span>
                <button
                  type="button"
                  className={cn(v10Btn, 'inline-flex items-center gap-1 px-2 py-1 text-xs')}
                  onClick={async () => {
                    const ok = await copyTextToClipboard(submittedReceipt.code);
                    if (ok) toast.success(`Đã sao chép mã ${submittedReceipt.code}`);
                  }}
                >
                  <Copy size={12} />
                  Sao chép
                </button>
              </div>
              <p className="mx-auto my-3 max-w-[460px] text-[13px]">
                Ghi lại mã này kèm <b>4 số cuối căn cước</b> (
                {submittedReceipt.cccd_last4 || digitsOnly(form.cccd).slice(-4)}) để tra cứu.
                Văn phòng tuyển sinh sẽ gọi số{' '}
                <b>{maskStudentIdentity(submittedReceipt.phone || form.phone)}</b> để hẹn nộp bản giấy
                và đóng học phí.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  className={v10BtnPri}
                  onClick={() => {
                    const c4 = submittedReceipt.cccd_last4 || digitsOnly(form.cccd).slice(-4);
                    setLookupCode(submittedReceipt.code);
                    setLookupLast4(c4);
                    setSubmittedReceipt(null);
                    switchTab('lookup');
                    void executeLookup(submittedReceipt.code, c4);
                  }}
                >
                  Tra cứu hồ sơ
                </button>
                <button
                  type="button"
                  className={v10Btn}
                  onClick={() => {
                    setSubmittedReceipt(null);
                    setForm((prev) => ({
                      ...INITIAL_FORM,
                      campus: prev.campus,
                      licenseClass: prev.licenseClass,
                    }));
                    setDocFiles({});
                    setQrRawInput('');
                    setQrNotice(null);
                  }}
                >
                  Nộp hồ sơ khác
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* ============ Form nộp hồ sơ ============ */
          <div className="mx-auto max-w-[1100px] px-4 py-[18px] pb-[34px]">
            <div className="grid grid-cols-[minmax(0,1fr)_310px] items-start gap-4 max-[900px]:grid-cols-1">
              <div className={v10Card}>
                <h1 className="text-[22px] font-bold">Đăng ký học lái xe ô tô</h1>
                {centerInfo.slogan && (
                  <p className="-mx-0 -mt-1 mb-1.5 font-semibold italic text-primary-dark">
                    {centerInfo.slogan}
                  </p>
                )}
                <p className="mt-0 text-muted-foreground">
                  Điền thông tin và chụp ảnh giấy tờ bằng điện thoại. Mục có dấu{' '}
                  <span className="font-bold text-destructive">*</span> là bắt buộc. Hồ sơ gửi
                  đi được trung tâm kiểm tra, duyệt rồi chuyển vào phần mềm quản lý đào
                  tạo, bạn không phải khai lại.
                </p>

                <form onSubmit={(e) => void handleSubmitApplication(e)} noValidate>
                  {/* BƯỚC 1 */}
                  <div className="mt-1.5">
                    <V10StepHead n={1}>Nơi ghi danh và hạng xe</V10StepHead>
                    <div
                      className={cn(
                        'mt-2.5 grid gap-2.5',
                        campuses.length === 1 ? 'grid-cols-1' : 'grid-cols-2 max-[600px]:grid-cols-1',
                      )}
                      role="radiogroup"
                      aria-label="Chọn cơ sở ghi danh"
                    >
                      {listedCampuses.map((campus) => (
                        <label key={campus.id} className={radioCard}>
                          <input
                            type="radio"
                            name="campus"
                            value={campus.id}
                            checked={form.campus.toUpperCase() === campus.id.toUpperCase()}
                            onChange={() =>
                              handleCampusOrClassChange(campus.id, form.licenseClass)
                            }
                          />
                          <span>
                            <b>{campus.name}</b>
                            <br />
                            <span className="text-muted-foreground">
                              {campus.address}
                              <br />
                              ĐT: {campus.phone}
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>
                    {serverFieldErrors.campus_code && (
                      <p role="alert" className="mt-1 text-xs text-destructive">{serverFieldErrors.campus_code}</p>
                    )}

                    {campuses.length === 0 ? (
                      <p className="mt-2.5 rounded-[10px] border border-warning/30 bg-warning-soft p-3 text-xs text-warning">Trung tâm chưa mở điểm ghi danh.</p>
                    ) : campusPrograms.length === 0 ? (
                      <p className="mt-2.5 rounded-[10px] border border-warning/30 bg-warning-soft p-3 text-xs text-warning">
                        Nơi ghi danh này hiện chưa cấu hình hạng mở đăng ký trực tuyến. Vui
                        lòng chọn cơ sở ghi danh khác hoặc liên hệ trực tiếp số điện thoại
                        văn phòng.
                      </p>
                    ) : (
                      <div
                        className="mt-2.5 grid grid-cols-2 gap-2.5 max-[600px]:grid-cols-1"
                        role="radiogroup"
                        aria-label="Chọn hạng giấy phép lái xe"
                      >
                        {featuredPrograms.map((program) => (
                          <label key={program.id} className={radioCard}>
                            <input
                              type="radio"
                              name="licenseClass"
                              value={program.id}
                              checked={
                                form.licenseClass.toUpperCase() === program.id.toUpperCase()
                              }
                              onChange={() =>
                                handleCampusOrClassChange(form.campus, program.id)
                              }
                            />
                            <span>
                              <b>{program.label}</b>
                              <br />
                              {programFee(program) != null ? (
                                <>
                                  Học phí{' '}
                                  <span className="text-[15px] font-bold text-destructive">
                                    {feeText(programFee(program))}
                                  </span>
                                </>
                              ) : (
                                <span className="text-muted-foreground">
                                  {program.vehicle} · {program.duration}
                                </span>
                              )}
                            </span>
                          </label>
                        ))}
                      </div>
                    )}

                    {extraPrograms.length > 0 && (
                      <div className="mt-2.5 rounded-[10px] border border-border bg-background p-3">
                        <div className="grid items-center gap-2 sm:grid-cols-[1fr_auto]">
                          <div>
                            <span className="text-xs font-semibold">
                              Hạng đào tạo / nâng hạng chi tiết khác
                            </span>
                            <p className="m-0 text-[11.5px] text-muted-foreground">
                              Chọn nếu bạn đăng ký các cặp nâng hạng cụ thể (B-C1, B-BE,
                              B-D2, C1-D2...)
                            </p>
                          </div>
                          <select
                            className={cn(v10Input, 'sm:w-64')}
                            aria-label="Chọn hạng đào tạo hoặc nâng hạng khác"
                            value={selectedExtraProgram ? selectedExtraProgram.id : ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val) handleCampusOrClassChange(form.campus, val);
                              else if (featuredPrograms[0])
                                handleCampusOrClassChange(form.campus, featuredPrograms[0].id);
                            }}
                          >
                            <option value="">— Đang chọn trên thẻ chính —</option>
                            {extraPrograms.map((ep) => (
                              <option key={ep.id} value={ep.id}>
                                {ep.id} — {ep.label} (Đủ {ep.minAge ?? 18} tuổi)
                              </option>
                            ))}
                          </select>
                        </div>
                        {selectedExtraProgram && (
                          <p className="mb-0 mt-2 rounded-lg border border-success/30 bg-success-soft px-3 py-1.5 text-xs text-success">
                            Đang chọn: <strong>{selectedExtraProgram.label}</strong> ·{' '}
                            {selectedExtraProgram.curriculum || selectedExtraProgram.duration}
                          </p>
                        )}
                      </div>
                    )}

                    {serverFieldErrors.training_class_code && (
                      <p role="alert" className="mt-1 text-xs text-destructive">{serverFieldErrors.training_class_code}</p>
                    )}
                    <p className="mb-0 mt-2 text-xs text-muted-foreground">
                      Hạng D (và C, D1, D2) theo Luật Trật tự, an toàn giao thông đường bộ
                      2024 là hạng nâng hạng: cần có giấy phép lái xe hạng thấp hơn, đủ độ
                      tuổi (<b>{selectedProgram.minAge ?? 18} tuổi</b> đối với hạng đang
                      chọn) và đủ số năm lái xe an toàn.
                    </p>

                    <div className="mt-2.5 grid grid-cols-2 gap-2.5 max-[600px]:grid-cols-1">
                      <FieldV10
                        label="Khoá học"
                        required
                        error={[serverFieldErrors.course_id, serverFieldErrors.intake_code].filter(Boolean).join(' ')}
                      >
                        <select
                          aria-label="Khoá học"
                          className={v10Input}
                          value={form.intakeCode}
                          disabled={!catalog}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            const opt = intakeOptions.find((o) => o.value === nextVal && o.isOpen);
                            if (!opt) return;
                            setForm((prev) => ({
                              ...prev,
                              intakeCode: nextVal,
                              courseId: opt?.courseId,
                            }));
                          }}
                        >
                          {intakeOptions.map((opt) => (
                            <option key={opt.value || 'next'} value={opt.value} disabled={!opt.isOpen}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </FieldV10>
                      <FieldV10
                        label={upgradeSelected ? 'Hạng GPLX đã có' : 'Đã có giấy phép lái xe'}
                        required={upgradeSelected}
                        hint={gplxHint}
                        error={serverFieldErrors.existing_license_class}
                      >
                        <select
                          className={v10Input}
                          value={form.existingLicense}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, existingLicense: e.target.value }))
                          }
                        >
                          {allowedGplx.map((lic) => (
                            <option key={lic || 'none'} value={lic}>
                              {lic
                                ? lic.startsWith('Hạng')
                                  ? lic
                                  : `Hạng ${lic}`
                                : 'Chưa có'}
                            </option>
                          ))}
                        </select>
                      </FieldV10>

                      {showExistingLicenseDetails && (
                        <>
                          <FieldV10
                            label="Số GPLX đã có"
                            required={upgradeSelected}
                            error={serverFieldErrors.existing_license_no}
                            hint={
                              upgradeSelected
                                ? 'Bắt buộc nhập số trên thẻ GPLX hiện có khi đăng ký nâng hạng'
                                : 'Nhập số trên thẻ GPLX (nếu có)'
                            }
                          >
                            <input
                              className={v10Input}
                              placeholder="VD: 790201234567"
                              value={form.existingLicenseNo ?? ''}
                              onChange={(e) =>
                                setForm((prev) => ({
                                  ...prev,
                                  existingLicenseNo: e.target.value,
                                }))
                              }
                            />
                          </FieldV10>
                          <FieldV10
                            label="Ngày cấp giấy phép lái xe đang có"
                            required={upgradeSelected}
                            error={serverFieldErrors.existing_license_issued_at}
                            hint={
                              upgradeSelected
                                ? 'Kiểm tra đủ 02 hoặc 03 năm lái xe an toàn theo Thông tư 17/2026/TT-BXD'
                                : 'Nhập nếu có để đối chiếu hồ sơ'
                            }
                          >
                            <input
                              type="date"
                              className={v10Input}
                              value={form.existingLicenseDate}
                              max={today}
                              onChange={(e) =>
                                setForm((prev) => ({
                                  ...prev,
                                  existingLicenseDate: e.target.value,
                                }))
                              }
                            />
                          </FieldV10>
                          <FieldV10
                            label="Ngày hết hạn GPLX đã có"
                            required={upgradeSelected}
                            error={serverFieldErrors.existing_license_expires_at}
                            hint={
                              upgradeSelected
                                ? 'Bắt buộc nhập ngày hết hạn ghi trên thẻ GPLX hiện có'
                                : 'Để trống nếu GPLX không thời hạn'
                            }
                          >
                            <input
                              type="date"
                              className={v10Input}
                              value={form.existingLicenseExpiryDate ?? ''}
                              min={form.existingLicenseDate || undefined}
                              onChange={(e) =>
                                setForm((prev) => ({
                                  ...prev,
                                  existingLicenseExpiryDate: e.target.value,
                                }))
                              }
                            />
                          </FieldV10>
                        </>
                      )}

                      {upgradeSelected && (
                        <>
                          <FieldV10 label="Nơi cấp GPLX đã có" error={serverFieldErrors.existing_license_issued_place}>
                            <input
                              className={v10Input}
                              maxLength={150}
                              value={form.existingLicenseIssuedPlace ?? ''}
                              onChange={(e) =>
                                setForm((prev) => ({ ...prev, existingLicenseIssuedPlace: e.target.value }))
                              }
                            />
                          </FieldV10>
                          <FieldV10 label="Số năm lái xe an toàn" error={serverFieldErrors.safe_driving_years}>
                            <input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              max={60}
                              step={1}
                              className={v10Input}
                              value={form.safeDrivingYears ?? ''}
                              onChange={(e) =>
                                setForm((prev) => ({ ...prev, safeDrivingYears: e.target.value }))
                              }
                            />
                          </FieldV10>
                          <FieldV10 label="Đã từng bị tước giấy phép" error={serverFieldErrors.license_revoked}>
                            <select
                              className={v10Input}
                              value={form.licenseRevoked === undefined ? '' : String(form.licenseRevoked)}
                              onChange={(e) =>
                                setForm((prev) => ({
                                  ...prev,
                                  licenseRevoked: e.target.value === '' ? undefined : e.target.value === 'true',
                                }))
                              }
                            >
                              <option value="">Chưa khai</option>
                              <option value="false">Không</option>
                              <option value="true">Có</option>
                            </select>
                          </FieldV10>
                        </>
                      )}

                      {showSafeKm && (
                        <FieldV10
                          label="Số km lái xe an toàn đã tích luỹ"
                          required
                          hint={`Tối thiểu ${safeKm.toLocaleString('vi-VN')} km đối với hạng ${selectedProgram.id}`}
                          error={serverFieldErrors.declared_safe_km}
                        >
                          <input
                            inputMode="numeric"
                            className={v10Input}
                            placeholder={String(safeKm)}
                            value={form.declaredSafeKm ?? ''}
                            onChange={(e) =>
                              setForm((prev) => ({
                                ...prev,
                                declaredSafeKm: digitsOnly(e.target.value),
                              }))
                            }
                          />
                        </FieldV10>
                      )}
                    </div>
                  </div>

                  {/* BƯỚC 2 */}
                  <div className="mt-[18px] border-t border-border pt-3.5">
                    <V10StepHead n={2}>Thông tin cá nhân</V10StepHead>

                    <div className="mb-3.5 mt-2.5 space-y-2.5 rounded-[10px] border border-border bg-background p-3">
                      <div className="flex items-center gap-2 text-[13px] font-semibold">
                        <QrCode size={18} aria-hidden="true" />
                        Điền nhanh từ mã QR căn cước
                      </div>
                      <p className="m-0 text-xs text-muted-foreground">
                        Chọn ảnh có mã QR rõ nét hoặc dán dữ liệu từ máy quét. Mã QR được
                        đọc trên thiết bị này, không phải xác thực danh tính. Hãy dùng ảnh đầy đủ mặt trước căn cước, rõ mã QR, để ảnh hồ sơ cũng hợp lệ.
                      </p>
                      <input
                        ref={qrFileRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(event) => {
                          const file = event.currentTarget.files?.[0];
                          event.currentTarget.value = '';
                          void handleQrImagePick(file);
                        }}
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          className={cn(v10Btn, 'inline-flex items-center gap-1.5')}
                          disabled={busySlot !== null}
                          onClick={() => qrFileRef.current?.click()}
                        >
                          <Camera size={15} />
                          {busySlot === 'qr' ? 'Đang đọc ảnh…' : 'Chọn ảnh mã QR căn cước'}
                        </button>
                        <input
                          className={cn(v10Input, 'min-w-0 flex-1')}
                          value={qrRawInput}
                          autoComplete="off"
                          placeholder="Dán chuỗi dữ liệu QR (nếu có)"
                          onChange={(event) => {
                            setQrRawInput(event.target.value);
                            setQrNotice(null);
                          }}
                        />
                        <button
                          type="button"
                          className={v10Btn}
                          disabled={!qrRawInput.trim() || busySlot !== null}
                          onClick={() => applyParsedQr(qrRawInput.trim(), 'chuỗi mã QR')}
                        >
                          Điền thông tin
                        </button>
                      </div>
                      {qrNotice && (
                        <p
                          role="status"
                          className={cn(
                            'm-0 rounded-md p-2 text-xs',
                            qrNotice.tone === 'ok'
                              ? 'bg-success-soft text-success'
                              : 'bg-warning-soft text-warning',
                          )}
                        >
                          {qrNotice.text}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 max-[600px]:grid-cols-1">
                      <FieldV10 label="Họ và tên (như trên căn cước)" required error={serverFieldErrors.full_name}>
                        <input
                          autoComplete="name"
                          className={v10Input}
                          value={form.fullName}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, fullName: e.target.value }))
                          }
                        />
                      </FieldV10>
                      <FieldV10
                        label="Ngày sinh"
                        required
                        error={serverFieldErrors.date_of_birth}
                        hint={
                          form.birthDate
                            ? (() => {
                                const age = ageAtOffsetDays(form.birthDate, 0);
                                return age !== null
                                  ? `Hiện tại: ${age} tuổi (yêu cầu đủ ${selectedProgram.minAge ?? 18} tuổi)`
                                  : undefined;
                              })()
                            : `Đủ ${selectedProgram.minAge ?? 18} tuổi tính đến ngày sát hạch`
                        }
                      >
                        <input
                          type="date"
                          className={v10Input}
                          value={form.birthDate}
                          max={today}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, birthDate: e.target.value }))
                          }
                        />
                      </FieldV10>
                      <FieldV10 label="Giới tính" error={serverFieldErrors.gender}>
                        <select
                          className={v10Input}
                          value={form.gender}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              gender: e.target.value === 'Nữ' ? 'Nữ' : 'Nam',
                            }))
                          }
                        >
                          <option value="Nam">Nam</option>
                          <option value="Nữ">Nữ</option>
                        </select>
                      </FieldV10>
                      <FieldV10 label="Số căn cước (12 số)" required error={serverFieldErrors.cccd_number}>
                        <input
                          type="password"
                          autoComplete="off"
                          inputMode="numeric"
                          maxLength={15}
                          className={v10Input}
                          placeholder="079200001234"
                          value={form.cccd}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, cccd: e.target.value }))
                          }
                        />
                      </FieldV10>
                      <FieldV10 label="Ngày cấp căn cước" error={serverFieldErrors.cccd_issued_at}>
                        <input
                          type="date"
                          className={v10Input}
                          value={form.cccdIssueDate}
                          max={today}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, cccdIssueDate: e.target.value }))
                          }
                        />
                      </FieldV10>
                      <FieldV10 label="Số điện thoại" required error={serverFieldErrors.phone}>
                        <input
                          type="password"
                          inputMode="tel"
                          autoComplete="off"
                          className={v10Input}
                          placeholder="0900 000 000"
                          value={form.phone}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, phone: e.target.value }))
                          }
                        />
                      </FieldV10>
                      <FieldV10 label="Email" error={serverFieldErrors.email}>
                        <input
                          type="email"
                          autoComplete="email"
                          className={v10Input}
                          value={form.email}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, email: e.target.value }))
                          }
                        />
                      </FieldV10>
                      <FieldV10 label="Ngày khám sức khoẻ (nếu đã khám)" error={serverFieldErrors.health_check_date}>
                        <input
                          type="date"
                          className={v10Input}
                          value={form.healthCheckDate}
                          max={today}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, healthCheckDate: e.target.value }))
                          }
                        />
                      </FieldV10>

                      {healthCheckExpiryWarning && (
                        <p className="col-span-full m-0 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-xs text-warning">
                          {healthCheckExpiryWarning}
                        </p>
                      )}

                      <FieldV10 label="Nơi cư trú hiện tại" required full error={serverFieldErrors.address}>
                        <input
                          autoComplete="street-address"
                          className={v10Input}
                          placeholder="Số nhà, đường, ấp/khu phố, xã/phường, tỉnh/thành phố"
                          value={form.address}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, address: e.target.value }))
                          }
                        />
                      </FieldV10>
                      <FieldV10 label="Người giới thiệu / thầy hướng dẫn" error={serverFieldErrors.referrer}>
                        <input
                          className={v10Input}
                          placeholder="Tên giáo viên hoặc người giới thiệu (nếu có)"
                          value={form.referrer}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, referrer: e.target.value }))
                          }
                        />
                      </FieldV10>
                      <FieldV10 label="Ghi chú cho trung tâm" error={serverFieldErrors.applicant_note}>
                        <input
                          className={v10Input}
                          placeholder="Giờ có thể nghe máy, muốn học ca nào…"
                          value={form.note}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, note: e.target.value }))
                          }
                        />
                      </FieldV10>
                    </div>
                  </div>

                  {/* BƯỚC 3 */}
                  <div className="mt-[18px] border-t border-border pt-3.5">
                    <V10StepHead n={3}>Ảnh giấy tờ</V10StepHead>
                    <p className="-mt-1 text-[13px] text-muted-foreground">
                      Chụp rõ, đủ 4 góc, không loá. Hỗ trợ ảnh (JPG, PNG, WEBP) hoặc PDF tối
                      đa <b>{maxUploadMB} MB</b>/tệp — kéo thả hoặc bấm chọn.
                    </p>
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-2.5">
                      {activeDocSlots.map((doc) => (
                        <DocumentUploadSlot
                          key={doc.slot}
                          slot={doc.slot}
                          label={doc.label}
                          required={doc.required}
                          hint={doc.hint}
                          localFile={docFiles[doc.slot]}
                          error={serverFieldErrors[doc.docType]}
                          maxUploadMB={maxUploadMB}
                          busy={busySlot !== null || submitMutation.isPending}
                          onSelectFile={(slot, file) => void handlePickDocFile(slot, file)}
                          onClear={(slot) => clearSlotFile(slot, 'apply')}
                          onPreview={handlePreviewFile}
                        />
                      ))}
                    </div>
                  </div>

                  {/* BƯỚC 4 */}
                  <div className="mt-[18px] border-t border-border pt-3.5">
                    <V10StepHead n={4}>Cam kết</V10StepHead>
                    <label className="mt-2 flex items-start gap-1.5 text-[13px] text-foreground">
                      <input
                        type="checkbox"
                        className="mt-[3px] w-auto"
                        checked={form.committed}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, committed: e.target.checked }))
                        }
                      />
                      <span>
                        Tôi cam đoan thông tin trên là đúng sự thật, không đang trong thời
                        gian bị tước quyền sử dụng giấy phép lái xe và đồng ý cho trung tâm
                        sử dụng dữ liệu cá nhân này để làm hồ sơ học, sát hạch cấp giấy phép
                        lái xe.
                      </span>
                    </label>

                    {formError && (
                      <div
                        ref={errorBannerRef}
                        role="alert"
                        className="mt-3 flex items-start gap-2.5 rounded-[10px] border border-destructive/30 bg-destructive-soft p-3 text-[13px] font-medium text-destructive"
                      >
                        <AlertTriangle size={17} className="mt-0.5 shrink-0" />
                        <span>{formError}</span>
                      </div>
                    )}
                    {otherFieldErrors.map(([field, message]) => (
                      <p key={field} role="alert" className="mt-2 text-xs text-destructive">{message}</p>
                    ))}

                    <button
                      type="submit"
                      className={cn(v10BtnPri, 'mt-3.5 w-full p-3 text-[15px] font-bold')}
                      disabled={busySlot !== null || submitMutation.isPending}
                    >
                      {submitText}
                    </button>
                  </div>
                </form>
              </div>

              {/* Cột phải */}
              <div>
                <div className={v10Card}>
                  <h2 id="thong-bao-tuyen-sinh" className="text-base font-semibold">Thông báo tuyển sinh</h2>
                  {listedCampuses.length === 0 && (
                    <p className="text-[13px] text-muted-foreground">
                      {catalogQuery.isPending
                        ? 'Đang tải thông tin tuyển sinh…'
                        : 'Chưa có thông tin cơ sở tuyển sinh.'}
                    </p>
                  )}
                  {listedCampuses.map((campus) => {
                    const campusProgramsForCard = programsForCampus(
                      campus.id,
                      programs,
                      campuses,
                    );
                    const courses = intakes
                      .filter(
                        (x) =>
                          !x.campus ||
                          x.campus.toUpperCase() === campus.id.toUpperCase(),
                      )
                      .filter((x) =>
                        campusProgramsForCard.length === 0
                          ? true
                          : campusProgramsForCard.some((p) =>
                              isCourseCompatibleWithProgram(x.licenseClass, p),
                            ),
                      )
                      .slice(0, 4);
                    return (
                      <div
                        key={campus.id}
                        className="mb-2.5 rounded-xl border border-border bg-white p-3"
                      >
                        <b className="text-primary-dark">{campus.name}</b>
                        <div className="text-[12.5px] text-muted-foreground">{campus.address}</div>
                        <div className="mb-1 text-[12.5px]">
                          ĐT:{' '}
                          <a
                            href={`tel:${publicPhoneLink(splitPublicPhones(campus.phone)[0] ?? '')}`}
                            className="text-primary"
                          >
                            {campus.phone}
                          </a>
                        </div>
                        {courses.map((course) => {
                          const matchedProg =
                            programs.find((p) =>
                              isCourseCompatibleWithProgram(course.licenseClass, p),
                            ) ?? programById(course.licenseClass, programs);
                          return (
                            <div
                              key={`${campus.id}-${course.code}`}
                              className="flex items-center justify-between gap-2 border-t border-dashed border-border py-1.5 text-[13px]"
                            >
                              <span>
                                {matchedProg.shortLabel} · <b>{course.code}</b>
                              </span>
                              <span>
                                {intakeStatus(course) ||
                                  (course.openingDate ? vnDate(course.openingDate) : 'Đang nhận hồ sơ')}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                  <div className="flex flex-wrap gap-2.5">
                    {programs
                      .filter((p) => !p.id.includes('-') && programFee(p) != null)
                      .slice(0, 4)
                      .map((p) => (
                        <div key={p.id}>
                          <div className="text-[12.5px] text-muted-foreground">
                            Học phí {p.shortLabel.replace(/^Hạng /, 'hạng ')}
                          </div>
                          <div className="text-[20px] font-bold text-destructive">
                            {feeText(programFee(p))}
                          </div>
                        </div>
                      ))}
                  </div>
                  {centerInfo.note && (
                    <p className="mb-0 mt-2 text-[12.5px] text-muted-foreground">
                      {centerInfo.note}
                    </p>
                  )}
                </div>

                {/* <div className={cn(v10Card, 'mt-3 p-2.5')}>
                  <div className="grid grid-cols-2 gap-2">
                    {(['tuyensinh', 'san', 'xe', 'daxe'] as const).map((k) => landingImg(k) && (
                      <img
                        key={k}
                        src={landingImg(k)}
                        alt={k}
                        loading="lazy"
                        className="h-[110px] w-full rounded-lg object-cover"
                      />
                    ))}
                  </div>
                  <div className="mt-1.5 text-xs text-muted-foreground">
                    Phòng tuyển sinh, sân tập sa hình và xe tập lái của trung tâm
                  </div>
                </div> */}

                <div className={cn(v10Card, 'mt-3')}>
                  <h2 className="text-base font-semibold">Chuẩn bị trước</h2>
                  <ul className="m-0 list-disc pl-[18px] text-[13px] leading-[1.7]">
                    <li>Căn cước gắn chip còn hạn</li>
                    <li>Ảnh chân dung nền trắng, nhìn thẳng</li>
                    <li>Giấy khám sức khoẻ người lái xe (còn hạn 12 tháng)</li>
                    <li>Đủ 18 tuổi tính đến ngày sát hạch</li>
                  </ul>
                </div>

                <div className={cn(v10Card, 'mt-3')}>
                  <h2 className="mb-2 flex items-center gap-2 text-base font-semibold">
                    <ClipboardCheck size={17} className="text-primary" />
                    Sau khi gửi
                  </h2>
                  <V10Steps
                    steps={
                      [
                        ['Trung tâm kiểm tra hồ sơ', false],
                        ['Gọi điện hẹn nộp bản giấy, đóng học phí', false],
                        ['Duyệt hồ sơ, chuyển vào phần mềm quản lý đào tạo', false],
                        ['Xếp khoá, nhập hồ sơ lên hệ thống của Cục', false],
                        ['Thông báo lịch khai giảng', false],
                      ] as const
                    }
                  />
                </div>
              </div>
            </div>
          </div>
        )
      ) : (
        /* ============ Tra cứu hồ sơ ============ */
        <div className="mx-auto max-w-[820px] px-4 py-[18px] pb-[34px]">
          <div className={v10Card}>
            <h1 className="text-[22px] font-bold">Tra cứu hồ sơ</h1>
            <p className="mt-0 text-muted-foreground">
              Nhập mã hồ sơ nhận được khi gửi và 4 số cuối căn cước.
            </p>
            <form
              onSubmit={handleLookupSubmit}
              className="mt-3 flex flex-wrap items-end gap-2"
            >
              <FieldV10 label="Mã hồ sơ" required>
                <input
                  className={v10Input}
                  placeholder="OL-0001"
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value)}
                />
              </FieldV10>
              <FieldV10 label="4 số cuối căn cước" required>
                <input
                  inputMode="numeric"
                  maxLength={4}
                  className={v10Input}
                  placeholder="9876"
                  value={lookupLast4}
                  onChange={(e) => setLookupLast4(digitsOnly(e.target.value).slice(0, 4))}
                />
              </FieldV10>
              <button type="submit" className={v10BtnPri} disabled={lookupLoading}>
                {lookupLoading ? (
                  <Loader2 size={15} className="inline animate-spin" />
                ) : (
                  'Tra cứu'
                )}
              </button>
            </form>

            {recentRef && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-primary/25 bg-primary-soft px-3 py-2 text-xs text-foreground">
                <span>
                  Hồ sơ bạn vừa nộp: mã <b>{recentRef.code}</b> ({recentRef.fullName}), 4 số
                  cuối <b>{recentRef.cccdLast4}</b>
                </span>
                <button
                  type="button"
                  className="text-xs font-bold text-primary"
                  onClick={() => {
                    setLookupCode(recentRef.code);
                    setLookupLast4(recentRef.cccdLast4);
                    void executeLookup(recentRef.code, recentRef.cccdLast4);
                  }}
                >
                  Điền &amp; tra cứu ngay
                </button>
              </div>
            )}

            {lookupError && (
              <p
                role="alert"
                className="mt-3 rounded-[10px] border border-destructive/30 bg-destructive-soft px-3 py-2.5 text-[13px] font-medium text-destructive"
              >
                {lookupError}
              </p>
            )}
          </div>

          {foundLookup &&
            (() => {
              const vnStatus = apiStatusToVietnamese(
                foundLookup.status,
                foundLookup.status_label,
              );
              const lookupCampus = foundLookup.campus
                ? {
                    id: foundLookup.campus.code,
                    shortName: foundLookup.campus.short_name,
                    name: foundLookup.campus.name,
                    address: foundLookup.campus.address,
                    phone: foundLookup.campus.phone,
                  }
                : campusById(foundLookup.campus_code || '', campuses);
              const courseLabel =
                foundLookup.course_code || foundLookup.intake_code
                  ? ` · khoá ${foundLookup.course_code || foundLookup.intake_code}`
                  : ' · khoá kế tiếp';
              const lookupDocSlots = (
                foundLookup.documents
                  .map((d) => {
                    const slot =
                      (d.ui_slot ? API_TO_DOC_SLOT[d.ui_slot] : undefined) ??
                      API_TO_DOC_SLOT[d.doc_type];
                    return slot ? { slot, serverDoc: d } : null;
                  })
                  .filter(Boolean) as Array<{
                  slot: DocSlot;
                  serverDoc: ApiPublicAdmissionLookup['documents'][number];
                }>
              ).length
                ? (foundLookup.documents
                    .map((d) => {
                      const slot =
                        (d.ui_slot ? API_TO_DOC_SLOT[d.ui_slot] : undefined) ??
                        API_TO_DOC_SLOT[d.doc_type];
                      return slot ? { slot, serverDoc: d } : null;
                    })
                    .filter(Boolean) as Array<{
                    slot: DocSlot;
                    serverDoc: ApiPublicAdmissionLookup['documents'][number];
                  }>)
                : ADMISSION_DOC_SLOTS.map((d) => ({
                    slot: d.slot,
                    serverDoc: {
                      doc_type: d.docType,
                      label: d.label,
                      hint: d.hint,
                      uploaded: false,
                    } as ApiPublicAdmissionLookup['documents'][number],
                  }));

              const showSupplementForm =
                foundLookup.can_supplement &&
                (foundLookup.status === 'NEED_SUPPLEMENT' || showOptionalSupplementBox);

              const steps: Array<readonly [string, boolean]> = [
                ['Đã gửi hồ sơ online', true],
                ['Trung tâm kiểm tra hồ sơ', foundLookup.status !== 'PENDING'],
                [
                  'Tiếp nhận, xếp khoá',
                  foundLookup.status === 'ENROLLED' || foundLookup.status === 'APPROVED',
                ],
                ['Khai giảng', Boolean(foundLookup.student_code)],
              ];

              return (
                <div className={cn(v10Card, 'mt-3.5')}>
                  <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <div>
                      <div className="text-[12.5px] text-muted-foreground">
                        Hồ sơ {foundLookup.code} · gửi{' '}
                        {formatVnDateTime(foundLookup.created_at)}
                      </div>
                      <h2 className="my-0.5 text-xl font-bold">{foundLookup.full_name}</h2>
                      <div className="text-[13px] text-muted-foreground">
                        {foundLookup.training_class_name ||
                          programById(foundLookup.training_class_code, programs).label}
                        {courseLabel} · {lookupCampus.name}
                      </div>
                      {(foundLookup.existing_license_class ||
                        foundLookup.existing_license_no) && (
                        <p className="mb-0 mt-1 text-xs font-medium text-foreground">
                          GPLX đã có:{' '}
                          {foundLookup.existing_license_class
                            ? `Hạng ${foundLookup.existing_license_class}`
                            : ''}
                          {foundLookup.existing_license_no
                            ? ` · Số ${foundLookup.existing_license_no}`
                            : ''}
                          {foundLookup.existing_license_issued_at
                            ? ` · Cấp ${formatVnDate(foundLookup.existing_license_issued_at)}`
                            : ''}
                        </p>
                      )}
                    </div>
                    <span className={v10Pill(PILL_TONE_BY_STATUS[vnStatus] ?? 'gray')}>
                      {vnStatus === 'Đã bổ sung' ? 'Đã bổ sung – chờ kiểm tra' : vnStatus}
                    </span>
                  </div>

                  {foundLookup.status !== 'REJECTED' && (
                    <div className="mt-3">
                      <V10Steps steps={steps} />
                    </div>
                  )}

                  {foundLookup.status === 'NEED_SUPPLEMENT' && (
                    <div className="mt-2.5 rounded-[10px] border border-warning/30 bg-warning-soft p-2.5 text-[13px] text-warning">
                      <b>Trung tâm đề nghị bổ sung:</b>{' '}
                      {foundLookup.supplement_request ||
                        foundLookup.review_note ||
                        'Vui lòng kiểm tra và cập nhật lại tệp giấy tờ còn thiếu.'}
                    </div>
                  )}

                  {foundLookup.status === 'SUPPLEMENTED' && (
                    <div className="mt-2.5 rounded-[10px] border border-primary/25 bg-primary-soft p-2.5 text-[13px]">
                      Trung tâm đã nhận được thông tin bổ sung của bạn và đang kiểm tra lại.
                    </div>
                  )}

                  {foundLookup.status === 'REVIEWING' && (
                    <div className="mt-2.5 rounded-[10px] border border-primary/25 bg-primary-soft p-2.5 text-[13px]">
                      Bộ phận tuyển sinh đang kiểm tra thông tin và tệp giấy tờ hồ sơ của
                      bạn.
                    </div>
                  )}

                  {foundLookup.status === 'APPROVED' && (
                    <div className="mt-2.5 rounded-[10px] border border-primary/25 bg-primary-soft p-2.5 text-[13px]">
                      Hồ sơ đã được duyệt. Văn phòng tuyển sinh sẽ gọi hẹn nộp bản giấy,
                      đóng học phí và báo lịch khai giảng.
                    </div>
                  )}

                  {foundLookup.status === 'ENROLLED' && (
                    <div className="mt-2.5 rounded-[10px] border border-primary/25 bg-primary-soft p-2.5 text-[13px]">
                      Đã tiếp nhận vào{' '}
                      <b>
                        {foundLookup.course_name ||
                          foundLookup.course_code ||
                          foundLookup.intake_code}
                      </b>
                      . Mã học viên: <b>{foundLookup.student_code}</b>.
                      {foundLookup.course_start_date && (
                        <> Khai giảng ngày <b>{formatVnDate(foundLookup.course_start_date)}</b>.</>
                      )}
                    </div>
                  )}

                  {foundLookup.status === 'REJECTED' && (
                    <div className="mt-2.5 rounded-[10px] border border-warning/30 bg-warning-soft p-2.5 text-[13px] text-warning">
                      Hồ sơ chưa được tiếp nhận:{' '}
                      {foundLookup.rejection_reason || foundLookup.review_note}. Liên hệ{' '}
                      <a
                        href={`tel:${publicPhoneLink(splitPublicPhones(lookupCampus.phone)[0] ?? '')}`}
                        className="font-bold underline"
                      >
                        {lookupCampus.phone}
                      </a>{' '}
                      để được hướng dẫn.
                    </div>
                  )}

                  {foundLookup.can_supplement &&
                    foundLookup.status !== 'NEED_SUPPLEMENT' &&
                    !showOptionalSupplementBox && (
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border bg-background px-3 py-2.5 text-xs text-muted-foreground">
                        <span>
                          Bạn muốn gửi thêm Giấy khám sức khoẻ, Đơn đề nghị hoặc cập nhật
                          lại ảnh giấy tờ?
                        </span>
                        <button
                          type="button"
                          className={cn(v10Btn, 'inline-flex items-center gap-1 px-2 py-1 text-xs')}
                          onClick={() => setShowOptionalSupplementBox(true)}
                        >
                          <Upload size={12} />
                          Xem &amp; bổ sung giấy tờ
                        </button>
                      </div>
                    )}

                  {showSupplementForm && (
                    <form
                      onSubmit={(e) => void handleSendSupplement(e, foundLookup)}
                      className={cn(
                        'mt-2.5 space-y-3 rounded-[10px] border p-3',
                        foundLookup.status === 'NEED_SUPPLEMENT'
                          ? 'border-warning/30 bg-warning-soft/40'
                          : 'border-border bg-background',
                      )}
                    >
                      <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-2.5">
                        {lookupDocSlots.map(({ slot, serverDoc }) => (
                          <DocumentUploadSlot
                            key={slot}
                            slot={slot}
                            label={serverDoc.label}
                            required={false}
                            hint={serverDoc.hint || 'Chọn ảnh hoặc PDF mới để cập nhật'}
                            localFile={supplementFiles[slot]}
                            serverPreviewUrl={serverDoc.preview_url}
                            serverFileName={serverDoc.file_name}
                            alreadyOnServer={serverDoc.uploaded}
                            maxUploadMB={maxUploadMB}
                            busy={busySlot !== null || supplementMutation.isPending}
                            onSelectFile={(s, file) =>
                              void handlePickDocFile(s, file, 'supplement')
                            }
                            onClear={(s) => clearSlotFile(s, 'supplement')}
                            onPreview={handlePreviewFile}
                          />
                        ))}
                      </div>
                      <label className={v10Field}>
                        Ghi chú gửi trung tâm
                        <textarea
                          rows={2}
                          value={supplementNote}
                          onChange={(e) => setSupplementNote(e.target.value)}
                          placeholder="Ví dụ: Em đã chụp lại mặt sau căn cước rõ nét và bổ sung đơn đề nghị, giấy khám sức khoẻ..."
                          className={v10Input}
                        />
                      </label>
                      <div className="flex justify-end gap-2">
                        {foundLookup.status !== 'NEED_SUPPLEMENT' && (
                          <button
                            type="button"
                            className={v10Btn}
                            onClick={() => setShowOptionalSupplementBox(false)}
                          >
                            Thu gọn
                          </button>
                        )}
                        <button
                          type="submit"
                          className={v10BtnPri}
                          disabled={busySlot !== null || supplementMutation.isPending}
                        >
                          {supplementMutation.isPending ? (
                            <>
                              <Loader2 size={14} className="inline animate-spin" /> Đang gửi
                              bổ sung...
                            </>
                          ) : (
                            'Gửi bổ sung'
                          )}
                        </button>
                      </div>
                    </form>
                  )}

                  {foundLookup.history.length > 0 && (
                    <div className="mt-3.5 border-t border-border pt-3.5">
                      <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Lịch sử xử lý
                      </h4>
                      {[...foundLookup.history].reverse().map((entry, idx) => (
                        <div
                          key={`${entry.at}-${idx}`}
                          className="border-b border-dashed border-border py-1.5 text-[13px] last:border-0"
                        >
                          <b>{entry.actor}</b>{' '}
                          <span className="text-xs text-muted-foreground">
                            {formatVnDateTime(entry.at)}
                          </span>
                          <p className="m-0 mt-0.5 text-foreground">{entry.action}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
        </div>
        )}
      </main>

      <V10Footer catalog={catalog} />

      {/* Xem ảnh phóng to */}
      <Dialog.Root open={Boolean(lightbox)} onOpenChange={(open) => !open && setLightbox(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[100] bg-black/60" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[110] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 rounded-2xl border bg-white p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between gap-2">
              <Dialog.Title className="text-base font-bold">{lightbox?.title}</Dialog.Title>
              <Dialog.Close asChild>
                <button
                  type="button"
                  className={cn(v10Btn, 'px-2 py-1')}
                  aria-label="Đóng xem trước"
                >
                  <X size={16} />
                </button>
              </Dialog.Close>
            </div>
            <Dialog.Description className="sr-only">
              Xem kích thước đầy đủ của ảnh giấy tờ đã đính kèm.
            </Dialog.Description>
            {lightbox && (
              <div className="flex max-h-[75dvh] justify-center overflow-auto rounded-xl bg-slate-100 p-2">
                <img
                  src={lightbox.url}
                  alt={lightbox.title}
                  className="max-h-[70dvh] w-auto rounded-lg object-contain"
                />
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
