import type {
  ApiAdmissionCampus,
  ApiAdmissionStatus,
  ApiPublicCatalogCourse,
  ApiTrainingClass,
} from '@/api/admissions';
import { normalizeFieldName, toApiError, validationDetails } from '@/lib/api-error';

export type CampusId = string;
export type AdmissionClass = string;
export type DocSlot = 'anh' | 'cccdT' | 'cccdS' | 'suckhoe' | 'don' | 'gplx';

export type OnlineApplicationStatus =
  | 'Mới nộp'
  | 'Đang xem xét'
  | 'Cần bổ sung'
  | 'Đã bổ sung'
  | 'Đã duyệt'
  | 'Đã tiếp nhận'
  | 'Từ chối';

export interface AdmissionCampus {
  id: CampusId;
  shortName: string;
  name: string;
  address: string;
  phone: string;
  classCodes?: string[];
}

export interface AdmissionIntake {
  id?: string;
  campus: CampusId;
  licenseClass: AdmissionClass;
  code: string;
  name?: string;
  openingDate: string;
  endDate?: string;
  isOpen?: boolean;
}

export interface AdmissionProgram {
  id: AdmissionClass;
  licenseClass?: string;
  label: string;
  shortLabel: string;
  vehicle: string;
  duration: string;
  curriculum: string;
  minAge?: number;
  seniorityYears?: number;
  safeKm?: number;
  trainingDays?: number;
  tuitionFee?: number | null;
  allowedExistingClasses?: string[];
  isUpgrade?: boolean;
  campusCodes?: string[];
}

export interface ApplicationHistoryEntry {
  at: string;
  actor: string;
  action: string;
}

export interface OnlineApplication {
  id: string;
  submittedAt: string;
  fullName: string;
  birthDate: string;
  gender: 'Nam' | 'Nữ';
  cccd: string;
  cccdIssueDate: string;
  phone: string;
  email: string;
  address: string;
  campus: CampusId;
  licenseClass: AdmissionClass;
  intakeCode: string;
  existingLicense: string;
  existingLicenseNo?: string;
  existingLicenseDate: string;
  existingLicenseExpiryDate?: string;
  healthCheckDate: string;
  referrer: string;
  note: string;
  status: OnlineApplicationStatus;
  supplementRequest: string;
  rejectionReason: string;
  studentCode: string;
  courseName: string;
  docSlots: DocSlot[];
  history: ApplicationHistoryEntry[];
}

export interface AdmissionFormInput {
  campus: CampusId;
  licenseClass: AdmissionClass;
  courseId?: string;
  intakeCode: string;
  existingLicense: string;
  existingLicenseNo?: string;
  existingLicenseDate: string;
  existingLicenseExpiryDate?: string;
  existingLicenseIssuedPlace?: string;
  safeDrivingYears?: string;
  licenseRevoked?: boolean;
  declaredSafeKm?: string;
  fullName: string;
  birthDate: string;
  gender: 'Nam' | 'Nữ';
  cccd: string;
  cccdIssueDate: string;
  phone: string;
  email: string;
  healthCheckDate: string;
  address: string;
  referrer: string;
  note: string;
  committed: boolean;
}

export interface ParsedCccdQr {
  cccd: string;
  oldCmnd: string;
  fullName: string;
  birthDate: string;
  gender: 'Nam' | 'Nữ';
  address: string;
  issueDate: string;
}

export interface RecentAdmissionRef {
  code: string;
  cccdLast4: string;
  fullName: string;
  programLabel: string;
  submittedAt: string;
}

export const ADMISSIONS_STORAGE_KEY = 'dtlx360:online-admissions:v1';
export const ADMISSIONS_IMAGES_PREFIX = 'dtlx360:online-admissions-img:';
export const RECENT_ADMISSION_SESSION_KEY = 'dtlx360:recent-online-admission:v1';

export function isLowResolutionPortrait(width: number, height: number): boolean {
  return width > 0 && height > 0 && (width < 400 || height < 600);
}

