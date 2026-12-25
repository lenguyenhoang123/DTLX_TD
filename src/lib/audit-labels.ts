import { PERMISSION_LABELS } from '@/auth/permissions';
import {
  AUDIT_ACTION_NAMES,
  AUDIT_FIELD_NAMES,
  AUDIT_SETTING_NAMES,
  AUDIT_TABLE_NAMES,
  AUDIT_VALUE_NAMES,
} from '@/lib/audit-names';
import { maskStudentIdentity } from '@/lib/mask-student-identity';

/**
 * Nhãn dùng chung cho lịch sử thay đổi (YC-22): tên bảng, tên cột, hành động,
 * giá trị trạng thái và định dạng ngày/tiền. Dùng lại được cho hộp lý do
 * (P2a) và trang Nhật ký (P2b).
 */

export interface AuditChange {
  field?: string;
  label?: string;
  old?: unknown;
  new?: unknown;
}

export interface AuditChangeRow {
  field: string;
  label: string;
  old: string;
  new: string;
  /** Câu thay cho "cũ → mới" khi một dòng gom nhiều ô con. */
  note?: string;
}

const FIELD_LABELS: Record<string, string> = {
  ...AUDIT_FIELD_NAMES,
  // Học viên
  full_name: 'Họ tên',
  cccd_number: 'Số CCCD',
  id_number: 'Số định danh',
  phone: 'Điện thoại',
  phone_number: 'Điện thoại',
  date_of_birth: 'Ngày sinh',
  birth_year: 'Năm sinh',
  address: 'Địa chỉ',
  code: 'Mã',
  // Ghi danh / hồ sơ
  health_check_date: 'Ngày khám sức khoẻ',
  instructor_id: 'Giáo viên phụ trách',
  contact_instructor_id: 'Giáo viên liên hệ',
  course_id: 'Khoá học',
  investor_id: 'Nhà đầu tư',
  existing_license_no: 'Số GPLX đã có',
  existing_license_class: 'Hạng GPLX đã có',
  existing_license_issued_at: 'Ngày cấp GPLX đã có',
  existing_license_expires_at: 'Ngày hết hạn GPLX đã có',
  status: 'Trạng thái',
  note: 'Ghi chú',
  // Tiến độ
  theory_hours: 'Giờ lý thuyết',
  cabin_hours: 'Giờ cabin',
  dat_km: 'Km DAT',
  dat_night_hours: 'Giờ DAT ban đêm',
  dat_auto_hours: 'Giờ DAT số tự động',
  hours: 'Số giờ',
  km: 'Số km',
  night_hours: 'Giờ ban đêm',
  auto_hours: 'Giờ số tự động',
  theory: 'Lý thuyết',
  cabin: 'Cabin',
  dat: 'DAT',
  progress: 'Tiến độ',
  // Kết quả sát hạch
  scores: 'Điểm',
  score: 'Điểm',
  result: 'Kết quả',
  result_status: 'Kết quả chung',
  identity_status: 'Trạng thái định danh',
  identity_reason: 'Lý do định danh',
  identity_checked_by: 'Người kiểm tra định danh',
  identity_checked_at: 'Thời điểm kiểm tra định danh',
  digital: 'Bản điện tử',
  suggested_cert_no: 'Số giấy xác nhận gợi ý',
  reason: 'Lý do',
  exam_parts: 'Phần thi',
  // Giáo viên / xe / khoá / nhà đầu tư
  instructor_type: 'Loại giáo viên',
  license_class: 'Hạng đào tạo',
  vehicle_id: 'Xe phân công',
  cert_expires_at: 'Hạn chứng chỉ',
  employment_type: 'Loại hợp đồng',
  hired_at: 'Ngày vào làm',
  plate_number: 'Biển số',
  ownership_type: 'Loại sở hữu',
  permit_no: 'Số giấy phép tập lái',
  permit_expires_at: 'Hạn giấy phép',
  inspection_expires_at: 'Hạn đăng kiểm',
  insurance_expires_at: 'Hạn bảo hiểm',
  rental_expires_at: 'Hạn hợp đồng thuê',
  dat_imei: 'DAT IMEI',
  dat_status: 'Trạng thái DAT',
  brand: 'Hiệu xe',
  name: 'Tên',
  license_classes: 'Hạng đào tạo',
  exam_date: 'Ngày thi',
  exam_date_2: 'Ngày thi thứ hai',
  exam_time: 'Giờ thi',
  reg_date: 'Ngày đăng ký hồ sơ',
  location: 'Địa điểm',
  email: 'Email',
  joined_at: 'Ngày tham gia',
  is_active: 'Đang hoạt động',
  // Tài chính
  amount: 'Số tiền',
  total_amount: 'Tổng tiền',
  price: 'Đơn giá',
  fee: 'Phí',
  salary: 'Lương',
  paid_amount: 'Đã chi',
  payment_method: 'Hình thức thanh toán',
};

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Đang hoạt động',
  INACTIVE: 'Ngừng hoạt động',
  SUSPENDED: 'Tạm dừng',
  OPEN: 'Đang mở',
  CLOSED: 'Đã đóng',
  DRAFT: 'Nháp',
  PENDING: 'Chờ xử lý',
  IN_PROGRESS: 'Đang thực hiện',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã huỷ',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
  SUBMITTED: 'Đã gửi',
  FILED: 'Đã nộp Sở',
  PAID: 'Đã chi',
  VERIFIED: 'Đã xác minh',
  RETIRED: 'Ngừng áp dụng',
  PASS: 'Đạt',
  FAIL: 'Không đạt',
  ABSENT: 'Vắng thi',
  NOT_TAKEN: 'Chưa thi',
  GRADUATED: 'Đã tốt nghiệp',
  PLANNED: 'Dự kiến',
  CONFIRMED: 'Đã chốt',
  ISSUED: 'Đã ban hành',
  ASSIGNED: 'Đã giao',
  DONE: 'Hoàn thành',
  MAINTENANCE: 'Bảo dưỡng',
  REVIEWING: 'Đang xem xét',
  NEED_SUPPLEMENT: 'Cần bổ sung',
  ENROLLED: 'Đã tiếp nhận',
  REGISTERED: 'Đã xếp lịch',
  ATTENDED: 'Đã tham gia',
};

