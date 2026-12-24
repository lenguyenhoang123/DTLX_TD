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
 * So bản nháp với dữ liệu đang hiện: chỉ trả amount của khoản đã đổi.
 * Ô trống hoặc không phải số nguyên từ 0 trở lên → báo lỗi, không có dữ liệu gửi đi.
 */
export function changedUnitPrices(
  entries: readonly UnitPriceEntry[],
  draft: Readonly<Record<string, string>>,
): UnitPriceChanges {
  const changed: Record<string, number> = {};
  for (const entry of entries) {
    const raw = draft[entry.code];
    if (raw === undefined) continue;
    const text = raw.trim();
    if (text === String(entry.amount)) continue;
    if (!text) return { ok: false, error: `Chưa nhập số tiền cho "${entry.label}".` };
    const amount = Number(text);
    if (!Number.isInteger(amount) || amount < 0) {
      return {
        ok: false,
        error: `Số tiền của "${entry.label}" phải là số nguyên từ 0 trở lên.`,
      };
    }
    changed[entry.code] = amount;
  }
  return { ok: true, changed };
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