export async function readImageDimensions(file: File): Promise<{ width: number; height: number } | null> {
  try {
    const image = new Image();
    const url = URL.createObjectURL(file);
    try {
      const loaded = await new Promise<boolean>((resolve) => {
        image.onload = () => resolve(true);
        image.onerror = () => resolve(false);
        image.src = url;
      });
      return loaded ? { width: image.naturalWidth, height: image.naturalHeight } : null;
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return null;
  }
}

export const DOC_SLOT_TO_API: Record<DocSlot, string> = {
  anh: 'portrait',
  cccdT: 'cccd_front',
  cccdS: 'cccd_back',
  suckhoe: 'health_check',
  don: 'application_form',
  gplx: 'gplx',
};

export const API_TO_DOC_SLOT: Record<string, DocSlot> = {
  portrait: 'anh',
  anh: 'anh',
  cccd_front: 'cccdT',
  cccdT: 'cccdT',
  cccd_back: 'cccdS',
  cccdS: 'cccdS',
  health_check: 'suckhoe',
  suckhoe: 'suckhoe',
  application_form: 'don',
  don: 'don',
  gplx: 'gplx',
};

export const ADMISSION_PROGRAMS: readonly AdmissionProgram[] = [
  {
    id: 'B',
    licenseClass: 'B',
    label: 'Hạng B số sàn',
    shortLabel: 'B số sàn',
    vehicle: 'Ô tô con đến 8 chỗ ngồi, số sàn',
    duration: '3 tháng · 228 giờ',
    curriculum: '152 giờ lý thuyết · 76 giờ thực hành · 1.050 km',
    minAge: 18,
    trainingDays: 90,
    isUpgrade: false,
  },
  {
    id: 'C1',
    licenseClass: 'C1',
    label: 'Hạng C1 (tải đến 7,5 tấn)',
    shortLabel: 'Hạng C1',
    vehicle: 'Ô tô tải khối lượng toàn bộ từ 3,5 đến 7,5 tấn',
    duration: '3 tháng · 237 giờ',
    curriculum: '152 giờ lý thuyết · 85 giờ thực hành · 1.050 km',
    minAge: 18,
    trainingDays: 90,
    isUpgrade: false,
  },
  {
    id: 'D',
    licenseClass: 'D',
    label: 'Nâng hạng D (ô tô khách trên 29 chỗ)',
    shortLabel: 'Nâng hạng D',
    vehicle: 'Ô tô chở người trên 29 chỗ ngồi (nâng hạng)',
    duration: 'Chương trình nâng hạng',
    curriculum: 'Nâng từ D1, D2 (đủ 02 năm) hoặc từ C (đủ 03 năm)',
    minAge: 27,
    seniorityYears: 2,
    trainingDays: 60,
    allowedExistingClasses: ['C', 'D1', 'D2', 'Hạng khác'],
    isUpgrade: true,
  },
] as const;

export interface DocSlotDescriptor {
  slot: DocSlot;
  docType: string;
  label: string;
  required: boolean;
  upgradeOnly?: boolean;
  hint: string;
}

export const ADMISSION_DOC_SLOTS: readonly DocSlotDescriptor[] = [
  {
    slot: 'anh',
    docType: 'portrait',
    label: 'Ảnh chân dung (nền trắng)',
    required: true,
    hint: 'Nhìn thẳng, đầu để trần, nền trắng hoặc xanh nhạt',
  },
  {
    slot: 'cccdT',
    docType: 'cccd_front',
    label: 'Căn cước – mặt trước',
    required: true,
    hint: 'Rõ số căn cước, họ tên và mã QR góc trên',
  },
  {
    slot: 'cccdS',
    docType: 'cccd_back',
    label: 'Căn cước – mặt sau',
    required: true,
    hint: 'Rõ ngày cấp, chip và thông tin mặt sau',
  },
  {
    slot: 'suckhoe',
    docType: 'health_check',
    label: 'Giấy khám sức khoẻ',
    required: false,
    hint: 'Còn hạn 12 tháng (ảnh chụp hoặc PDF, có thể bổ sung sau)',
  },
  {
    slot: 'don',
    docType: 'application_form',
    label: 'Đơn đề nghị học lái xe',
    required: false,
    hint: 'Ảnh chụp hoặc tệp PDF đơn đề nghị học, sát hạch cấp GPLX (nộp sau được)',
  },
  {
    slot: 'gplx',
    docType: 'gplx',
    label: 'Giấy phép lái xe đang có',
    required: false,
    upgradeOnly: true,
    hint: 'Ảnh chụp mặt trước GPLX hiện có đối với hồ sơ nâng hạng (nộp sau được)',
  },
] as const;

export const REQUIRED_DOC_SLOTS: readonly DocSlot[] = ['anh', 'cccdT', 'cccdS'];

export function visibleDocSlots(isUpgrade: boolean): DocSlotDescriptor[] {
  return ADMISSION_DOC_SLOTS.filter((item) => !item.upgradeOnly || isUpgrade);
}

const GPLX_ALL = ['A1', 'A', 'B', 'C1', 'C', 'D1', 'D2', 'D'] as const;
const GPLX_RANK: Record<string, number> = {
  A1: 1,
  A: 2,
  'B.01': 2.5,
  B1: 2.5,
  B: 3,
  B2: 3,
  C1: 4,
  C: 5,
  CM: 5,
  D1: 6,
  D2: 7,
  D: 8,
  BE: 9,
  C1E: 10,
  CE: 11,
  D1E: 12,
  D2E: 13,
  DE: 14,
};

/** All licence classes sorted by rank — for admin pickers (e.g. upgrade-source whitelist). */
export const GPLX_CLASSES_ORDERED: readonly string[] = Object.keys(GPLX_RANK).sort(
  (a, b) => GPLX_RANK[a] - GPLX_RANK[b] || a.localeCompare(b),
);

const UPGRADE_CLASSES = new Set([
  'D',
  'BE',
  'C1E',
  'CE',
  'D1E',
  'D2E',
  'DE',
  'D1',
  'D2',
]);

const UPGRADE_2_YEARS = new Set([
  'B-C1',
  'B2-C1',
  'B-C',
  'B2-C',
  'B-D1',
  'B2-D1',
  'B-BE',
  'B2-BE',
  'C1-C',
  'C1-D1',
  'C1-D2',
  'C1-C1E',
  'C-D1',
  'CM-D1',
  'C-D2',
  'CM-D2',
  'D1-D2',
  'D1-D',
  'D1-D1E',
  'D2-D',
  'D2-D2E',
  'D-CE',
  'D-DE',
]);

const UPGRADE_3_YEARS = new Set([
  'B-D2',
  'B2-D2',
  'D1-CE',
  'D2-CE',
  'C-CE',
  'CM-CE',
  'C-D',
  'CM-D',
]);

export function mapApiCampuses(list?: readonly ApiAdmissionCampus[]): AdmissionCampus[] {
  if (!list || list.length === 0) return [];
  return list.map((c) => ({
    id: c.code,
    shortName: c.short_name,
    name: c.name,
    address: c.address,
    phone: c.phone,
    classCodes: Array.isArray(c.class_codes) ? c.class_codes : undefined,
  }));
}

export function mapApiPrograms(list?: readonly ApiTrainingClass[]): AdmissionProgram[] {
  if (!list || list.length === 0) return [];
  return list.map((tc) => {
    const allowed = tc.allowed_existing_classes
      ? tc.allowed_existing_classes
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined;
    const defaultDuration = tc.is_upgrade
      ? `Nâng hạng · Đủ ${tc.min_age} tuổi`
      : tc.training_days > 0
        ? `${tc.training_days} ngày · Đủ ${tc.min_age} tuổi`
        : `Đủ ${tc.min_age} tuổi`;
    const defaultVehicle =
      tc.exam_condition ||
      (tc.is_upgrade
        ? `Nâng lên hạng ${tc.license_class}`
        : `Đào tạo cấp GPLX hạng ${tc.license_class}`);
    const defaultCurriculum = tc.is_upgrade
      ? [
          allowed?.length ? `Từ hạng ${allowed.join(', ')}` : '',
          tc.seniority_years > 0 ? `Thâm niên ${tc.seniority_years} năm` : '',
          tc.safe_km > 0 ? `${tc.safe_km.toLocaleString('vi-VN')} km an toàn` : '',
        ]
          .filter(Boolean)
          .join(' · ')
      : `Tuổi tối thiểu: ${tc.min_age} tuổi`;

    return {
      id: tc.code,
      licenseClass: tc.license_class,
      label: tc.name,
      shortLabel: tc.short_label || tc.code,
      vehicle: tc.vehicle_desc || defaultVehicle,
      duration: tc.duration_label || defaultDuration,
      curriculum: tc.curriculum_desc || defaultCurriculum,
      minAge: tc.min_age,
      seniorityYears: tc.seniority_years,
      safeKm: tc.safe_km,
      trainingDays: tc.training_days,
      allowedExistingClasses: allowed,
      isUpgrade: tc.is_upgrade,
      tuitionFee: tc.tuition_fee ?? null,
      campusCodes: Array.isArray(tc.campus_codes) ? tc.campus_codes : undefined,
    };
  });
}

export function programsForCampus(
  campusId: string,
  programs: readonly AdmissionProgram[],
  campuses: readonly AdmissionCampus[],
): AdmissionProgram[] {
  const upperCampus = String(campusId ?? '').trim().toUpperCase();
  if (!upperCampus) return [...programs];
  const matchedCampus = campuses.find((c) => c.id.toUpperCase() === upperCampus);
  if (matchedCampus && Array.isArray(matchedCampus.classCodes)) {
    const allowedSet = new Set(matchedCampus.classCodes.map((c) => c.toUpperCase()));
    return programs.filter((p) => allowedSet.has(p.id.toUpperCase()));
  }
  if (programs.some((p) => Array.isArray(p.campusCodes))) {
    return programs.filter(
      (p) =>
        !Array.isArray(p.campusCodes) ||
        p.campusCodes.some((cc) => cc.toUpperCase() === upperCampus),
    );
  }
  return [...programs];
}

export function splitFeaturedAndExtraPrograms(programs: readonly AdmissionProgram[]): {
  featured: AdmissionProgram[];
  extra: AdmissionProgram[];
} {
  if (programs.length <= 6) {
    return { featured: [...programs], extra: [] };
  }
  const primary = programs.filter((p) => !p.id.includes('-'));
  const pairs = programs.filter((p) => p.id.includes('-'));
  if (primary.length >= 3 && primary.length <= 8) {
    return { featured: primary, extra: pairs };
  }
  return { featured: programs.slice(0, 6), extra: programs.slice(6) };
}

export function mapApiCoursesToIntakes(
  courses?: readonly ApiPublicCatalogCourse[] | null,
): AdmissionIntake[] {
  // Không có khóa nào đang tuyển thì máy chủ có thể trả null.
  return (courses ?? []).map((c) => ({
    id: c.id,
    campus: c.campus_code || '',
    licenseClass: c.license_class,
    code: c.code,
    name: c.name,
    openingDate: c.start_date ?? '',
    endDate: c.end_date ?? '',
    isOpen: c.is_open,
  }));
}

export function intakeStatus(item: AdmissionIntake, today = todayIsoDate()) {
  if (item.openingDate && item.openingDate < today) return 'Đã khai giảng';
  if (item.isOpen === false) return 'Đã ngừng nhận hồ sơ';
  return undefined;
}

export function isCourseCompatibleWithProgram(
  courseLicense: string,
  program: Pick<AdmissionProgram, 'id' | 'licenseClass'>,
): boolean {
  const cl = courseLicense.trim().toUpperCase();
  const code = program.id.trim().toUpperCase();
  const target = (program.licenseClass || program.id).trim().toUpperCase();
  if (cl === code || cl === target) return true;
  if (cl === 'B1' && (code === 'B.01' || target === 'B.01')) return true;
  if (cl === 'B2' && (code === 'B' || target === 'B')) return true;
  return false;
}

export function apiStatusToVietnamese(
  status: ApiAdmissionStatus | string,
  fallbackLabel?: string,
): OnlineApplicationStatus {
  switch (String(status).toUpperCase()) {
    case 'PENDING':
      return 'Mới nộp';
    case 'REVIEWING':
      return 'Đang xem xét';
    case 'NEED_SUPPLEMENT':
      return 'Cần bổ sung';
    case 'SUPPLEMENTED':
      return 'Đã bổ sung';
    case 'APPROVED':
      return 'Đã duyệt';
    case 'ENROLLED':
      return 'Đã tiếp nhận';
    case 'REJECTED':
      return 'Từ chối';
    default:
      return (fallbackLabel as OnlineApplicationStatus) || 'Mới nộp';
  }
}

export function digitsOnly(value: string | undefined | null): string {
  return String(value ?? '').replace(/\D/g, '');
}

export function todayIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatVnDate(iso: string | undefined | null): string {
  if (!iso) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`;
}

export function formatVnDateTime(iso: string | undefined | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return formatVnDate(iso);
  return `${formatVnDate(dt.toISOString())} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
}

export function campusById(
  id: string,
  campuses: readonly AdmissionCampus[] = [],
): AdmissionCampus {
  return campuses.find((c) => c.id.toUpperCase() === String(id ?? '').toUpperCase()) ?? {
    id, shortName: id, name: '', address: '', phone: '',
  };
}

export function programById(
  id: string,
  programs: readonly AdmissionProgram[] = ADMISSION_PROGRAMS,
): AdmissionProgram {
  return (
    programs.find((p) => p.id.toUpperCase() === String(id ?? '').toUpperCase()) ??
    programs[0] ??
    ADMISSION_PROGRAMS[0]
  );
}

export function isUpgradeClass(
  licenseClass: string,
  program?: AdmissionProgram,
): boolean {
  if (program && typeof program.isUpgrade === 'boolean') {
    return program.isUpgrade;
  }
  const upper = licenseClass.trim().toUpperCase();
  // Note: legacy 'C' when standalone in static rules was treated as upgrade in Law 36/2024
  // if no explicit DM_HangDT program row overrides it.
  if (upper === 'C' && !program) return true;
  return UPGRADE_CLASSES.has(upper) || upper.includes('-');
}

export function appendUpgradeLicenseFields(
  data: FormData,
  input: AdmissionFormInput,
  program?: AdmissionProgram,
): void {
  if (!isUpgradeClass(input.licenseClass, program)) return;

  const issuedPlace = input.existingLicenseIssuedPlace?.trim();
  const safeDrivingYears = input.safeDrivingYears?.trim();
  if (issuedPlace) data.append('existing_license_issued_place', issuedPlace);
  if (safeDrivingYears) data.append('safe_driving_years', String(Number(safeDrivingYears)));
  if (input.licenseRevoked !== undefined) data.append('license_revoked', String(input.licenseRevoked));
}

/**
 * Khóa có nhận được hồ sơ này không (đúng hạng, đúng cơ sở). Khóa nâng hạng lưu
 * mã hạng đào tạo (Cm-Dm) còn hồ sơ có cả mã đó lẫn hạng GPLX (D).
 */
export function courseFitsAdmission(
  course: { license_class?: string | null; campus_code?: string | null },
  admission: {
    training_class_code?: string | null;
    license_class?: string | null;
    campus_code?: string | null;
  },
): boolean {
  const norm = (value?: string | null) => (value ?? '').trim().toUpperCase();
  const classes = [norm(admission.training_class_code), norm(admission.license_class)].filter(Boolean);
  if (classes.length && !classes.includes(norm(course.license_class))) return false;
  const campus = norm(admission.campus_code);
  return !campus || norm(course.campus_code) === campus;
}

export function upgradeSafeYears(fromClass: string, toClass: string): number | null {
  const key = `${fromClass.trim().toUpperCase()}-${toClass.trim().toUpperCase()}`;
  if (UPGRADE_2_YEARS.has(key)) return 2;
  if (UPGRADE_3_YEARS.has(key)) return 3;
  return null;
}

export function allowedExistingLicenses(
  targetClass: string,
  program?: AdmissionProgram,
): string[] {
  if (program?.allowedExistingClasses && program.allowedExistingClasses.length > 0) {
    return [...program.allowedExistingClasses];
  }
  if (isUpgradeClass(targetClass, program)) {
    const targetLic = program?.licenseClass || targetClass;
    return [
      ...GPLX_ALL.filter((item) => upgradeSafeYears(item, targetLic) !== null),
      'Hạng khác',
    ];
  }
  const targetKey = (program?.licenseClass || targetClass).trim().toUpperCase();
  const rank = GPLX_RANK[targetKey] ?? 99;
  return ['', ...GPLX_ALL.filter((item) => (GPLX_RANK[item] ?? 99) < rank)];
}

export function existingLicenseHint(
  targetClass: string,
  program?: AdmissionProgram,
): string {
  if (isUpgradeClass(targetClass, program)) {
    const targetLabel = program?.licenseClass || targetClass;
    return `Chỉ hiện các hạng được phép nâng lên hạng ${targetLabel}.`;
  }
  const allowed = new Set(allowedExistingLicenses(targetClass, program));
  const hidden = GPLX_ALL.filter((item) => !allowed.has(item));
  if (!hidden.length) return '';
  const resolved = program ?? programById(targetClass);
  const label = resolved.label.replace(/^Hạng\s+/i, 'hạng ');
  return `Không hiện hạng ${hidden.join(', ')}: đã có giấy phép các hạng này thì không cần học ${label}.`;
}

export function intakesForSelection(
  campus: CampusId,
  licenseClass: AdmissionClass,
  today = todayIsoDate(),
  intakes: readonly AdmissionIntake[] = [],
  program?: AdmissionProgram,
): Array<{ value: string; courseId?: string; label: string; isOpen: boolean }> {
  const targetProgram = program ?? { id: licenseClass, licenseClass };
  const matching = intakes.filter(
    (item) =>
      (!item.campus || item.campus.toUpperCase() === campus.toUpperCase()) &&
      isCourseCompatibleWithProgram(item.licenseClass, targetProgram),
  );
  const options: Array<{ value: string; courseId?: string; label: string; isOpen: boolean }> =
    matching.map((item) => {
      const status = intakeStatus(item, today);
      const dateText = item.openingDate
        ? ` – khai giảng ${formatVnDate(item.openingDate)}`
        : item.name
          ? ` – ${item.name}`
          : '';
      return {
        value: item.code,
        courseId: item.id,
        label: `Khoá ${item.code}${dateText}${status ? ` (${status})` : ''}`,
        isOpen: !status,
      };
    });
  options.push({
    value: '',
    courseId: undefined,
    label: 'Khoá kế tiếp – trung tâm báo lịch',
    isOpen: true,
  });
  return options;
}

export function defaultIntakeForSelection(
  campus: CampusId,
  licenseClass: AdmissionClass,
  today = todayIsoDate(),
  intakes: readonly AdmissionIntake[] = [],
  program?: AdmissionProgram,
): string {
  const targetProgram = program ?? { id: licenseClass, licenseClass };
  const open = intakes.find(
    (item) =>
      (!item.campus || item.campus.toUpperCase() === campus.toUpperCase()) &&
      isCourseCompatibleWithProgram(item.licenseClass, targetProgram) &&
      (typeof item.isOpen === 'boolean'
        ? item.isOpen
        : !item.openingDate || item.openingDate >= today),
  );
  return open?.code ?? '';
}

export function addMonthsIso(isoDate: string, months: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return '';
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  dt.setMonth(dt.getMonth() + months);
  return todayIsoDate(dt);
}

export function ageAtOffsetDays(
  birthIso: string,
  plusDays = 0,
  baseDate = new Date(),
): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthIso.trim());
  if (!match) return null;
  const birth = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(birth.getTime())) return null;
  const target = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  target.setDate(target.getDate() + plusDays);
  let age = target.getFullYear() - birth.getFullYear();
  if (
    target.getMonth() < birth.getMonth() ||
    (target.getMonth() === birth.getMonth() && target.getDate() < birth.getDate())
  ) {
    age--;
  }
  return age;
}

