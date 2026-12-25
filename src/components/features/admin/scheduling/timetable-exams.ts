import { examSessionStats, listExamCandidates, listExamSessions } from '@/api/endpoints/examination/examination';
import { SESSION_STATUS } from '@/components/features/admin/examination/exam-meta';
import { fetchAllFiltered } from '@/lib/fetch-all';
import type { TimetableEvent } from './timetable-events';

export function showExamEvents(permissions: ReadonlySet<string>, teacher: string, kind: string) {
  return permissions.has('exam:read') && !teacher &&
    (!kind || kind === 'Sát hạch' || kind === 'Kiểm tra tốt nghiệp');
}

export async function loadExamEvents(from: string, to: string, course: string, signal: AbortSignal) {
  const { rows, truncated } = await fetchAllFiltered((page) => listExamSessions({ ...page, from, to, include_second_date: true }, undefined, signal), Infinity);
  const sessions = rows.filter((s) => s.id && s.exam_date && s.status !== 'CANCELLED');
  const events: TimetableEvent[] = [];
  // Keep concurrent requests bounded, especially in the six-week view.
  for (let i = 0; i < sessions.length; i += 5) {
    const batch = await Promise.all(sessions.slice(i, i + 5).map(async (s): Promise<TimetableEvent[]> => {
      const id = s.id!;
      let count: number | undefined;
      if (course) {
        // A session's own course_id does not identify retakers from other courses.
        const candidates = (await listExamCandidates(id, undefined, signal)).data ?? [];
        if (!candidates.some((c) => c.course_id === course)) return [];
        count = candidates.length;
      } else {
        count = (await examSessionStats(id, undefined, signal).catch(() => undefined))?.data?.total_candidates;
      }
      const time = s.exam_time ?? s.meta?.exam_time;
      const second = s.exam_date_2 ?? s.meta?.exam_date_2;
      const start = typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : undefined;
      const graduation = s.session_type === 'GRADUATION';
      return [...new Set([s.exam_date!, second])].flatMap((day) => typeof day === 'string' && day >= from && day <= to ? [{
        id: `exam-${id}-${day}`,
        day,
        kind: graduation ? 'Kiểm tra tốt nghiệp' as const : 'Sát hạch' as const,
        title: `${graduation ? 'Kiểm tra tốt nghiệp' : 'Sát hạch'} kỳ ${s.code ?? ''}`.trim(),
        start,
        sub: [count == null ? '' : `${count} thí sinh`, SESSION_STATUS[s.status ?? '']].filter(Boolean).join(' · '),
        source: graduation ? 'Xét tốt nghiệp' : 'Kỳ sát hạch',
      }] : []);
    }));
    events.push(...batch.flat());
  }
  return { rows: events, truncated };
}
