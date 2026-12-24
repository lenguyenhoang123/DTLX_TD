import type { ExamCandidateView } from '@/api/models';
import { partLabel } from '../examination/exam-meta';

/** Lần sát hạch mới nhất; máy chủ trả lịch sử theo thứ tự mới nhất trước. */
export const latestOfficial = (rows: readonly ExamCandidateView[]) =>
  rows.find((row) => row.session_type === 'OFFICIAL_EXAM');

/** Chữ cho cột "Còn phải thi", theo kết quả máy chủ tính (cùng tab Thi lại). */
export function remainingText(rows: readonly ExamCandidateView[]): string {
  const latest = latestOfficial(rows);
  if (!latest?.outlook) return '—';
  const parts = latest.outlook.parts_remaining;
  if (parts.length) return parts.map(partLabel).join(', ');
  return latest.result_status === 'PASS' ? 'Đã đạt' : '—';
}

/** Ngày sớm nhất học viên đạt lý thuyết trong các kỳ sát hạch. */
export function firstTheoryPass(rows: readonly ExamCandidateView[]): string | undefined {
  return rows
    .flatMap((row) =>
      row.session_type === 'OFFICIAL_EXAM' && row.exam_date && row.scores?.LT?.result === 'PASS' ? [row.exam_date] : [],
    )
    .sort()[0];
}