const DATE_FIELDS = new Set([
  'date_of_birth',
  'health_check_date',
  'cert_expires_at',
  'hired_at',
  'permit_expires_at',
  'inspection_expires_at',
  'insurance_expires_at',
  'rental_expires_at',
  'exam_date',
  'exam_date_2',
  'reg_date',
  'joined_at',
  'existing_license_issued_at',
  'existing_license_expires_at',
  'created_at',
  'updated_at',
  'deleted_at',
  'at',
]);

const MONEY_FIELDS = new Set([
  'amount',
  'total_amount',
  'price',
  'fee',
  'salary',
  'paid_amount',
  'balance',
  'cost',
  'tuition_fee',
  'fee_amount',
  'cash_warn_amount',
  'EXAM_FEE',
  'YARD_HOUR',
  'GRADUATION_FEE',
  'SUBMISSION_FEE',
  'OWNER',
  'DIRECTOR',
  'ACCOUNTANT',
]);

const SENSITIVE_FIELDS = new Set(['cccd_number', 'id_number', 'phone', 'phone_number', 'identity_number']);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(?:[T ]|$)/;

const numberFormat = new Intl.NumberFormat('vi-VN');

/** Tên bảng tiếng Việt; bảng lạ hiện đúng tên bảng. */
export function tableLabel(table?: string | null): string {
  const key = (table ?? '').trim();
  if (!key) return 'Dữ liệu';
  return AUDIT_TABLE_NAMES[key] ?? key;
}

const LICENSE_CLASS_RE = /^(?:A|A1|B|B1|B2|C|C1|D|D1|D2|E|F|BE|C1E|CE|D1E|D2E|DE)$/;

/** Nhãn của đúng ô (hoặc hậu tố của nó); không có thì undefined. */
function ownFieldLabel(segments: string[]): string | undefined {
  // Ghép hậu tố: progress.theory.hours → theory.hours / hours / theory_hours…
  for (let i = 0; i < segments.length; i += 1) {
    const rest = segments.slice(i);
    const found = FIELD_LABELS[rest.join('.')] ?? FIELD_LABELS[rest.join('_')];
    if (!found) continue;
    const licenseClass = segments.slice(0, i).find((part) => LICENSE_CLASS_RE.test(part));
    return licenseClass ? `${found} (hạng ${licenseClass})` : found;
  }
  return undefined;
}

/** Ô con chưa có nhãn riêng thì mượn nhãn của ô chứa nó. */
function parentField(segments: string[]): string | undefined {
  for (let end = segments.length - 1; end > 0; end -= 1) {
    if (ownFieldLabel(segments.slice(0, end))) return segments.slice(0, end).join('.');
  }
  return undefined;
}

/** Nhãn cột tiếng Việt; cột chưa có nhãn hiện đúng tên cột. */
export function fieldLabel(field?: string | null): string {
  const key = (field ?? '').trim();
  if (!key) return '—';
  const segments = key.split('.').filter(Boolean);
  const own = ownFieldLabel(segments);
  if (own) return own;
  const parent = parentField(segments);
  return parent ? fieldLabel(parent) : key;
}

/** Nhãn hành động; mã lạ hiện đúng mã. */
export function actionLabel(action?: string | null): string {
  const key = (action ?? '').trim();
  if (!key) return 'Thay đổi';
  return AUDIT_ACTION_NAMES[key.toUpperCase()] ?? key;
}