function toVietnameseTitleCase(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('vi')
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toLocaleUpperCase('vi') + word.slice(1))
    .join(' ');
}

function parseDmyCompact(raw: string | undefined): string {
  const value = raw?.trim() ?? '';
  if (!/^\d{8}$|^\d{2}[/-]\d{2}[/-]\d{4}$/.test(value)) return '';
  const digits = value.replace(/[/-]/g, '');
  const year = Number(digits.slice(4));
  const month = Number(digits.slice(2, 4));
  const day = Number(digits.slice(0, 2));
  const date = new Date(Date.UTC(year, month - 1, day));
  if (year < 1900 || date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return '';
  return `${digits.slice(4)}-${digits.slice(2, 4)}-${digits.slice(0, 2)}`;
}

export function parseCccdQrPayload(raw: string): ParsedCccdQr | null {
  const parts = String(raw ?? '').trim().normalize('NFC').split('|').map((part) => part.trim());
  if (parts.length < 6 || !/^\d{12}$/.test(parts[0])) return null;
  const fullName = toVietnameseTitleCase(parts[2] ?? '');
  const birthDate = parseDmyCompact(parts[3]);
  const issueDate = parseDmyCompact(parts[6]);
  const genderRaw = parts[4].toLocaleLowerCase('vi');
  const gender = genderRaw === 'nữ' || genderRaw === 'nu' ? 'Nữ' : genderRaw === 'nam' ? 'Nam' : null;
  if (!fullName || !birthDate || !gender || (parts[6] && !issueDate) || (issueDate && issueDate < birthDate)) return null;
  return {
    cccd: parts[0],
    oldCmnd: parts[1] ?? '',
    fullName,
    birthDate,
    gender,
    address: parts[5] ?? '',
    issueDate,
  };
}

export function getAdmissionFieldErrors(error: unknown): Record<string, string> {
  const apiError = toApiError(error);
  const errors: Record<string, string> = {};
  if (apiError.code !== 'VALIDATION_FAILED') return errors;

  for (const { field, message } of validationDetails(apiError)) {
    if (field && message) errors[normalizeFieldName(field)] = message;
  }
  return errors;
}

export function validateAdmissionApplication(
  input: AdmissionFormInput,
  uploadedSlots: ReadonlySet<DocSlot>,
  existingApplications: readonly OnlineApplication[],
  now = new Date(),
  selectedProgram?: AdmissionProgram,
): string | null {
  if (!input.fullName.trim()) {
    return 'Vui lòng nhập họ và tên như trên căn cước.';
  }
  const cccd = input.cccd.trim();
  if (!/^[0-9]{12}$/.test(cccd)) {
    return 'Số căn cước gồm đúng 12 chữ số.';
  }
  const phone = digitsOnly(input.phone);
  if (!/^0\d{9}$/.test(phone)) {
    return 'Số điện thoại gồm 10 chữ số và bắt đầu bằng số 0.';
  }

  const minAge = selectedProgram?.minAge ?? 18;
  const offsetDays =
    selectedProgram?.trainingDays && selectedProgram.trainingDays > 0
      ? selectedProgram.trainingDays
      : 90;
  const ageAtExam = ageAtOffsetDays(input.birthDate, offsetDays, now);
  if (ageAtExam === null || ageAtExam < minAge) {
    return `Người đăng ký hạng này phải đủ ${minAge} tuổi tính đến ngày sát hạch dự kiến.`;
  }
  if (!input.address.trim()) {
    return 'Vui lòng nhập nơi cư trú hiện tại.';
  }
  const duplicate = existingApplications.find(
    (app) => digitsOnly(app.cccd) === cccd && app.status !== 'Từ chối',
  );
  if (duplicate) {
    return `Đã có hồ sơ ${duplicate.id} với số căn cước này. Vui lòng chuyển sang mục Tra cứu hồ sơ.`;
  }

  const program = selectedProgram ?? programById(input.licenseClass);
  const today = todayIsoDate(now);
  const upgrade = isUpgradeClass(input.licenseClass, selectedProgram);
  if (
    input.existingLicenseDate &&
    input.existingLicenseExpiryDate &&
    input.existingLicenseExpiryDate < input.existingLicenseDate
  ) {
    return 'Ngày hết hạn GPLX đã có không được nhỏ hơn ngày cấp.';
  }
  if (upgrade) {
    if ((input.existingLicenseIssuedPlace?.trim().length ?? 0) > 150) {
      return 'Nơi cấp giấy phép lái xe tối đa 150 ký tự.';
    }
    const safeDrivingYears = input.safeDrivingYears?.trim();
    if (safeDrivingYears && (!/^\d+$/.test(safeDrivingYears) || Number(safeDrivingYears) > 60)) {
      return 'Số năm lái xe an toàn phải là số nguyên từ 0 đến 60.';
    }
    if (!input.existingLicense || /^A/i.test(input.existingLicense)) {
      return `${program.label} là hạng nâng hạng: cần có giấy phép lái xe ô tô hạng thấp hơn và đủ thời gian lái xe an toàn theo Luật 36/2024/QH15.`;
    }
    if (!input.existingLicenseNo?.trim()) {
      return 'Vui lòng nhập số GPLX đã có khi đăng ký nâng hạng.';
    }
    const targetLic = program.licenseClass || input.licenseClass;
    const explicitPairYears =
      program.id.includes('-') && program.seniorityYears
        ? program.seniorityYears
        : upgradeSafeYears(input.existingLicense, targetLic);
    const years = explicitPairYears ?? (program.seniorityYears || null);
    if (
      !program.id.includes('-') &&
      upgradeSafeYears(input.existingLicense, targetLic) === null &&
      input.existingLicense !== 'Hạng khác'
    ) {
      return `Không nâng hạng trực tiếp từ ${input.existingLicense} lên ${targetLic} theo khoản 2 Điều 13 Thông tư 14/2025/TT-BXD (sửa bởi Thông tư 17/2026/TT-BXD).`;
    }
    if (!input.existingLicenseDate) {
      return years && input.existingLicense !== 'Hạng khác'
        ? `Vui lòng nhập ngày cấp giấy phép lái xe hạng ${input.existingLicense} để kiểm tra thời gian lái xe an toàn (${String(years).padStart(2, '0')} năm).`
        : 'Vui lòng nhập ngày cấp GPLX đã có khi đăng ký nâng hạng.';
    }
    if (years && input.existingLicense !== 'Hạng khác') {
      const eligibleFrom = addMonthsIso(input.existingLicenseDate, years * 12);
      if (eligibleFrom && eligibleFrom > today) {
        return `Nâng hạng ${input.existingLicense} lên ${targetLic} cần thời gian lái xe an toàn từ ${String(years).padStart(2, '0')} năm trở lên (Thông tư 17/2026/TT-BXD). Giấy phép cấp ngày ${formatVnDate(input.existingLicenseDate)} – đủ điều kiện từ ngày ${formatVnDate(eligibleFrom)}.`;
      }
    }
    if (!input.existingLicenseExpiryDate) {
      return 'Vui lòng nhập ngày hết hạn GPLX đã có khi đăng ký nâng hạng.';
    }
    if (program.safeKm && program.safeKm > 0) {
      const kmVal = Number(digitsOnly(input.declaredSafeKm));
      if (!kmVal || kmVal < program.safeKm) {
        return `Hạng ${program.id} yêu cầu tối thiểu ${program.safeKm.toLocaleString('vi-VN')} km lái xe an toàn.`;
      }
    }
  }

  const allowedList = allowedExistingLicenses(input.licenseClass, selectedProgram);
  if (
    !allowedList
      .map((x) => x.toUpperCase())
      .includes(input.existingLicense.trim().toUpperCase())
  ) {
    return `Đã có giấy phép lái xe hạng ${input.existingLicense} thì không cần đăng ký học ${program.label}. Vui lòng kiểm tra lại hạng đăng ký.`;
  }

  const missingDocs = REQUIRED_DOC_SLOTS.filter((slot) => !uploadedSlots.has(slot)).map(
    (slot) => ADMISSION_DOC_SLOTS.find((d) => d.slot === slot)?.label ?? slot,
  );
  if (missingDocs.length > 0) {
    return `Còn thiếu tệp/ảnh bắt buộc: ${missingDocs.join(', ')}.`;
  }

  if (!input.committed) {
    return 'Vui lòng đánh dấu xác nhận cam kết thông tin trước khi gửi hồ sơ.';
  }

  return null;
}

export function statusBadgeTone(
  status: OnlineApplicationStatus | string,
): 'neutral' | 'success' | 'warning' | 'danger' | 'info' {
  switch (status) {
    case 'Đã duyệt':
    case 'Đã tiếp nhận':
    case 'APPROVED':
    case 'ENROLLED':
      return 'success';
    case 'Cần bổ sung':
    case 'NEED_SUPPLEMENT':
      return 'warning';
    case 'Từ chối':
    case 'REJECTED':
      return 'danger';
    case 'Mới nộp':
    case 'Đã bổ sung':
    case 'Đang xem xét':
    case 'PENDING':
    case 'SUPPLEMENTED':
    case 'REVIEWING':
      return 'info';
    default:
      return 'neutral';
  }
}

export function saveRecentSubmissionRef(ref: RecentAdmissionRef): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(RECENT_ADMISSION_SESSION_KEY, JSON.stringify(ref));
  } catch {
    // Ignore sessionStorage errors
  }
}

