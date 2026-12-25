

export const panel = 'rounded-lg border bg-card p-4 sm:p-5';

export type SessionType = 'GRADUATION' | 'OFFICIAL_EXAM';

export const SESSION_STATUS: Record<string, string> = {
  PLANNED: 'Dự kiến',
  OPEN: 'Đang mở',
  CONFIRMED: 'Đã chốt',
  CANCELLED: 'Đã huỷ',
};

export const SESSION_TONE: Record<string, 'good' | 'warn' | 'bad' | 'muted'> = {
  PLANNED: 'muted',
  OPEN: 'good',
  CONFIRMED: 'warn',
  CANCELLED: 'muted',
};

export const RESULT_LABELS: Record<string, string> = {
  PASS: 'Đạt',
  FAIL: 'Không đạt',
  ABSENT: 'Vắng thi',
};

export const RESULT_TONE: Record<string, 'good' | 'bad' | 'warn' | 'muted'> = {
  PASS: 'good',
  FAIL: 'bad',
  ABSENT: 'warn',
};

export const PART_RESULT_LABELS: Record<string, string> = {
  PASS: 'Đạt',
  FAIL: 'Không đạt',
  ABSENT: 'Vắng',
  NOT_TAKEN: 'Chưa thi',
};

const PART_LABELS: Record<string, string> = {
  LT: 'Lý thuyết',
  SH: 'Sa hình',
  DT: 'Đường trường',
  MP: 'Mô phỏng',
  TH: 'Thực hành',
  CC: 'Chữ chi',
};

export const ELIGIBILITY_LABELS: Record<string, string> = {
  ELIGIBLE: 'Đủ điều kiện',
  INELIGIBLE: 'Chưa đủ điều kiện',
  UNDETERMINED: 'Chưa xác định',
};

export const ELIGIBILITY_TONE: Record<string, 'good' | 'bad' | 'warn' | 'muted'> = {
  ELIGIBLE: 'good',
  INELIGIBLE: 'bad',
  UNDETERMINED: 'warn',
};

export const IDENTITY_STATUS_LABELS: Record<string, string> = {
  UNVERIFIED: 'Chưa xác thực',
  VERIFIED: 'Đã xác thực',
  FAILED: 'Chưa xác thực được',
};

export function identityStatusLabel(status?: string): string {
  return IDENTITY_STATUS_LABELS[status ?? 'UNVERIFIED'] ?? 'Chưa xác thực';
}

export function identityStatusTone(
  status?: string,
  identityRequired = false,
): 'good' | 'bad' | 'warn' | 'muted' {
  if (status === 'VERIFIED') return 'good';
  if (status === 'FAILED') return 'bad';
  return identityRequired ? 'warn' : 'muted';
}

export function identityReminderText(identityRequired?: boolean, count?: number): string | null {
  if (!identityRequired || !count) return null;
  return `Từ 01/01/2027 thí sinh phải được nhận diện bằng thiết bị định danh. Còn ${count} người chưa xác thực.`;
}

export function partLabel(code: string): string {
  return PART_LABELS[code] ?? code;
}

