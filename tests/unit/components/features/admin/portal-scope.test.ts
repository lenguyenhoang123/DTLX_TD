import { describe, expect, it } from 'vitest';
import {
  canReadPortalScope,
  investorSubmissionAvailability,
} from '@/components/features/admin/portal-scope';

const investor = { id: 'user', full_name: 'Test', role: 'INVESTOR' as const, linked_entity_id: 'inv-1' };
const scope = { role: 'INVESTOR', entityId: 'inv-1' } as const;
const permissions = new Set(['student:read', 'enrollment:read', 'finance:read']);

describe('portal scope', () => {
  it('permits a matching role and linked entity with all permissions', () => {
    expect(
      canReadPortalScope(investor, scope, permissions, ['student:read', 'enrollment:read']),
    ).toBe(true);
  });
  it('rejects missing or wrong entity and mismatched role', () => {
    expect(canReadPortalScope(undefined, scope, permissions, ['student:read'])).toBe(false);
    expect(
      canReadPortalScope(investor, { ...scope, entityId: 'inv-2' }, permissions, ['student:read']),
    ).toBe(false);
    expect(
      canReadPortalScope(
        { ...investor, linked_entity_id: '' },
        { ...scope, entityId: '' },
        permissions,
        ['student:read'],
      ),
    ).toBe(false);
    expect(
      canReadPortalScope({ ...investor, role: 'TEACHER' }, scope, permissions, ['student:read']),
    ).toBe(false);
  });
  it('requires all permissions instead of any one of them', () => {
    expect(
      canReadPortalScope(investor, scope, permissions, ['student:read', 'finance:write']),
    ).toBe(false);
  });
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
