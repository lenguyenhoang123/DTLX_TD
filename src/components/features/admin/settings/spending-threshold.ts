import type { JsonMap } from './settings-meta';

/**
 * Máy chủ lưu mức TỐI ĐA được tự duyệt (số tiền <= mức). Mẫu hỏi "từ mức này phải
 * trình": hai cách ghi lệch nhau đúng 1 đồng.
 */
export function thresholdText(limits: JsonMap, role: string): string {
  const limit = limits[role];
  return typeof limit === 'number' ? String(limit + 1) : '';
}

const parse = (text: string) => (/^\d+$/.test(text.trim()) && Number(text) >= 1 ? Number(text) : null);

export function buildLimits(
  limits: JsonMap,
  { director, top }: { director: string; top: string },
  others: Readonly<Record<string, string>>,
  topRole: 'PRINCIPAL' | 'OWNER',
): { value: JsonMap } | { error: string } {
  const value: JsonMap = { ...limits };
  // Khoản kế toán lập dưới mức này không phải chờ; từ mức này Giám đốc duyệt.
  // Từ mức thứ hai thì quá hạn mức Giám đốc nên lên cấp trên.
  for (const [role, text] of [['ACCOUNTANT', director], ['DIRECTOR', top]] as const) {
    if (!text.trim()) {
      delete value[role];
      continue;
    }
    const amount = parse(text);
    if (amount == null) return { error: 'Mức duyệt phải là số nguyên từ 1 đồng trở lên.' };
    value[role] = amount - 1;
  }
  for (const [role, text] of Object.entries(others)) {
    if (!/^\d+$/.test(text.trim())) return { error: 'Hạn mức phải là số nguyên từ 0 trở lên.' };
    value[role] = Number(text);
  }
  const [low, mid, high] = [value.ACCOUNTANT, value.DIRECTOR, value[topRole]].map((v) => (typeof v === 'number' ? v : null));
  if (low != null && mid != null && low > mid)
    return { error: 'Mức cần Giám đốc duyệt không được cao hơn mức phải trình cấp trên.' };
  if (mid != null && high != null && mid > high)
    return { error: 'Mức phải trình cấp trên đang cao hơn hạn mức tự duyệt của cấp đó.' };
  if (!Object.keys(value).length) return { error: 'Cần nhập ít nhất một mức duyệt.' };
  return { value };
}
