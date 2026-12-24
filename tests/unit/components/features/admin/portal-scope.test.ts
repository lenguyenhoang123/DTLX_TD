import { describe, expect, it } from 'vitest';
import { investorSubmissionAvailability } from '@/components/features/admin/portal-scope';

describe('portal scope', () => {
  it('uses only scoped quota course options and deduplicates course ids', () => {
    expect(
      investorSubmissionAvailability(
        [
          { investor_id: 'inv-1', course_id: 'course-1', course_code: 'K01', allocated_slots: 2, filed_count: 0 },
          { investor_id: 'inv-2', course_id: 'course-2', allocated_slots: 5, filed_count: 0 },
          { investor_id: 'inv-1' },
          { investor_id: 'inv-1', course_id: 'course-1', course_code: 'K01', allocated_slots: 2, filed_count: 1 },
          { investor_id: 'inv-1', course_id: 'course-3', allocated_slots: 2, filed_count: 2 },
        ],
        'inv-1',
        'ready',
      ).courses,
    ).toEqual([{ id: 'course-1', label: 'K01' }]);
  });
});
