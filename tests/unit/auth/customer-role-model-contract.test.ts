import { describe, expect, it } from 'vitest';
import { customerMenuModel, customerRolesForModel, permittedHtmlNavigation, SCHOOL_ONLY_ROLES } from '@/configs/html-fidelity';
import { canAccessUserPage, resolveAdminHomePage, resolvePermissions } from '@/auth/permissions';
import { expectedMenu, schoolRoles, referenceLabels } from './customer-school-reference';

describe('Word V5 / HTML index(6) customer model contract', () => {
  it('defines 12 independent and 19 school roles with 11 shared and 8 school-only', () => {
    const independent = customerRolesForModel('INDEPENDENT');
    const school = customerRolesForModel('SCHOOL_ATTACHED');
    expect(new Set(independent).size).toBe(12);
    expect(new Set(school).size).toBe(19);
    expect(independent.filter(r => school.includes(r))).toHaveLength(11);
    expect(school.filter(r => !independent.includes(r)).sort()).toEqual([...SCHOOL_ONLY_ROLES].sort());
    expect(independent).toContain('OWNER');
    expect(school).not.toContain('OWNER');
    expect([...school].sort()).toEqual(schoolRoles.map(r=>r.role).sort());
  });
  for (const fixture of schoolRoles) {
    it('matches the HTML menu ordering for ' + fixture.role, () => {
      const model = customerMenuModel(fixture.role,'SCHOOL_ATTACHED');
      const navigation = permittedHtmlNavigation(fixture.role, () => true, model);
      expect(navigation.map(i=>i.label)).toEqual(expectedMenu(fixture).map(id=>referenceLabels[id]));
      expect(model).toBe('SCHOOL_ATTACHED');
    });
  }
  const homes = [
    ['BOARD_CHAIRMAN','school-council'],
    ['BOARD_MEMBER','school-council'],
    ['PRINCIPAL','tasks'],
    ['VICE_PRINCIPAL','tasks'],
    ['ACADEMIC_DEPARTMENT','org-units'],
    ['INSPECTION_STAFF','org-units'],
    ['ADMISSIONS_STAFF','online-admissions'],
    ['EXAM_STAFF','exams'],
  ] as const;
  it.each(homes)('selects the school home for %s on unified independent DEV', (role,home) => {
    const model = customerMenuModel(role,'INDEPENDENT');
    expect(model).toBe('SCHOOL_ATTACHED');
    const perms = resolvePermissions(role,[]);
    expect(resolveAdminHomePage({role},perms,model)).toBe(home);
    expect(resolveAdminHomePage({role},new Set(),model)).toBe('workspace');
  });
  it('does not switch shared roles or repurpose an existing owner', () => {
    expect(customerMenuModel('DOCUMENT_STAFF','INDEPENDENT')).toBe('INDEPENDENT');
    expect(customerMenuModel('DOCUMENT_STAFF','SCHOOL_ATTACHED')).toBe('SCHOOL_ATTACHED');
    expect(customerMenuModel('OWNER','SCHOOL_ATTACHED')).toBe('INDEPENDENT');
    expect(resolveAdminHomePage({role:'OWNER'},resolvePermissions('OWNER',[]),customerMenuModel('OWNER','SCHOOL_ATTACHED'))).toBe('my-center');
  });
  it('retains permission and scope checks even when selecting a school menu in independent DEV', () => {
    const model = customerMenuModel('BOARD_MEMBER','INDEPENDENT');
    const perms = resolvePermissions('BOARD_MEMBER',[]);
    expect(canAccessUserPage({role:'BOARD_MEMBER'},'school-council',perms,model)).toBe(true);
    expect(canAccessUserPage({role:'BOARD_MEMBER'},'school-council',new Set(),model)).toBe(false);
    expect(canAccessUserPage({role:'BOARD_MEMBER'},'allocation',perms,model)).toBe(false);
    expect(canAccessUserPage({role:'BOARD_MEMBER'},'budgets',perms,model)).toBe(false);
    expect(canAccessUserPage({role:'BOARD_MEMBER'},'payroll',perms,model)).toBe(false);
    expect(canAccessUserPage({role:'VICE_PRINCIPAL'},'school-council',new Set(['resolution:read']),model)).toBe(false);
    expect(canAccessUserPage({role:'ADMISSIONS_STAFF'},'online-admissions',new Set(['student:read']),model)).toBe(false);
    expect(canAccessUserPage({role:'TEACHER'},'my-teaching',resolvePermissions('TEACHER',[]),model)).toBe(false);
  });
});
