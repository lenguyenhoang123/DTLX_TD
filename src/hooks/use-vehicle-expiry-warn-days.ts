import { useMemo } from 'react';
import { useGetSetting } from '@/api/endpoints/settings/settings';

/** Ngưỡng mặc định (ngày) khi alerts.config chưa cấu hình hoặc không đọc được. */
export const DEFAULT_VEHICLE_EXPIRY_WARN_DAYS = 30;

/** Đọc vehicle_expiry_warn_days; thiếu/không hợp lệ → 30. */
export function parseVehicleExpiryWarnDays(raw: unknown): number {
  const n =
    typeof raw === 'number'
      ? raw
      : typeof raw === 'string' && raw.trim() !== ''
        ? Number(raw)
        : NaN;
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : DEFAULT_VEHICLE_EXPIRY_WARN_DAYS;
}

/**
 * Ngưỡng cảnh báo hạn giấy tờ xe (ngày) theo Cài đặt → alerts.config.
 * Khoá chưa cấu hình trả 404: coi là 30 ngày và không thử lại
 * (`retry: false`) để trang không phải chờ. `ready` báo đã có kết quả
 * (thành công hoặc lỗi) để trang chờ ngưỡng trước khi gọi danh sách.
 */
export function useVehicleExpiryWarnDays(): { days: number; ready: boolean } {
  const q = useGetSetting('alerts.config', {
    query: { retry: false, staleTime: 5 * 60_000 },
  });
  const raw = q.data?.data?.value?.vehicle_expiry_warn_days;
  const days = useMemo(() => parseVehicleExpiryWarnDays(raw), [raw]);
  return { days, ready: !q.isPending };
}
