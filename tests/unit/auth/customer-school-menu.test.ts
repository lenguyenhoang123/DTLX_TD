import { describe, expect, it } from 'vitest';
import { htmlMenuForRole, HTML_PAGES } from '@/configs/html-fidelity';
import { UserRole } from '@/api/models';
import { expectedMenu, referenceLabels, schoolRoles } from './customer-school-reference';

const normalize = (value: string) => value.normalize('NFC').replace(/[–—]/g, '-').replace(/oá/g, 'óa').replace(/oà/g, 'òa').trim().toLocaleLowerCase('vi');

describe('BQA-03/04 customer SCHOOL_ATTACHED menu configuration', () => {
  it('matches the 19 real school roles; excludes OWNER and COMPANY_DIRECTOR', () => {
    expect(schoolRoles.map((r) => r.role).sort()).toEqual(Object.values(UserRole).filter((r) => r !== 'OWNER').sort());
  });
  it('covers all 64 menu assignments from the six priority plans', () => {
    expect(schoolRoles.filter((r) => r.priority).reduce((n, r) => n + r.menu.length, 0)).toBe(64);
  });
  for (const fixture of schoolRoles) {
    it(`BQA-MENU ${fixture.role}: exact customer menu configuration`, () => {
      const expected = expectedMenu(fixture).map((key) => normalize(referenceLabels[key])).sort();
      const actual = (htmlMenuForRole(fixture.role) ?? []).map((key) => normalize(HTML_PAGES[key].label)).sort();
      expect(actual).toEqual(expected);
    });
  }
});
// This checks menu metadata only. Authenticated UI, route guards and server authorization
// require separate E2E tests; no successful assertion here is an acceptance sign-off.
