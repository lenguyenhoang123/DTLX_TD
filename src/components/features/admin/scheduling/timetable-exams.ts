import { examSessionStats, listExamCandidates, listExamSessions } from '@/api/endpoints/examination/examination';
import { fetchAllFiltered } from '@/lib/fetch-all';

export function showExamEvents(permissions: ReadonlySet<string>, teacher: string, kind: string) {
  return permissions.has('exam:read') && !teacher && (!kind || kind === 'Sát hạch');
}

export async function loadExamEvents(from: string, to: string, course: string, signal: AbortSignal) {
  const { rows, truncated } = await fetchAllFiltered((page) => listExamSessions({ ...page, from, to, include_second_date: true }, undefined, signal), Infinity);
  const sessions = rows.filter((s) => s.id && s.exam_date && s.status !== 'CANCELLED');
  const events = [];
  // Keep concurrent requests bounded, especially in the six-week view.
  for (let i = 0; i < sessions.length; i += 5) {
    const batch = await Promise.all(sessions.slice(i, i + 5).map(async (s) => {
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
      const meta = { license_classes: s.license_classes ?? s.meta?.license_classes, exam_time: s.exam_time ?? s.meta?.exam_time, exam_date_2: s.exam_date_2 ?? s.meta?.exam_date_2 };
      const classes = Array.isArray(meta.license_classes) ? meta.license_classes.join(', ') : undefined;
      const hour = typeof meta.exam_time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(meta.exam_time) ? meta.exam_time : '';
      const days = new Set([s.exam_date!, meta.exam_date_2]);
      return [...days].flatMap((day) => typeof day === 'string' && day >= from && day <= to ? [{
        id: `exam-${id}-${day}`, kind: 'Sát hạch' as const, day,
        title: `Sát hạch · ${s.code ?? id}`,
        start: hour ? `${day}T${hour}:00` : undefined,
        sub: [s.session_type === 'GRADUATION' ? 'Xét tốt nghiệp' : 'Sát hạch chính thức', classes, s.location,
          count == null ? '' : `${count} thí sinh`].filter(Boolean).join(' · '),
      }] : []);
    }));
    events.push(...batch.flat());
  }
  return { rows: events, truncated };
}
