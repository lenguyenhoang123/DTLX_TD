/** Đọc/ghép đơn giá từ setting `fees.schedule` = {"<MÃ>": {name, amount}}. */

export interface UnitPriceEntry {
  code: string;
  label: string;
  amount: number;
}

export type UnitPriceChanges =
  | { ok: true; changed: Record<string, number> }
  | { ok: false; error: string };

const FALLBACK_LABEL = 'Khoản khác';

/** Nhãn hiển thị: không lộ mã; tên trống hoặc tên dạng mã (EXAM_FEE) → "Khoản khác". */
export function unitPriceLabel(name: unknown): string {
  const text = typeof name === 'string' ? name.trim() : '';
  if (!text || text === text.toLocaleUpperCase('vi')) return FALLBACK_LABEL;
  return text;
}

/** Danh sách khoản có thật trong dữ liệu, giữ nguyên thứ tự và không thêm khoản nào. */
export function unitPriceEntries(value: unknown): UnitPriceEntry[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  const entries: UnitPriceEntry[] = [];
  for (const [code, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const item = raw as Record<string, unknown>;
    const amount = Number(item.amount);
    entries.push({
      code,
      label: unitPriceLabel(item.name),
      amount: Number.isFinite(amount) ? amount : 0,
    });
  }
  return entries;
}

/**
 * So bản nháp với giá gốc của ô, kể cả khi lần tải nền đã bỏ ô đó.
 * Ô trống hoặc không phải số nguyên từ 0 trở lên → báo lỗi, không có dữ liệu gửi đi.
 */
export function changedUnitPrices(
  entries: readonly UnitPriceEntry[],
  draft: Readonly<Record<string, string>>,
  originalAmounts: Readonly<Record<string, number>> = {},
): UnitPriceChanges {
  const changed: Record<string, number> = {};
  for (const [code, raw] of Object.entries(draft)) {
    const entry = entries.find((item) => item.code === code);
    const original = Object.hasOwn(originalAmounts, code) ? originalAmounts[code] : entry?.amount;
    if (original === undefined) continue;
    const label = entry?.label ?? FALLBACK_LABEL;
    const text = raw.trim();
    if (!text) return { ok: false, error: `Chưa nhập số tiền cho "${label}".` };
    const amount = Number(text);
    if (amount === original) continue;
    if (!Number.isInteger(amount) || amount < 0) {
      return {
        ok: false,
        error: `Số tiền của "${label}" phải là số nguyên từ 0 trở lên.`,
      };
    }
    changed[code] = amount;
  }
  return { ok: true, changed };
}

/** Mã đã bị đổi ở nơi khác kể từ lúc người dùng bắt đầu sửa ô. */
export function conflictingUnitPrices(
  latest: unknown,
  changed: Readonly<Record<string, number>>,
  originalAmounts: Readonly<Record<string, number>>,
): string[] {
  const value = latest && typeof latest === 'object' && !Array.isArray(latest)
    ? (latest as Record<string, unknown>)
    : {};
  return Object.keys(changed).filter((code) => {
    const item = value[code];
    if (!item || typeof item !== 'object' || Array.isArray(item)) return true;
    const amount = Number((item as Record<string, unknown>).amount);
    return !Number.isFinite(amount) || amount !== originalAmounts[code];
  });
}

/**
 * Ghép amount đã đổi vào bản mới nhất: giữ nguyên mọi mã, tên và trường khác.
 * `missing` là các mã đã bị xoá ở nơi khác nên không thể lưu an toàn.
 */
export function mergeUnitPrices(
  latest: unknown,
  changed: Readonly<Record<string, number>>,
): { value: Record<string, unknown>; missing: string[] } {
  const base: Record<string, unknown> =
    latest && typeof latest === 'object' && !Array.isArray(latest)
      ? { ...(latest as Record<string, unknown>) }
      : {};
  const missing: string[] = [];
  for (const [code, amount] of Object.entries(changed)) {
    const item = base[code];
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      missing.push(code);
      continue;
    }
    base[code] = { ...(item as Record<string, unknown>), amount };
  }
  return { value: base, missing };
}

/** 0.215 → "21,5%"; null khi chưa có dữ liệu (không tự điền mức mặc định). */
export function fmtInsuranceRate(rate: unknown): string | null {
  if (typeof rate !== 'number' || !Number.isFinite(rate)) return null;
  return `${(rate * 100).toFixed(1).replace('.', ',')}%`;
}