export function parseParts(csv?: string): string[] {
  return (csv ?? '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * View-model của rule_snapshot pin trên thí sinh (V5.3):
 * {rule_version_id, rule_version_code, effective_from, legal_ref?,
 *  payload{parts[{code,max_score?,pass_score?}], passing_scores,
 *  retention, not_applicable}}.
 */
export interface RuleSnapshotView {
  versionCode?: string;
  versionId?: string;
  effectiveFrom?: string;
  legalRef?: string;
  /** Thứ tự phần thi theo catalog của quy tắc (payload.parts). */
  partOrder: string[];
  maxScore: Record<string, number>;
  passScore: Record<string, number>;
  notApplicable: string[];
  retentionMonths?: number;
}

// ---------------- GD-13 / YC-38: Kỳ sát hạch ----------------

export type SessionTabKey = 'list' | 'fees' | 'results' | 'retakes' | 'imports' | 'history';

export interface SessionTab {
  key: SessionTabKey;
  label: string;
}

/**
 * Tab đúng mẫu vSathach cho kỳ sát hạch: Thí sinh · Công nợ · Kết quả ·
 * Danh sách thi lại. Kỳ xét tốt nghiệp giữ bố cục cũ (không có thi lại,
 * không có số báo danh).
 */
export function sessionTabs(isGrad: boolean, canImport = true): SessionTab[] {
  if (isGrad) {
    return [
      { key: 'list', label: 'Học viên' },
      { key: 'fees', label: 'Lệ phí' },
      ...(canImport ? [{ key: 'imports' as const, label: 'Import' }] : []),
      { key: 'history', label: 'Lịch sử' },
    ];
  }
  return [
    { key: 'list', label: 'Thí sinh' },
    { key: 'fees', label: 'Công nợ' },
    { key: 'results', label: 'Kết quả' },
    { key: 'retakes', label: 'Danh sách thi lại' },
    { key: 'history', label: 'Lịch sử' },
  ];
}

/** Cột bảng thí sinh theo mẫu vSathach (thêm Hạng, GV/NĐT, Cảnh báo). */
export function candidateColumns(isGrad: boolean): string[] {
  return isGrad
    ? [
        'Học viên',
        'Khoá',
        'Điều kiện',
        'Hạng',
        'Nội dung',
        'GV / nhà đầu tư',
        'Cảnh báo',
        'Lệ phí',
        'Kết quả',
        'Thao tác',
      ]
    : [
        'SBD',
        'Học viên',
        'Khoá',
        'Hạng',
        'Nội dung',
        'GV / nhà đầu tư',
        'Cảnh báo',
        'Lệ phí',
        'Định danh',
        'Kết quả',
        'Thao tác',
      ];
}

export type PartOutcome = { result?: string };
export type PartOutcomeMap = Record<string, PartOutcome | undefined>;

/**
 * Xếp phần thi theo thứ tự catalog của quy tắc đã pin (BE
 * partOrderFor → validatePartSequence): exam_parts chỉ là danh sách
 * đăng ký, không đảm bảo thứ tự thi. Phần không có trong catalog giữ
 * nguyên thứ tự khai báo, ở cuối. Không có catalog → giữ nguyên.
 */
export function orderParts(parts: string[], catalog?: string[]): string[] {
  if (!catalog?.length) return parts;
  const declared = new Set(parts);
  const known = new Set(catalog);
  return [
    ...catalog.filter((p) => declared.has(p)),
    ...parts.filter((p) => !known.has(p)),
  ];
}

/**
 * Thi tuần tự (BC-05.2, mẫu vSathach): chỉ được nhập phần sau khi các
 * phần trước đã đạt hoặc còn bảo lưu. Trả lý do khoá ('' = được nhập) —
 * cùng quy tắc với validatePartSequence phía BE; parts phải theo thứ tự
 * catalog (dùng orderParts) chứ không phải thứ tự chuỗi exam_parts.
 */
export function partLockReason(
  parts: string[],
  scores: PartOutcomeMap,
  retained: PartOutcomeMap,
  part: string,
): string {
  const idx = parts.indexOf(part);
  if (idx <= 0) return '';
  for (let i = 0; i < idx; i++) {
    const prev = parts[i];
    if (retained[prev]?.result === 'PASS') continue;
    if (scores[prev]?.result === 'PASS') continue;
    return `Chưa đạt ${partLabel(prev)} nên chưa được nhập ${partLabel(part)}.`;
  }
  return '';
}

export interface CandidateWarning {
  key: string;
  tone: 'warn' | 'bad' | 'muted';
  label: string;
  title?: string;
}

export interface CandidateWarningInput {
  sbd?: string;
  result_status?: string;
  fee_amount?: number;
  fee_paid?: number;
  eligibility?: { status?: string; reasons?: string[] };
}

/** Cảnh báo trên dòng thí sinh (mẫu vSathach). Chỉ suy từ dữ liệu có
 * thật của candidate — không bịa cảnh báo khi thiếu nguồn. */
export function candidateWarnings(
  c: CandidateWarningInput,
  opts: { official?: boolean } = {},
): CandidateWarning[] {
  const out: CandidateWarning[] = [];
  if (opts.official && !c.sbd) out.push({ key: 'sbd', tone: 'warn', label: 'Thiếu SBD' });
  if (c.result_status === 'ABSENT') out.push({ key: 'absent', tone: 'warn', label: 'Vắng' });
  else if (c.result_status === 'FAIL') out.push({ key: 'fail', tone: 'bad', label: 'Không đạt' });
  if ((c.fee_amount ?? 0) > (c.fee_paid ?? 0)) out.push({ key: 'fee', tone: 'warn', label: 'Nợ phí' });
  if (c.eligibility?.status === 'INELIGIBLE')
    out.push({
      key: 'eligibility',
      tone: 'bad',
      label: 'Chưa đủ ĐK',
      title: (c.eligibility.reasons ?? []).join('; '),
    });
  return out;
}

export interface PartRate {
  part: string;
  taken: number;
  passed: number;
}

export interface ResultLike {
  exam_parts?: string;
  scores?: PartOutcomeMap;
  retained_results?: PartOutcomeMap;
  result_status?: string;
}

export interface ResultOverview {
  total: number;
  entered: number;
  absent: number;
  passedAll: number;
  rates: PartRate[];
}

/** Tổng hợp tab Kết quả: đã nhập / vắng / đạt toàn bộ + tỷ lệ đạt
 * từng phần (đếm theo phần thí sinh thực sự dự thi). */
export function resultOverview(list: ResultLike[]): ResultOverview {
  const rates = new Map<string, PartRate>();
  let entered = 0;
  let absent = 0;
  let passedAll = 0;
  for (const c of list) {
    if (c.result_status) entered++;
    if (c.result_status === 'ABSENT') absent++;
    const parts = parseParts(c.exam_parts);
    let allPassed = parts.length > 0;
    for (const p of parts) {
      let rate = rates.get(p);
      if (!rate) {
        rate = { part: p, taken: 0, passed: 0 };
        rates.set(p, rate);
      }
      const sc = c.scores?.[p]?.result;
      if (sc && sc !== 'NOT_TAKEN' && sc !== '') {
        rate.taken++;
        if (sc === 'PASS') rate.passed++;
      }
      const retained = c.retained_results?.[p]?.result === 'PASS';
      if (!(sc === 'PASS' || retained)) allPassed = false;
    }
    if (allPassed && c.result_status === 'PASS') passedAll++;
  }
  return { total: list.length, entered, absent, passedAll, rates: [...rates.values()] };
}

export function ruleSnapshotView(snapshot?: Record<string, unknown>): RuleSnapshotView | null {
  if (!snapshot || typeof snapshot !== 'object') return null;
  const payload = (snapshot.payload ?? {}) as Record<string, unknown>;
  const maxScore: Record<string, number> = {};
  const passScore: Record<string, number> = {};
  const partOrder: string[] = [];
  const parts = Array.isArray(payload.parts) ? (payload.parts as Record<string, unknown>[]) : [];
  for (const p of parts) {
    const code = typeof p.code === 'string' ? p.code : '';
    if (!code) continue;
    partOrder.push(code);
    if (typeof p.max_score === 'number') maxScore[code] = p.max_score;
    if (typeof p.pass_score === 'number') passScore[code] = p.pass_score;
  }
  const passing = (payload.passing_scores ?? {}) as Record<string, unknown>;
  for (const [code, v] of Object.entries(passing)) {
    if (typeof v === 'number' && passScore[code] === undefined) passScore[code] = v;
  }
  const retention = (payload.retention ?? {}) as Record<string, unknown>;
  return {
    versionCode:
      (snapshot.rule_version_code as string | undefined) ??
      (snapshot.version_code as string | undefined),
    versionId: snapshot.rule_version_id as string | undefined,
    effectiveFrom: snapshot.effective_from as string | undefined,
    legalRef: snapshot.legal_ref as string | undefined,
    partOrder,
    maxScore,
    passScore,
    notApplicable: Array.isArray(payload.not_applicable)
      ? (payload.not_applicable as unknown[]).filter((x): x is string => typeof x === 'string')
      : [],
    retentionMonths:
      typeof retention.deferment_months === 'number' ? retention.deferment_months : undefined,
  };
}

/** Loại khoản lệ phí thi của một thí sinh. */
export const FEE_KINDS: Record<string, string> = {
  GRADUATION: 'Lệ phí tốt nghiệp',
  FIRST: 'Lệ phí sát hạch',
  RETAKE: 'Phí thi lại',
  ABSENT: 'Phí thi lại sau khi vắng',
};

export interface FeeGroupRow {
  instructor_id?: string | null;
  instructor_name?: string;
  investor_id?: string | null;
  investor_name?: string;
  debt?: number;
}

/** Gom lệ phí theo giáo viên và nhà đầu tư; người chưa gán giáo viên đứng cuối. */
export function groupFees<T extends FeeGroupRow>(rows: readonly T[]) {
  const groups = new Map<string, { key: string; label: string; debt: number; assigned: boolean; rows: T[] }>();
  for (const row of rows) {
    const key = `${row.instructor_id ?? ''}|${row.investor_id ?? ''}`;
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        label: [row.instructor_name || 'Chưa gán giáo viên', row.investor_name].filter(Boolean).join(' · '),
        debt: 0,
        assigned: !!row.instructor_id,
        rows: [],
      };
      groups.set(key, group);
    }
    group.debt += row.debt ?? 0;
    group.rows.push(row);
  }
  return [...groups.values()].sort(
    (a, b) => Number(b.assigned) - Number(a.assigned) || a.label.localeCompare(b.label, 'vi'),
  );
}

export interface CandidateFilter {
  text: string;
  /** Tên giáo viên hoặc nhà đầu tư. */
  owner: string;
  debtOnly: boolean;
  identityStatus?: string;
}

export function filterCandidates<
  T extends {
    full_name?: string;
    student_code?: string;
    sbd?: string;
    instructor_name?: string;
    investor_name?: string;
    fee_amount?: number;
    fee_paid?: number;
    identity_status?: string;
  },
>(rows: readonly T[], { text, owner, debtOnly, identityStatus }: CandidateFilter): T[] {
  const needle = text.trim().toLocaleLowerCase('vi');
  return rows.filter(
    (row) =>
      (!needle || [row.full_name, row.student_code, row.sbd].some((value) => value?.toLocaleLowerCase('vi').includes(needle))) &&
      (!owner || row.instructor_name === owner || row.investor_name === owner) &&
      (!debtOnly || (row.fee_amount ?? 0) > (row.fee_paid ?? 0)) &&
      (!identityStatus || (row.identity_status ?? 'UNVERIFIED') === identityStatus),
  );
}
