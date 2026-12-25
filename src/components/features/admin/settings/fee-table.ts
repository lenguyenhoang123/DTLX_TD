import type { JsonMap } from './settings-meta';
import { unitPriceLabel } from '@/components/features/admin/finance/budgets/unit-prices';

export const COMBOS = ['L', 'H', 'D', 'L+H', 'L+D', 'H+D', 'L+H+D'] as const;
export const comboLabel = (combo: string) => combo.replace('D', 'Đ');

export const MAIN_FEES = [
  { key: 'FIRST', label: 'Lệ phí sát hạch lần đầu' },
  { key: 'GRADUATION', label: 'Phí tốt nghiệp' },
  { key: 'TRANSFER', label: 'Phí chuyển tiếp' },
  { key: 'YARD', label: 'Tập sân sát hạch / giờ' },
] as const;

export const COMBO_FEES = [
  { key: 'RETAKE', label: 'Phí thi lại' },
  { key: 'SUPPLEMENT', label: 'Thi lại bổ sung' },
  { key: 'ABSENT', label: 'Lệ phí vắng thi' },
] as const;

export const SLIP_FEES = [
  { key: 'HOCPHI', label: 'Học phí nộp trung tâm' },
  { key: 'THUE', label: 'Tạm ứng thuế TNDN (giữ hộ)' },
  { key: 'HOSO', label: 'Phí hồ sơ' },
  { key: 'NHAPLIEU', label: 'Nhập liệu' },
  { key: 'VIET', label: 'Viết hồ sơ' },
  { key: 'HINH', label: 'Hình' },
] as const;

/** Mã mặc định của giờ tập sân khi exam.config chưa trỏ mã nào. */
export const YARD_CODE = 'YARD_HOUR';

const SLIP_CODE = /^PHIEU_(HOCPHI|THUE|HOSO|NHAPLIEU|VIET|HINH)_(.+)$/;

export const slipCode = (fee: string, cls: string) => `PHIEU_${fee}_${cls.trim().toUpperCase()}`;

/** Hạng đã có biểu phí phiếu nộp trong dữ liệu. */
export const configuredSlipClasses = (schedule: JsonMap): string[] => [
  ...new Set(Object.keys(schedule).flatMap((code) => SLIP_CODE.exec(code)?.[2] ?? [])),
];

export type FeeCell = { key: string; code: string; name: string };

/** Ô trên form → mã phí máy chủ đang tra; mã đã trỏ riêng trong exam.config được giữ. */
export function feeCells(schedule: JsonMap, feeCodes: JsonMap, classes: readonly string[]): FeeCell[] {
  const mapped = (purpose: string) => {
    const code = feeCodes[purpose];
    return typeof code === 'string' && code ? [code] : [];
  };
  const pick = (candidates: string[], fallback: string) => candidates.find((c) => c in schedule) ?? fallback;
  const full = 'L+H+D';
  const codeOfMain: Record<(typeof MAIN_FEES)[number]['key'], string> = {
    FIRST: pick([...mapped(`exam_${full}`), `EXAM_${full}`], 'EXAM_FEE'),
    GRADUATION: pick(mapped('graduation'), 'GRADUATION_FEE'),
    TRANSFER: 'EXAM_TRANSFER_FEE',
    YARD: mapped('yard')[0] ?? YARD_CODE,
  };
  const comboCode = (kind: string, combo: string) => {
    const own = `EXAM_${kind}_${combo}`;
    if (kind !== 'RETAKE') return own;
    return pick(
      [...mapped(`retake_${combo}`), own, ...(combo === full ? [] : [...mapped(`exam_${combo}`), `EXAM_${combo}`])],
      own,
    );
  };
  return [
    ...MAIN_FEES.map(({ key, label }) => ({ key, code: codeOfMain[key], name: label })),
    ...COMBO_FEES.flatMap(({ key, label }) =>
      COMBOS.map((combo) => ({
        key: `${key}:${combo}`, code: comboCode(key, combo), name: `${label} ${comboLabel(combo)}`,
      }))),
    ...classes.flatMap((cls) =>
      SLIP_FEES.map(({ key, label }) => ({
        key: `${key}:${cls}`, code: slipCode(key, cls), name: `${label} – hạng ${cls}`,
      }))),
  ];
}

const amountOf = (raw: unknown): string => {
  const amount = raw && typeof raw === 'object' ? (raw as JsonMap).amount : raw;
  return typeof amount === 'number' ? String(amount) : '';
};

export const readFees = (schedule: JsonMap, cells: readonly FeeCell[]): Record<string, string> =>
  Object.fromEntries(cells.map(({ key, code }) => [key, amountOf(schedule[code])]));

export type OtherFee = { code: string; name: string; amount: string };

/** Khoản không thuộc các bảng trên form. */
export function otherFees(schedule: JsonMap, cells: readonly FeeCell[]): OtherFee[] {
  const shown = new Set(cells.map((c) => c.code));
  return Object.entries(schedule)
    .filter(([code]) => !shown.has(code))
    .map(([code, raw]) => ({ code, name: unitPriceLabel((raw as JsonMap | null)?.name), amount: amountOf(raw) }));
}

const validAmount = (text: string) => /^\d+$/.test(text) && Number.isSafeInteger(Number(text));

/** Ghép lại biểu phí: ô trống thì bỏ mã, không tự ghi 0; mã và trường lạ giữ nguyên. */
export function buildFees(
  schedule: JsonMap,
  cells: readonly FeeCell[],
  draft: Readonly<Record<string, string>>,
  others: readonly OtherFee[],
): { value: JsonMap } | { error: string } {
  const value: JsonMap = { ...schedule };
  const item = (code: string) => {
    const raw = schedule[code];
    return raw && typeof raw === 'object' ? (raw as JsonMap) : {};
  };
  for (const { key, code, name } of cells) {
    const text = draft[key]?.trim();
    if (text === undefined || text === amountOf(schedule[code])) continue;
    if (!text) delete value[code];
    else if (!validAmount(text)) return { error: `Số tiền của "${name}" phải là số nguyên từ 0 trở lên.` };
    else value[code] = { ...item(code), name: item(code).name || name, amount: Number(text) };
  }
  const before = otherFees(schedule, cells);
  for (const { code } of before) if (!others.some((o) => o.code === code)) delete value[code];
  for (const other of others) {
    const old = before.find((o) => o.code === other.code);
    if (old && old.name === other.name && old.amount === other.amount) continue;
    if (!other.name.trim()) return { error: 'Tên khoản phí không được để trống.' };
    if (!validAmount(other.amount.trim())) return { error: `Số tiền của "${other.name}" phải là số nguyên từ 0 trở lên.` };
    value[other.code] = {
      ...item(other.code),
      name: old && old.name === other.name ? (item(other.code).name ?? other.name) : other.name.trim(),
      amount: Number(other.amount),
    };
  }
  return Object.keys(value).length ? { value } : { error: 'Cần ít nhất một khoản phí.' };
}

/** Mã cho khoản tự thêm: không trùng mã đang có. */
export function newFeeCode(taken: readonly string[]): string {
  let i = 1;
  while (taken.includes(`KHOAN_KHAC_${i}`)) i++;
  return `KHOAN_KHAC_${i}`;
}
