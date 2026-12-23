import type { RuleType, RuleVersion } from '@/api/models';
import { ExamSessionType, RuleStatus } from '@/api/models';
import { fmtDate } from '@/components/features/admin/format';

export const RULE_TYPE_LABELS: Record<RuleType, string> = {
  TRAINING_PROGRAM: 'Chương trình đào tạo',
  EXAM_CONFIG: 'Cấu hình sát hạch',
};

export const RULE_STATUS_LABELS: Record<RuleStatus, string> = {
  DRAFT: 'Bản nháp',
  VERIFIED: 'Đã xác minh',
  RETIRED: 'Đã ngưng áp dụng',
};

export const RULE_STATUS_TONES: Record<RuleStatus, 'warn' | 'good' | 'muted'> = {
  DRAFT: 'warn',
  VERIFIED: 'good',
  RETIRED: 'muted',
};

export const SESSION_TYPE_LABELS: Record<ExamSessionType, string> = {
  [ExamSessionType.GRADUATION]: 'Xét tốt nghiệp',
  [ExamSessionType.OFFICIAL_EXAM]: 'Sát hạch chính thức',
};

/** License class options gộp hạng ô tô + xe máy (A1/A cho V5.3). */
export const RULE_LICENSE_CLASSES = [
  'A1', 'A', 'B', 'B1', 'C', 'C1', 'CE', 'D', 'D1', 'D2', 'DE', 'E', 'F',
] as const;

/** Trục ngữ cảnh của một version — render ngắn cho bảng/chi tiết. */
export function ruleAxes(v: RuleVersion): string {
  const bits: string[] = [];
  if (v.license_class) bits.push(`Hạng ${v.license_class}`);
  if (v.source_class) bits.push(`từ ${v.source_class}`);
  if (v.campus_code) bits.push(`CS ${v.campus_code}`);
  if (v.session_type) bits.push(SESSION_TYPE_LABELS[v.session_type] ?? v.session_type);
  return bits.length ? bits.join(' · ') : 'Mọi phạm vi';
}

/** Ngày hiệu lực dạng ngắn cho bảng. */
export function effectiveRange(v: RuleVersion): string {
  const to = v.effective_to ? fmtDate(v.effective_to) : '∞';
  return `${fmtDate(v.effective_from)} → ${to}`;
}

/** JSON payload của version — pretty hoặc "(trống)". */
export function payloadText(v: RuleVersion): string {
  try {
    return JSON.stringify(v.payload ?? {}, null, 2);
  } catch {
    return '(Dữ liệu không đọc được)';
  }
}

/** Gợi ý cấu trúc payload theo rule_type cho form tạo/sửa. */
export const PAYLOAD_HINTS: Record<RuleType, string> = {
  TRAINING_PROGRAM: `{
  "requirements": { "theory_hours": 84, "cabin_hours": 2,
    "dat_km": 710, "practice_hours": 0 },
  "hour_items": [ { "code": "LY_THUYET", "hours": 84 } ],
  "not_applicable": ["CABIN", "DAT"],
  "distance_km": 0
}`,
  EXAM_CONFIG: `{
  "parts": [
    { "code": "LT", "label": "Lý thuyết", "fee_code": "L",
      "max_score": 100, "pass_score": 80 },
    { "code": "TH", "label": "Thực hành", "fee_code": "H",
      "max_score": 100, "pass_score": 80 }
  ],
  "passing_scores": { "LT": 80, "TH": 80 },
  "fee_codes": { "exam_LH": "EXAM_LH" },
  "retention": { "deferment_months": 12 },
  "not_applicable": []
}`,
};
