import type { ExamResults200DataItem, ListCandidates200DataItem, Progress200DataItemMissingItem } from '@/api/models';
import { domainLabel } from '@/components/features/admin/format';
import { partLabel, RESULT_STATUS } from './report-meta';

type Tone = 'good' | 'bad' | 'warn' | 'muted';
const num = (value: number) => value.toLocaleString('vi-VN');

/** "đạt được / yêu cầu"; thiếu quyền hoặc thiếu dữ liệu thì gạch ngang. */
export const ratio = (actual?: number | null, required?: number | null) =>
  actual == null ? '—' : `${num(actual)} / ${required ? num(required) : '—'}`;

export const OUTCOMES: Record<string, { label: string; tone: Tone }> = {
  PASSED: { label: 'Đã đạt sát hạch', tone: 'good' },
  RETAKE: { label: 'Thi lại', tone: 'bad' },
  WAITING_FIRST: { label: 'Chờ sát hạch lần đầu', tone: 'warn' },
  GRADUATION_FAILED: { label: 'Chưa đạt tốt nghiệp', tone: 'bad' },
  STUDYING: { label: 'Đang học', tone: 'muted' },
};

export function outcomeText(row: Pick<ListCandidates200DataItem, 'outcome' | 'parts_remaining'>): string {
  const label = OUTCOMES[row.outcome ?? '']?.label ?? '—';
  return row.parts_remaining?.length ? `${label}: ${row.parts_remaining.map(partLabel).join(', ')}` : label;
}

export interface PartScoreView {
  text: string;
  tone?: Tone;
}

/** Một ô điểm phần thi ở tab Kết quả. */
export function partScore(row: ExamResults200DataItem, part: string): PartScoreView {
  if (!row.result_status) return { text: (row.exam_parts ?? []).includes(part) ? 'Chưa thi' : '—' };
  if (row.result_status === 'ABSENT') return { text: 'Vắng' };
  const score = (row.scores as Record<string, { score?: number | null; result?: string } | undefined> | undefined)?.[part];
  if (score?.result === 'PASS' || score?.result === 'FAIL')
    return {
      text: `${score.score ?? '—'} · ${RESULT_STATUS[score.result].label}`,
      tone: score.result === 'PASS' ? 'good' : 'bad',
    };
  if (row.retained?.includes(part)) return { text: 'Bảo lưu' };
  return { text: (row.exam_parts ?? []).includes(part) ? 'Không thi tiếp' : '—' };
}

export function missingText(items?: readonly Progress200DataItemMissingItem[] | null): string[] {
  return (items ?? []).map((item) => {
    const amount = item.km ? `${num(item.km)} km` : item.hours ? `${num(item.hours)} giờ` : '';
    // Nhãn miền có kèm đơn vị trong ngoặc; ở đây đơn vị nằm cạnh con số.
    return `${domainLabel(item.domain).replace(/\s*\([^)]*\)\s*$/, '')} thiếu ${amount}`.trim();
  });
}

export const percent = (part: number, total: number) => (total ? `${Math.round((part / total) * 100)}%` : '—');

export const AGE_LABELS: Record<string, string> = {
  UNDER_25: 'Dưới 25 tuổi',
  '25_34': '25–34 tuổi',
  '35_44': '35–44 tuổi',
  FROM_45: '45 tuổi trở lên',
  UNKNOWN: 'Chưa có ngày sinh',
};
export const FIRST_ATTEMPT_LABELS: Record<string, string> = {
  PASSED_FIRST: 'Đạt ngay lần đầu',
  RETAKE: 'Phải thi lại',
  NOT_TAKEN: 'Chưa thi',
};
export const ONLINE_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Mới nộp',
  REVIEWING: 'Đang xem xét',
  NEED_SUPPLEMENT: 'Cần bổ sung',
  SUPPLEMENTED: 'Đã bổ sung',
  APPROVED: 'Đã duyệt',
  ENROLLED: 'Đã tiếp nhận',
  REJECTED: 'Từ chối',
};