/** Nhãn giá trị trạng thái (ACTIVE…) nếu có. */
export function statusLabel(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  return STATUS_LABELS[value.trim().toUpperCase()];
}

/** Tên mục cài đặt ("org.model" → "Mô hình tổ chức"). */
export function settingLabel(key?: string | null): string {
  const value = (key ?? '').trim();
  return AUDIT_SETTING_NAMES[value] ?? value;
}

/** Tên bản ghi: ưu tiên nhãn BE trả, không có thì lấy tên bảng. */
export function recordLabel(entityType?: string | null, entityLabel?: string | null): string {
  const label = (entityLabel ?? '').trim();
  return label || tableLabel(entityType);
}

function lastSegment(field: string): string {
  const parts = field.split('.').filter(Boolean);
  return parts[parts.length - 1] ?? field;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const hasTime = /[T ]\d{2}:\d{2}/.test(value);
  if (!hasTime) return `${day}/${month}/${year}`;
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

export function formatMoney(value: number): string {
  return `${numberFormat.format(value)} đ`;
}

const UUID_RE = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Tên của một phần tử trong danh sách, nếu có. */
function itemName(item: unknown): string | undefined {
  if (!isPlainObject(item)) return undefined;
  for (const key of ['name', 'full_name', 'title', 'label', 'code']) {
    const value = item[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return undefined;
}

function formatList(field: string, items: unknown[], reveal: boolean): string {
  if (!items.length) return '—';
  const names = items.map((item) =>
    item !== null && typeof item === 'object' ? itemName(item) : formatAuditValue(field, item, reveal),
  );
  return names.every(Boolean) ? names.join(', ') : `${items.length} mục`;
}

/** Chuỗi máy chủ trả thay cho dữ liệu bị che. */
export const MASKED_VALUE = '***';

/**
 * Một giá trị cũ/mới thành chuỗi dễ đọc; không bao giờ in JSON. `reveal` chỉ
 * bật cho dòng người dùng đã bấm "Xem đủ" và máy chủ đã cho phép.
 */
export function formatAuditValue(field: string, value: unknown, reveal = false): string {
  if (value === null || value === undefined || value === '') return '—';
  const key = lastSegment(field);
  if (Array.isArray(value)) return formatList(field, value, reveal);
  if (value === MASKED_VALUE) return '(đã che)';
  if (typeof value === 'string' && SENSITIVE_FIELDS.has(key))
    return reveal ? value : maskStudentIdentity(value);
  if (typeof value === 'boolean') return value ? 'Có' : 'Không';
  if (typeof value === 'number') {
    if (MONEY_FIELDS.has(key)) return formatMoney(value);
    return numberFormat.format(value);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    const named = AUDIT_VALUE_NAMES[key]?.[trimmed];
    if (named) return named;
    if (key === 'setting_key') return settingLabel(trimmed);
    if (key === 'role' || key.endsWith('role_code')) return roleLabel(trimmed);
    if (key.endsWith('file_key')) return 'Tệp đính kèm';
    if (PERMISSION_LABELS[trimmed]) return PERMISSION_LABELS[trimmed];
    if (UUID_RE.test(trimmed)) return `mã ${trimmed.slice(0, 8)}`;
    if (DATE_FIELDS.has(key) || ISO_DATE_RE.test(trimmed)) return formatDate(trimmed);
    if (MONEY_FIELDS.has(key) && /^\d+(?:\.\d+)?$/.test(trimmed)) {
      return formatMoney(Number(trimmed));
    }
    return statusLabel(trimmed) ?? trimmed;
  }
  if (isPlainObject(value)) {
    const size = Object.keys(value).length;
    return size ? (itemName(value) ?? `${size} mục`) : '—';
  }
  return String(value);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function expandChange(field: string, oldValue: unknown, newValue: unknown, out: AuditChange[]) {
  if (isPlainObject(oldValue) || isPlainObject(newValue)) {
    const before = isPlainObject(oldValue) ? oldValue : {};
    const after = isPlainObject(newValue) ? newValue : {};
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    if (keys.size === 0) {
      out.push({ field, old: oldValue, new: newValue });
      return;
    }
    for (const key of keys) {
      if (sameValue(before[key], after[key])) continue;
      expandChange(field ? `${field}.${key}` : key, before[key], after[key], out);
    }
    return;
  }
  out.push({ field, old: oldValue, new: newValue });
}

/**
 * Duỗi changes từ BE thành từng dòng phẳng: tách ô con của progress/scores
 * (JSON lồng nhau) và gắn nhãn tiếng Việt.
 */
export function flattenAuditChanges(
  changes?: AuditChange[] | null,
  reveal = false,
): AuditChangeRow[] {
  const expanded: AuditChange[] = [];
  for (const change of changes ?? []) {
    const field = typeof change.field === 'string' ? change.field : '';
    expandChange(field, change.old, change.new, expanded);
  }
  const rows: AuditChangeRow[] = [];
  const grouped = new Map<string, { row: AuditChangeRow; count: number }>();
  for (const change of expanded) {
    const field = change.field ?? '';
    const row: AuditChangeRow = {
      field,
      label: fieldLabel(field),
      old: formatAuditValue(field, change.old, reveal),
      new: formatAuditValue(field, change.new, reveal),
    };
    // Nhiều ô con không có nhãn riêng gom thành một dòng của ô chứa chúng.
    const segments = field.split('.').filter(Boolean);
    const parent = ownFieldLabel(segments) ? undefined : parentField(segments);
    const group = parent ? grouped.get(parent) : undefined;
    if (group) {
      group.count += 1;
      group.row.field = parent!;
      group.row.note = `đã sửa ${group.count} mục`;
      continue;
    }
    if (parent) grouped.set(parent, { row, count: 1 });
    rows.push(row);
  }
  return rows;
}

/** "Nhãn: cũ → mới"; giá trị đọc ra giống nhau thì chỉ nói là đã sửa. */
export function auditChangeLine(row: AuditChangeRow): string {
  if (row.note) return `${row.label}: ${row.note}`;
  if (row.old === row.new) return `${row.label}: đã sửa nội dung`;
  return `${row.label}: ${row.old} → ${row.new}`;
}

const ROLE_NAMES: Record<string, string> = {
  SYSTEM_ADMIN: 'Quản trị hệ thống',
  OWNER: 'Chủ sở hữu trung tâm',
  DIRECTOR: 'Giám đốc trung tâm',
  TRAINING_DIRECTOR: 'Phó Giám đốc trung tâm',
  DOCUMENT_STAFF: 'Bộ phận hồ sơ',
  ACCOUNTANT: 'Phòng Kế hoạch – Tài chính',
  ADMIN_STAFF: 'Hành chính – CSKH',
  TECHNICIAN: 'Quản lý xe tập lái',
  TEACHER_LEADER: 'Bộ phận giáo viên',
  INVESTOR: 'Đối tác xe hợp đồng',
  TEACHER: 'Giáo viên',
  STUDENT: 'Học viên',
  BOARD_CHAIRMAN: 'Chủ tịch Hội đồng trường',
  BOARD_MEMBER: 'Thành viên Hội đồng trường',
  PRINCIPAL: 'Hiệu trưởng',
  VICE_PRINCIPAL: 'Phó Hiệu trưởng',
  ACADEMIC_DEPARTMENT: 'Phòng Đào tạo',
  INSPECTION_STAFF: 'Phòng Thanh tra',
  ADMISSIONS_STAFF: 'Bộ phận tuyển sinh',
  EXAM_STAFF: 'Bộ phận thi và sát hạch',
};

/** Tên vai trò tiếng Việt; mã lạ hiện đúng mã. */
export function roleLabel(role?: string | null): string {
  const key = (role ?? '').trim().toUpperCase();
  if (!key) return '';
  return ROLE_NAMES[key] ?? key;
}

const SOURCE_LABELS: Record<string, string> = {
  manual: 'Nhập tay',
  import: 'Tệp',
  api: 'Tự động',
  public: 'Trang công khai',
  system: 'Hệ thống',
};

/** Nguồn thay đổi: nhập tay / tệp / tự động…; không rõ thì bỏ trống. */
export function sourceLabel(source?: string | null): string {
  const key = (source ?? '').trim().toLowerCase();
  return key ? (SOURCE_LABELS[key] ?? key) : '';
}

/** Loại dòng nhật ký dữ liệu / sự kiện. */
export function kindLabel(kind?: string | null): string {
  return kind === 'EVENT' ? 'Sự kiện' : kind === 'DATA' ? 'Thay đổi dữ liệu' : '';
}

function vnParts(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return {
    day: get('day'),
    month: get('month'),
    year: get('year'),
    hour: get('hour'),
    minute: get('minute'),
  };
}

/** Giờ Việt Nam "14:20 22/12/2026"; giá trị hỏng giữ nguyên chữ gốc. */
export function formatVietnamDateTime(value?: string | null): string {
  if (!value) return '—';
  const p = vnParts(value);
  return p ? `${p.hour}:${p.minute} ${p.day}/${p.month}/${p.year}` : value;
}

/** Ngày Việt Nam "22/12/2026". */
export function formatVietnamDate(value?: string | null): string {
  if (!value) return '—';
  const p = vnParts(value);
  return p ? `${p.day}/${p.month}/${p.year}` : value;
}
