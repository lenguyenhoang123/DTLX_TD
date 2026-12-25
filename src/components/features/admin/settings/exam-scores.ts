import type { JsonMap } from './settings-meta';

export type ExamPart = {
  code: string;
  label: string;
  fee_code: string;
  max_score?: number;
  pass_score?: number;
};
type Catalog = Record<string, ExamPart[]>;

const GRADUATION = 'GRADUATION';
const OFFICIAL = 'OFFICIAL_EXAM';
/** Mốc áp dụng điểm lý thuyết mới (Thông tư 108/2026/TT-BCA). */
export const NEW_THEORY_DATE = '2027-03-01';

const PARTS: Record<string, ExamPart> = {
  LT: { code: 'LT', label: 'Lý thuyết', fee_code: 'L' },
  MP: { code: 'MP', label: 'Mô phỏng', fee_code: 'MP' },
  SH: { code: 'SH', label: 'Sa hình', fee_code: 'H' },
  CC: { code: 'CC', label: 'Chữ chi', fee_code: 'CC' },
  DT: { code: 'DT', label: 'Đường trường', fee_code: 'D' },
  TH: { code: 'TH', label: 'Thực hành', fee_code: 'H' },
};
const ORDER = ['LT', 'MP', 'SH', 'CC', 'DT'];

/** Điểm chung cho mọi hạng ô tô, đúng bốn ô của mẫu. */
export const SHARED_SCORES = [
  { key: 'MP', label: 'Mô phỏng (tốt nghiệp, TT 17/2026)', hint: '10/5', types: [GRADUATION] },
  { key: 'CC', label: 'Tiến lùi chữ chi (tốt nghiệp)', hint: '10/5', types: [GRADUATION] },
  { key: 'SH', label: 'Sa hình', hint: '100/80', types: [GRADUATION, OFFICIAL] },
  { key: 'DT', label: 'Đường trường', hint: '100/80', types: [GRADUATION, OFFICIAL] },
] as const;

export const isMotorcycle = (cls: string) => /^A[1-4]?$/.test(cls.trim().toUpperCase());

const catalogOf = (value: unknown): Catalog => {
  const out: Catalog = {};
  if (value && typeof value === 'object' && !Array.isArray(value))
    for (const [key, parts] of Object.entries(value)) if (Array.isArray(parts)) out[key] = parts as ExamPart[];
  return out;
};

const datedOf = (value: unknown): Record<string, Catalog> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).map(([date, catalog]) => [date, catalogOf(catalog)]))
    : {};

const keyOf = (catalog: Catalog, type: string, cls: string) =>
  Object.keys(catalog).find((k) => k.toUpperCase() === `${type}:${cls.toUpperCase()}`) ?? `${type}:${cls}`;

export const scoreText = (part?: ExamPart) =>
  part?.max_score == null && part?.pass_score == null ? '' : `${part.max_score ?? ''}/${part.pass_score ?? ''}`;

/** "30/27" → điểm tối đa 30, điểm đạt 27. Trống = chưa cấu hình; sai dạng = null. */
export function parseScore(text: string): { max_score?: number; pass_score?: number } | null {
  if (!text.trim()) return {};
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)\s*$/.exec(text);
  if (!m) return null;
  const [max_score, pass_score] = [m[1], m[2]].map((n) => Number(n.replace(',', '.')));
  return pass_score <= max_score ? { max_score, pass_score } : null;
}

/** Các hạng đã có điểm riêng trong dữ liệu. */
export function configuredExamClasses(config: JsonMap): string[] {
  const keys = [catalogOf(config.parts), ...Object.values(datedOf(config.parts_by_date))].flatMap(Object.keys);
  return [...new Set(keys.flatMap((k) => (k.includes(':') ? [k.split(':')[1].toUpperCase()] : [])))];
}

/** Khoá ô: "LT:B", "LT27:B", "MP", "CC", "SH", "DT". */
export function readScores(config: JsonMap, classes: readonly string[]): Record<string, string> {
  const parts = catalogOf(config.parts);
  const next = datedOf(config.parts_by_date)[NEW_THEORY_DATE] ?? {};
  const out: Record<string, string> = {};
  const theory = (catalog: Catalog, cls: string) =>
    [keyOf(catalog, OFFICIAL, cls), OFFICIAL, keyOf(catalog, GRADUATION, cls), GRADUATION]
      .map((k) => scoreText(catalog[k]?.find((p) => p.code === 'LT')))
      .find(Boolean) ?? '';
  for (const cls of classes) {
    out[`LT:${cls}`] = theory(parts, cls);
    out[`LT27:${cls}`] = theory(next, cls);
  }
  for (const { key, types } of SHARED_SCORES)
    out[key] = Object.entries(parts)
      .filter(([k]) => (types as readonly string[]).includes(k.split(':')[0]))
      .map(([, group]) => scoreText(group.find((p) => p.code === key)))
      .find(Boolean) ?? '';
  return out;
}

