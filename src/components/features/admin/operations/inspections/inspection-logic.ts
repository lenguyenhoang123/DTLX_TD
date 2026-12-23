import type { InspectionTransitionRequest, Vehicle } from '@/api/models';
import { toApiError } from '@/lib/api-error';
import { getErrorMessage } from '@/utils/error';
import { fmtVnDate, OWNERSHIP_LABELS } from '../../vehicles/vehicle-meta';

/** Chế độ xem danh sách xét xe. */
export type InspectionMode = 'queue' | 'all' | 'expired' | 'soon';

/**
 * Tham số API cho chế độ xem. Luôn gửi `inspection_days` để máy chủ trả
 * kèm 5 ô đếm theo bước (đếm trên toàn phạm vi quyền, không theo trang).
 */
export function inspectionModeParams(
  mode: InspectionMode,
  warnDays: number,
): Record<string, unknown> {
  const base = { inspection_days: warnDays };
  switch (mode) {
    case 'all':
      return { ...base, all_vehicles: true };
    case 'expired':
      return { ...base, permit_expiry: 'expired' };
    case 'soon':
      return { ...base, permit_expiry: 'soon', permit_days: warnDays };
    default:
      return base;
  }
}

/**
 * Một lần đổi bước ngay trên dòng: hiện giá trị mới trước (lạc quan), máy
 * chủ từ chối thì TRẢ LẠI giá trị cũ qua onRevert.
 */
export async function performStepChange(args: {
  vehicleId: string;
  next: number;
  save: (id: string, body: InspectionTransitionRequest) => Promise<unknown>;
  onOptimistic: (next: number) => void;
  onRevert: () => void;
  onSaved?: (next: number) => void;
}): Promise<{ ok: true } | { ok: false; error: unknown }> {
  args.onOptimistic(args.next);
  try {
    await args.save(args.vehicleId, { step: args.next });
    args.onSaved?.(args.next);
    return { ok: true };
  } catch (error) {
    args.onRevert();
    return { ok: false, error };
  }
}

/** Dữ liệu lưu giấy phép mới; thiếu số hoặc hạn thì chưa lưu được. */
export function permitSaveBody(
  permitNo: string,
  expiresAt: string,
): InspectionTransitionRequest | null {
  const no = permitNo.trim();
  if (!no || !expiresAt) return null;
  return { step: 4, permit_no: no, permit_expires_at: expiresAt };
}

/**
 * Việc gửi khi bấm ở hộp giấy phép mới: "Để sau" KHÔNG gọi API (bước 4 đã
 * lưu trước đó); "Lưu" gửi kèm số/hạn mới.
 */
export function permitRequest(
  vehicleId: string,
  action: 'later' | 'save',
  draft: { permitNo: string; expiresAt: string },
): { id: string; body: InspectionTransitionRequest } | null {
  if (action === 'later' || !vehicleId) return null;
  const body = permitSaveBody(draft.permitNo, draft.expiresAt);
  return body ? { id: vehicleId, body } : null;
}

const STEP_MESSAGE_VI: [RegExp, string][] = [
  [/^step is required/i, 'Chưa chọn bước xét xe.'],
  [/^step must be between/i, 'Bước xét xe không hợp lệ.'],
  [/^step \d+ is reserved/i, 'Bước này chưa có nghiệp vụ nên không chọn được.'],
  [/^Vehicle not found$/i, 'Không tìm thấy xe.'],
];

/** Lời báo tiếng Việt cho lỗi đổi bước; '' khi hộp xung đột chung đã báo. */
export function stepErrorMessage(error: unknown): string {
  const err = toApiError(error);
  const raw = (err.message ?? '').trim();
  for (const [pattern, vi] of STEP_MESSAGE_VI) {
    if (pattern.test(raw)) return vi;
  }
  const msg = getErrorMessage(error);
  if (msg) return msg;
  return err.code === 'VERSION_CONFLICT'
    ? ''
    : 'Không đổi được bước xét xe. Vui lòng thử lại.';
}

/** Hiệu xe lưu trong compliance.brand (rỗng khi chưa cấu hình). */
export function brandOf(v: Vehicle): string {
  const b = v.compliance?.brand;
  return typeof b === 'string' ? b.trim() : '';
}

/** Tên nhà đầu tư sở hữu xe; '—' khi xe không gắn NĐT. */
export function investorOf(v: Vehicle): string {
  const joined = [v.investor_code, v.investor_name].filter(Boolean).join(' · ');
  if (joined) return joined;
  return '—';
}

/** Cột sao chép danh sách xe đủ hồ sơ (mẫu HTML dòng 1697). */
export const REGISTRATION_COPY_HEADERS = [
  'Biển số',
  'Hiệu xe',
  'Hạng',
  'Nguồn gốc',
  'Nhà đầu tư',
  'Hạn đăng kiểm',
  'Hạn bảo hiểm',
] as const;

export function registrationCopyRows(vehicles: Vehicle[]): string[][] {
  return vehicles.map((v) => [
    v.plate_number ?? '',
    brandOf(v) || '—',
    v.license_class ?? '',
    v.ownership_type ? (OWNERSHIP_LABELS[v.ownership_type] ?? v.ownership_type) : '',
    investorOf(v),
    fmtVnDate(v.inspection_expires_at),
    fmtVnDate(v.insurance_expires_at),
  ]);
}
