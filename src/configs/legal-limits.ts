/** BE mới là nơi quyết định giới hạn pháp lý; các hàm này chỉ nhắc trên form. */
function normalizePart(value: string): string {
  const code = value.trim().toUpperCase();
  if (/^(B1|B11|B\.0[1-5]|B01|BSTĐ|BTĐ|B TỰ ĐỘNG)$/.test(code)) return 'B TỰ ĐỘNG';
  if (code === 'B2') return 'B';
  if (code === 'CM') return 'C';
  if (code === 'DM') return 'D';
  return code;
}

function normalizeLegalClass(raw: string): string {
  return raw.split('-').map(normalizePart).join('-');
}

function upgradeTarget(code: string): string | undefined {
  const separator = code.indexOf('-');
  if (separator > 0 && separator < code.length - 1) return code.slice(separator + 1);
  return undefined;
}

export function learnersPerVehicleLimit(cls: string): number | undefined {
  const normalized = normalizeLegalClass(cls);
  const code = upgradeTarget(normalized) ?? normalized;
  if (['B', 'B TỰ ĐỘNG', 'BE'].includes(code)) return 5;
  if (['C1', 'C', 'C1E', 'CE'].includes(code)) return 8;
  if (['D1', 'D2', 'D', 'D1E', 'D2E', 'DE'].includes(code)) return 10;
  return undefined;
}

export function courseDurationLimit(cls: string): number | undefined {
  const code = normalizeLegalClass(cls);
  if (upgradeTarget(code)) return 60;
  if (code === 'A1' || code === 'A') return 10;
  if (['B', 'B TỰ ĐỘNG', 'C1'].includes(code)) return 90;
  return undefined;
}