export function readRecentSubmissionRef(): RecentAdmissionRef | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(RECENT_ADMISSION_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RecentAdmissionRef>;
    if (parsed && typeof parsed.code === 'string' && typeof parsed.cccdLast4 === 'string') {
      return {
        code: parsed.code,
        cccdLast4: parsed.cccdLast4,
        fullName: parsed.fullName ?? '',
        programLabel: parsed.programLabel ?? '',
        submittedAt: parsed.submittedAt ?? '',
      };
    }
  } catch {
    // Ignore parse errors
  }
  return null;
}

export function findApplicationForLookup(
  list: readonly OnlineApplication[],
  codeInput: string,
  last4Input: string,
): OnlineApplication | null {
  const normalizedCode = codeInput.trim().toUpperCase().replace(/\s+/g, '');
  const compactCode = normalizedCode.replace(/-/g, '');
  const last4 = digitsOnly(last4Input);
  if (!normalizedCode || last4.length !== 4) return null;
  return (
    list.find(
      (item) =>
        (item.id.toUpperCase() === normalizedCode ||
          item.id.toUpperCase().replace(/-/g, '') === compactCode) &&
        digitsOnly(item.cccd).slice(-4) === last4,
    ) ?? null
  );
}

export function formatFileSizeShort(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function isPdfFileOrUrl(fileNameOrUrl?: string, mimeType?: string): boolean {
  if (mimeType && mimeType.toLowerCase().includes('pdf')) return true;
  if (!fileNameOrUrl) return false;
  const clean = fileNameOrUrl.split('?')[0].toLowerCase();
  return clean.endsWith('.pdf');
}

export function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được tệp đã chọn.'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

export async function detectQrFromDataUrl(dataUrl: string): Promise<string | null> {
  const { readCccdQrImage } = await import('./cccd-qr-reader');
  return readCccdQrImage(dataUrl, (value) => parseCccdQrPayload(value) !== null);
}
