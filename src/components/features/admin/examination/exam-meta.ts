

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
  FAIL: 'Trượt',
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
  maxScore: Record<string, number>;
  passScore: Record<string, number>;
  notApplicable: string[];
  retentionMonths?: number;
}

export function ruleSnapshotView(snapshot?: Record<string, unknown>): RuleSnapshotView | null {
  if (!snapshot || typeof snapshot !== 'object') return null;
  const payload = (snapshot.payload ?? {}) as Record<string, unknown>;
  const maxScore: Record<string, number> = {};
  const passScore: Record<string, number> = {};
  const parts = Array.isArray(payload.parts) ? (payload.parts as Record<string, unknown>[]) : [];
  for (const p of parts) {
    const code = typeof p.code === 'string' ? p.code : '';
    if (!code) continue;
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
    maxScore,
    passScore,
    notApplicable: Array.isArray(payload.not_applicable)
      ? (payload.not_applicable as unknown[]).filter((x): x is string => typeof x === 'string')
      : [],
    retentionMonths:
      typeof retention.deferment_months === 'number' ? retention.deferment_months : undefined,
  };
}
