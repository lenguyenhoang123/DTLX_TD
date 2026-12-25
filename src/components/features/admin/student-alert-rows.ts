import type { AlertItem, StudentAlertsGroups } from '@/api/models';

/** Cảnh báo học viên trong một bảng: đúng loại đang chọn, Gấp đứng trên Chú ý. */
export function studentAlertRows(groups: StudentAlertsGroups | undefined, kind: string): { kind: string; item: AlertItem }[] {
  return Object.entries(groups ?? {})
    .filter(([key]) => !kind || key === kind)
    .flatMap(([key, items]) => (items ?? []).map((item) => ({ kind: key, item })))
    .sort((a, b) => Number(b.item.severity === 'GAP') - Number(a.item.severity === 'GAP'));
}
