import type { ProgressView } from '@/api/models';

export interface ProgressItem {
  key: string;
  label: string;
  actual: number;
  required: number;
  unit: string;
}

const ITEMS = [
  ['theory', 'Lý thuyết trực tuyến', 'giờ'],
  ['cabin', 'Cabin', 'giờ'],
  ['dat_km', 'DAT – quãng đường', 'km'],
  ['dat_night', 'DAT – giờ ban đêm', 'giờ'],
  ['dat_auto', 'DAT – số tự động', 'giờ'],
] as const;

/** Số đã học trên định mức; nội dung hạng này không yêu cầu thì không liệt kê. */
export function progressItems(view?: ProgressView): ProgressItem[] {
  return ITEMS.flatMap(([key, label, unit]) => {
    const domain = view?.domains?.[key];
    const required = key === 'dat_km' ? domain?.required_km : domain?.required_hours;
    if (!domain || domain.state === 'not_applicable' || !required) return [];
    return [{ key, label, unit, required, actual: (key === 'dat_km' ? domain.actual_km : domain.actual_hours) ?? 0 }];
  });
}

const n = (value: number) => value.toLocaleString('vi-VN');

/** "DAT 320/810 km · đêm 2/4 giờ · số tự động 1/3 giờ · cabin 2/3". */
export function practiceText(view?: ProgressView): string {
  const byKey = new Map(progressItems(view).map((item) => [item.key, item]));
  const part = (key: string, prefix: string, unit = '') => {
    const item = byKey.get(key);
    return item ? `${prefix} ${n(item.actual)}/${n(item.required)}${unit}` : '';
  };
  return [
    part('dat_km', 'DAT', ' km'), part('dat_night', 'đêm', ' giờ'),
    part('dat_auto', 'số tự động', ' giờ'), part('cabin', 'cabin'),
  ].filter(Boolean).join(' · ');
}
