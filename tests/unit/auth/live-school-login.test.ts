import { describe, expect, it } from 'vitest';
import { resolveAdminHomePage, resolvePermissions, canAccessUserPage } from '@/auth/permissions';
import { verifiedOrgModel } from '@/auth/use-verified-workspace';
import { expectedMenu, referenceLabels, schoolRoles } from './customer-school-reference';
import { permittedHtmlNavigation } from '@/configs/html-fidelity';

describe('Live school login and workspace routing', () => {
  const homes = [
    // index(6).html vHdtruong is the parent page, not the resolution register.
    ['BOARD_CHAIRMAN','school-council'],
    ['BOARD_MEMBER','school-council'],
    ['PRINCIPAL','tasks'],
    ['VICE_PRINCIPAL','tasks'],
    ['ADMISSIONS_STAFF','online-admissions'],
    ['DOCUMENT_STAFF','workflow'],
  ] as const;
  it.each(homes)('opens customer first permitted route for %s', (role, route) => {
    const perms = resolvePermissions(role, []);
    expect(resolveAdminHomePage({role}, perms, 'SCHOOL_ATTACHED')).toBe(route);
    expect(canAccessUserPage({role}, route, perms, 'SCHOOL_ATTACHED')).toBe(true);
  });
  it('council has its own route but requires the original resolution read grant', () => {
    for (const role of ['BOARD_CHAIRMAN','BOARD_MEMBER','PRINCIPAL']) {
      const perms = new Set(['resolution:read']);
      expect(canAccessUserPage({role}, 'school-council', perms, 'SCHOOL_ATTACHED')).toBe(true);
      expect(canAccessUserPage({role}, 'school-council', new Set(), 'SCHOOL_ATTACHED')).toBe(false);
      expect(canAccessUserPage({role}, 'school-council', perms, 'INDEPENDENT')).toBe(false);
      expect(canAccessUserPage({role}, 'resolutions', perms, 'SCHOOL_ATTACHED')).toBe(true);
    }
    expect(canAccessUserPage({role:'ADMISSIONS_STAFF'}, 'school-council', new Set(['resolution:read']), 'SCHOOL_ATTACHED')).toBe(false);
  });
  it('keeps a genuinely independent organization separate', () => {
    expect(resolveAdminHomePage({role:'BOARD_CHAIRMAN'}, resolvePermissions('BOARD_CHAIRMAN',[]), 'INDEPENDENT')).toBe('my-center');
  });
  it('does not redirect to a revoked home or grant missing access', () => {
    expect(resolveAdminHomePage({role:'BOARD_CHAIRMAN'},new Set(),'SCHOOL_ATTACHED')).toBe('workspace');
    expect(resolveAdminHomePage({role:'BOARD_CHAIRMAN'},new Set(['org:read']),'SCHOOL_ATTACHED')).toBe('org-units');
  });
  it('requires authoritative org metadata for the current role, including empty grants', () => {
    expect(verifiedOrgModel(undefined,'BOARD_CHAIRMAN')).toBeUndefined();
    expect(verifiedOrgModel({org_model:'SCHOOL_ATTACHED'},'BOARD_CHAIRMAN')).toBeUndefined();
    expect(verifiedOrgModel({org_model:'SCHOOL_ATTACHED',current_user:{role:'BOARD_MEMBER',permissions:[]}},'BOARD_CHAIRMAN')).toBeUndefined();
    expect(verifiedOrgModel({org_model:'SCHOOL_ATTACHED',current_user:{role:'BOARD_CHAIRMAN',permissions:[]}},'BOARD_CHAIRMAN')).toBe('SCHOOL_ATTACHED');
    expect(verifiedOrgModel({org_model:'INDEPENDENT',current_user:{role:'BOARD_CHAIRMAN',permissions:[]}},'BOARD_CHAIRMAN')).toBe('INDEPENDENT');
  });
  it('routes the principal overview as a real screen, not a home alias', () => {
    expect(canAccessUserPage({role:'PRINCIPAL'},'overview',resolvePermissions('PRINCIPAL',[]),'SCHOOL_ATTACHED')).toBe(true);
    expect(resolveAdminHomePage({role:'PRINCIPAL'},resolvePermissions('PRINCIPAL',[]),'SCHOOL_ATTACHED')).toBe('tasks');
  });
  it('the six role menus use the independent customer ordering before permissions', () => {
    for(const fixture of schoolRoles.filter(r=>r.priority)) {
      expect(permittedHtmlNavigation(fixture.role,()=>true,'SCHOOL_ATTACHED').map(x=>x.label)).toEqual(expectedMenu(fixture).map(id=>referenceLabels[id]));
    }
  });
});
