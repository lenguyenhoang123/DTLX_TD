import { describe, expect, it, vi } from 'vitest';
import { canAccessUserPage } from '@/auth/permissions';
import { violationsLocation } from '@/routes';
import { loadExamEvents, showExamEvents } from '@/components/features/admin/scheduling/timetable-exams';
import { listExamSessions, listExamCandidates, examSessionStats } from '@/api/endpoints/examination/examination';

vi.mock('@/api/endpoints/examination/examination', () => ({
  listExamSessions: vi.fn(), listExamCandidates: vi.fn(), examSessionStats: vi.fn(),
}));
const day = '2026-12-23';
const exam = { id: 'x', code: 'SH01', exam_date: day, location: 'Sân 1', license_classes: ['B'], status: 'OPEN' as const };
const load = (course = '') => loadExamEvents(day, day, course, new AbortController().signal);

describe('YC-13', () => {
  it('includes sessions past page one, omits cancellations, displays time, count and status', async () => {
    vi.mocked(listExamSessions).mockResolvedValueOnce({ data: Array(100).fill({ ...exam, status: 'CANCELLED' as const }), meta: { total: 101 } }).mockResolvedValueOnce({ data: [{ ...exam, exam_time: '08:00' }] });
    vi.mocked(examSessionStats).mockResolvedValue({ data: { total_candidates: 12 } });
    expect((await load()).rows).toMatchObject([{ day, kind: 'Sát hạch', start: '08:00', title: 'Sát hạch kỳ SH01', sub: '12 thí sinh · Đang mở', source: 'Kỳ sát hạch' }]);
    expect(examSessionStats).toHaveBeenCalledTimes(1);
  });
  it('requires exam:read and hides sessions when filtering by instructor', () => {
    expect(showExamEvents(new Set(), '', '')).toBe(false);
    expect(showExamEvents(new Set(['exam:read']), 'teacher', '')).toBe(false);
    expect(showExamEvents(new Set(['exam:read']), '', 'Sát hạch')).toBe(true);
  });
  it('filters by actual candidate and supports all-day events', async () => {
    vi.mocked(listExamSessions).mockResolvedValue({data:[exam]});
    vi.mocked(listExamCandidates).mockResolvedValue({data:[{course_id:'k'}]});
    expect((await load('k')).rows).toMatchObject([{ day, start: undefined }]);
    expect((await load('z')).rows).toEqual([]);
  });
});

describe('YC-34', () => {
  it('redirects /violations with old filters and selects violations', () => {
    const next = violationsLocation({ search: '?search=Hoa&page=2', hash: '#row' });
    expect(next.pathname).toBe('/alerts');
    expect(next.hash).toBe('#row');
    expect(Object.fromEntries(new URLSearchParams(next.search))).toEqual({ search: 'Hoa', page: '2', group: 'c08_violations' });
  });
  it('keeps admissions access with student:read alone', () => {
    for (const model of ['SCHOOL_ATTACHED', 'INDEPENDENT'] as const) {
      expect(canAccessUserPage({role: 'ADMISSIONS_STAFF'}, 'alerts', new Set(['student:read']), model)).toBe(true);
      expect(canAccessUserPage({role: 'ADMISSIONS_STAFF'}, 'alerts', new Set(), model)).toBe(false);
    }
  });
});
