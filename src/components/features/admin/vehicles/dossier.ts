import type { Vehicle } from '@/api/models';
import { daysRemaining } from './vehicle-meta';

const DEFAULT_VEHICLE_CHECKLIST_ITEMS: readonly string[] = [
  'Giấy đăng ký xe và biển số hợp lệ',
  'Giấy chứng nhận kiểm định ATKT & BVMT còn hạn',
  'Bảo hiểm trách nhiệm dân sự bắt buộc còn hạn',
  'Hệ thống phanh phụ bên ghế giáo viên bảo đảm hiệu quả',
  'Biển "TẬP LÁI" và thiết bị DAT hoạt động đúng quy chuẩn',
];

/** Bốn giấy tờ chủ xe nộp, khớp mã ô giấy tờ của hồ sơ xe (VEHICLE_DOC_SLOTS). */
export const submissions = [
  { slot: 'dang_kiem', key: DEFAULT_VEHICLE_CHECKLIST_ITEMS[1], label: 'Phiếu đăng kiểm mới' },
  { slot: 'bao_hiem', key: DEFAULT_VEHICLE_CHECKLIST_ITEMS[2], label: 'Bảo hiểm còn hạn' },
  { slot: 'dang_ky_xe', key: DEFAULT_VEHICLE_CHECKLIST_ITEMS[0], label: 'Giấy đăng ký xe' },
  { slot: 'hop_dong_thue', key: 'Hợp đồng thuê xe', label: 'Hợp đồng thuê xe' },
];

/** Map checklist đã lưu trong compliance.dossier_checklist (không trộn mặc định). */
export function savedChecklist(vehicle: Vehicle): Record<string, boolean> {
  const raw = vehicle.compliance?.dossier_checklist;
  return raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as Record<string, boolean>)
    : {};
}

/** Còn hạn; chưa nhập ngày thì KHÔNG coi là còn hạn. */
function stillValid(date?: string | null): boolean {
  const left = daysRemaining(date);
  return left !== null && left >= 0;
}

/** Điều kiện hạn giấy tờ của từng mục: còn hạn thì mới tích được. */
function autoSubmitted(vehicle: Vehicle, slot: string): boolean {
  switch (slot) {
    case 'dang_kiem':
      return stillValid(vehicle.inspection_expires_at);
    case 'bao_hiem':
      return stillValid(vehicle.insurance_expires_at);
    case 'dang_ky_xe':
      return true;
    case 'hop_dong_thue':
      return stillValid(vehicle.rental_expires_at);
    default:
      return false;
  }
}

function hasFile(vehicle: Vehicle, slot: string): boolean {
  const doc = vehicle.documents?.[slot];
  return Boolean(doc?.file_key || doc?.files?.length);
}

export interface OwnerSubmission {
  slot: string;
  key: string;
  label: string;
  /** Hạn giấy tờ còn hợp lệ (điều kiện để tích). */
  auto: boolean;
  /** Giá trị đã lưu; undefined = chưa ai bấm. */
  saved?: boolean;
  /** Đã có ảnh/tệp trong hồ sơ xe. */
  hasFile: boolean;
}

/**
 * Bốn giấy tờ chủ xe nộp hiển thị trên dòng xét xe: đọc thẳng hồ sơ xe
 * hiện có (hạn giấy tờ + dossier_checklist + documents), không tạo nguồn
 * thứ hai. Xe không thuê thì không đòi hợp đồng thuê.
 */
export function ownerSubmissions(vehicle: Vehicle): OwnerSubmission[] {
  const saved = savedChecklist(vehicle);
  return submissions
    .filter((s) => s.slot !== 'hop_dong_thue' || vehicle.ownership_type === 'RENTED')
    .map((s) => ({
      ...s,
      auto: autoSubmitted(vehicle, s.slot),
      saved: saved[s.key],
      hasFile: hasFile(vehicle, s.slot),
    }));
}

export function dossier(vehicle: Vehicle) {
  const rental = submissions[3].key;
  const required = [...DEFAULT_VEHICLE_CHECKLIST_ITEMS];
  if (vehicle.ownership_type === 'RENTED') required.push(rental);
  const saved = savedChecklist(vehicle);
  const checklist: Record<string, boolean> = {
    ...Object.fromEntries(required.map((k) => [k, false])),
    ...saved,
  };
  if (vehicle.ownership_type !== 'RENTED') delete checklist[rental];
  return { checklist, defaultSet: new Set(required) };
}