const setScore = (group: ExamPart[], code: string, text: string, insert = false): ExamPart[] => {
  const score = parseScore(text) ?? {};
  const patch = (part: ExamPart): ExamPart => {
    const rest = { ...part };
    delete rest.max_score;
    delete rest.pass_score;
    return { ...rest, ...score };
  };
  if (group.some((p) => p.code === code)) return group.map((p) => (p.code === code ? patch(p) : p));
  if (!insert || !text.trim()) return group;
  const at = group.findIndex((p) => ORDER.indexOf(p.code) > ORDER.indexOf(code));
  const part = patch(PARTS[code]);
  return at < 0 ? [...group, part] : [...group.slice(0, at), part, ...group.slice(at)];
};

/**
 * Ghi các ô đã đổi vào exam.config, giữ nguyên mọi nhóm, phần thi và trường khác.
 * Trả câu lỗi khi có ô sai dạng "tối đa/đạt".
 */
export function applyScores(
  config: JsonMap,
  classes: readonly string[],
  draft: Readonly<Record<string, string>>,
): { value: JsonMap } | { error: string } {
  const before = readScores(config, classes);
  const changed = Object.entries(draft).filter(([key, text]) => text.trim() !== (before[key] ?? ''));
  const bad = changed.find(([, text]) => !parseScore(text));
  if (bad) return { error: `"${bad[1].trim()}" chưa đúng dạng tối đa/đạt, ví dụ 30/27 (điểm đạt không vượt điểm tối đa).` };
  const value: JsonMap = { ...config, passing_scores: config.passing_scores ?? {}, fee_codes: config.fee_codes ?? {} };
  if (!changed.length) return { value };

  const parts = catalogOf(config.parts);
  const dated = datedOf(config.parts_by_date);
  const now: Record<string, string> = { ...before, ...draft };
  const groupFor = (type: string, cls: string): ExamPart[] => {
    const own = parts[keyOf(parts, type, cls)] ?? parts[type];
    if (own) return own;
    const codes = isMotorcycle(cls) ? ['LT', 'TH'] : type === GRADUATION ? ORDER : ['LT', 'SH', 'DT'];
    return codes
      .filter((code) => code !== 'CC' || !!now.CC?.trim())
      .map((code) => ({ ...PARTS[code], ...(code === 'LT' || code === 'TH' ? {} : parseScore(now[code] ?? '')) }));
  };

  for (const { key, types } of SHARED_SCORES) {
    const hit = changed.find(([k]) => k === key);
    if (!hit) continue;
    for (const type of types) {
      for (const cls of classes) if (!isMotorcycle(cls)) parts[keyOf(parts, type, cls)] = groupFor(type, cls);
      for (const catalog of [parts, ...Object.values(dated)])
        for (const [k, group] of Object.entries(catalog)) {
          const [t, cls = ''] = k.split(':');
          if (t === type) catalog[k] = setScore(group, key, hit[1], !isMotorcycle(cls));
        }
    }
  }
  for (const [key, text] of changed) {
    const [kind, cls] = key.split(':');
    if (kind === 'LT')
      for (const type of [OFFICIAL, GRADUATION])
        parts[keyOf(parts, type, cls)] = setScore(groupFor(type, cls), 'LT', text, true);
  }
  for (const [key, text] of changed) {
    const [kind, cls] = key.split(':');
    if (kind !== 'LT27') continue;
    const catalog = (dated[NEW_THEORY_DATE] ??= {});
    const at = keyOf(catalog, OFFICIAL, cls);
    if (text.trim()) catalog[at] = setScore(catalog[at] ?? groupFor(OFFICIAL, cls), 'LT', text, true);
    else delete catalog[at];
    if (!Object.keys(catalog).length) delete dated[NEW_THEORY_DATE];
  }
  value.parts = parts;
  if (Object.keys(dated).length) value.parts_by_date = dated;
  else delete value.parts_by_date;
  return { value };
}
