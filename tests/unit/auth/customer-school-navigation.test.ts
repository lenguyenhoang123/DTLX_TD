import { describe, expect, it } from 'vitest';
import { HTML_PAGES, htmlMenuForRole, permittedHtmlNavigation } from '@/configs/html-fidelity';
import { canAccessUserPage, unavailableHtmlPage, resolvePermissions } from '@/auth/permissions';
import { previewGroups } from '@/components/features/role-preview/role-preview-model';
import { expectedMenu, referenceLabels, schoolRoles } from './customer-school-reference';

const normalize = (value: string) => value.normalize('NFC').replace(/[–—]/g, '-').replace(/oá/g, 'óa').replace(/oà/g, 'òa').trim().toLocaleLowerCase('vi');

describe('BQA school navigation and authorization boundaries', () => {
  for (const fixture of schoolRoles) {
    it('preserves ordered school navigation and preview for ' + fixture.role, () => {
      const expected = expectedMenu(fixture).map((id) => normalize(referenceLabels[id]));
      const menu = (htmlMenuForRole(fixture.role, 'SCHOOL_ATTACHED') ?? []).map((id) => normalize(HTML_PAGES[id].label));
      const preview = previewGroups(fixture.role, 'SCHOOL_ATTACHED').flatMap((group) => group.pages).map((p) => normalize(p.label));
      expect(menu).toEqual(expected);
      expect(preview).toEqual(expected);
    });
  }

  it('keeps independent configuration separate from the school menus', () => {
    expect(htmlMenuForRole('SYSTEM_ADMIN', 'INDEPENDENT')).toContain('overview');
    expect(htmlMenuForRole('SYSTEM_ADMIN', 'SCHOOL_ATTACHED')).not.toContain('overview');
    expect(htmlMenuForRole('TEACHER', 'INDEPENDENT')).toEqual(['my-teaching', 'documents']);
    expect(htmlMenuForRole('TEACHER', 'SCHOOL_ATTACHED')).toEqual(['my-teaching']);
  });

  it('denies member allocation and budgets by direct route and sidebar', () => {
    const member = { role: 'BOARD_MEMBER' };
    for (const page of ['allocation', 'budgets', 'payroll', 'transactions', 'expenses', 'vouchers']) {
      expect(canAccessUserPage(member, page, undefined, 'SCHOOL_ATTACHED')).toBe(false);
    }
    expect(unavailableHtmlPage(member, 'pending-payroll', undefined, 'SCHOOL_ATTACHED')).toBeUndefined();
    const chair = { role: 'BOARD_CHAIRMAN' };
    expect(canAccessUserPage(chair, 'allocation', undefined, 'SCHOOL_ATTACHED')).toBe(true);
    expect(canAccessUserPage(chair, 'budgets', undefined, 'SCHOOL_ATTACHED')).toBe(true);
    expect(canAccessUserPage(chair, 'payroll', undefined, 'SCHOOL_ATTACHED')).toBe(false);
  });

  it('uses server-effective permissions for school online admissions, not student:read alone', () => {
    const admissions = { role: 'ADMISSIONS_STAFF' };
    expect(canAccessUserPage(admissions, 'online-admissions', new Set(['student:read']), 'SCHOOL_ATTACHED')).toBe(false);
    expect(canAccessUserPage(admissions, 'online-admissions', new Set(['admission:read']), 'SCHOOL_ATTACHED')).toBe(true);
    const documents = { role: 'DOCUMENT_STAFF' };
    // §4 (line 588) includes online admissions for the dossier team.
    expect(canAccessUserPage(documents, 'online-admissions', undefined, 'SCHOOL_ATTACHED')).toBe(true);
    expect(canAccessUserPage(documents, 'online-admissions', new Set(['student:read']), 'SCHOOL_ATTACHED')).toBe(false);
    const role = 'ADMISSIONS_STAFF';
    const perms = resolvePermissions(role, []);
    expect(perms.has('student:manage')).toBe(false);
    expect(perms.has('enrollment:write')).toBe(false);
    expect(canAccessUserPage({ role: 'INVESTOR', linked_entity_id: 'fixture' }, 'online-admissions', new Set(['admission:read']), 'SCHOOL_ATTACHED')).toBe(false);
    expect(canAccessUserPage({ role: 'BOARD_MEMBER' }, 'online-admissions', new Set(['admission:read']), 'SCHOOL_ATTACHED')).toBe(false);
  });

  it('does not show a live route when all effective grants are revoked', () => {
    const user = { role: 'PRINCIPAL' };
    const routes = permittedHtmlNavigation(user.role, (page) => canAccessUserPage(user, page, new Set(), 'SCHOOL_ATTACHED'), 'SCHOOL_ATTACHED');
    expect(routes.filter((r) => r.routes.length > 0).map((r) => r.id)).toEqual([]);
  });
});
