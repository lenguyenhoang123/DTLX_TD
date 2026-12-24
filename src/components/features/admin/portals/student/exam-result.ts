import type { ExamCandidateView } from '@/api/models';
import { partLabel } from '@/components/features/admin/examination/exam-meta';

const PART_ORDER = ['LT', 'MP', 'SH', 'DT'];

/** "Lý thuyết 27 (đạt), Sa hình 60 (không đạt)" của một lần thi. */
export function resultText(attempt: ExamCandidateView): string {
  const scores = Object.entries(attempt.scores ?? {})
    .filter(([, value]) => value?.result)
    .sort(([a], [b]) => PART_ORDER.indexOf(a) - PART_ORDER.indexOf(b))
    .map(([part, value]) => `${partLabel(part)} ${value.score ?? ''} (${value.result === 'PASS' ? 'đạt' : 'không đạt'})`.replace('  ', ' '));
  if (scores.length) return scores.join(', ');
  return attempt.result_status === 'PASS' ? 'Đạt' : attempt.result_status === 'ABSENT' ? 'Vắng thi' : 'Không đạt';
}
