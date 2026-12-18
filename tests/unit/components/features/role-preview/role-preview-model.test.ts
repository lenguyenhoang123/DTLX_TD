import { describe, expect, it } from 'vitest';
import {
  PREVIEW_ROLES,
  isPreviewRole,
  roleDefinition,
  previewGroups,
  findPreviewPage,
  previewHome,
  isCurrentPreviewPage,
  rolePreviewPath,
} from '@/components/features/role-preview/role-preview-model';
import {
  HTML_MENUS,
  HTML_PAGES,
  HTML_GAPS,
  permittedHtmlNavigation,
  htmlMenuForRole,
  type HtmlRole,
} from '@/configs/html-fidelity';
import { HTML_SCREEN_SCHEMA } from '@/components/features/role-preview/html-preview-schema';
import { canAccessUserPage } from '@/auth/permissions';
import { UserRole } from '@/api/models';
import { adminReturnPath, adminPagePath } from '@/configs/app-routes';

// Independent transcription of effective HTML NAV L787–800, L807,
// L1444–1445, L1496. Includes the default HĐQT member filter.
const expected: Record<HtmlRole, string> = {
  BOARD_CHAIRMAN: 'hdqt allocation transactions budgets payroll approvals reports governance org-units resolutions',
  BOARD_MEMBER: 'hdqt allocation budgets reports governance org-units resolutions',
  COMPANY_DIRECTOR: 'hdqt allocation transactions budgets payroll approvals reports',
  DIRECTOR:
    'overview workflow alerts courses students certificates cabins exams yard-bookings teachers vehicles maintenance inspections investors allocation submissions finance transactions approvals budgets reports imports audit documents governance org-units resolutions tasks',
  TRAINING_DIRECTOR:
    'overview workflow alerts courses students certificates cabins exams yard-bookings teachers vehicles maintenance allocation imports documents governance org-units resolutions tasks',
  DOCUMENT_STAFF:
    'workflow alerts students courses certificates exams submissions imports documents org-units resolutions tasks',
  ACCOUNTANT:
    'finance transactions submissions exams yard-bookings payroll budgets approvals reports org-units resolutions tasks',
  ADMIN_STAFF: 'alerts students exams org-units resolutions tasks',
  TECHNICIAN: 'inspections vehicles maintenance teachers yard-bookings imports cabins org-units resolutions tasks',
  TEACHER_LEADER: 'teachers students certificates cabins exams yard-bookings documents org-units resolutions tasks',
  PRINCIPAL:
    'overview workflow alerts courses students certificates cabins exams yard-bookings teachers vehicles maintenance inspections investors allocation submissions finance approvals reports audit documents settings accounts governance org-units resolutions tasks',
  VICE_PRINCIPAL:
    'overview workflow alerts courses students certificates cabins exams teachers vehicles maintenance allocation documents governance org-units resolutions tasks',
  ACADEMIC_DEPARTMENT:
    'overview workflow alerts courses students cabins exams teachers allocation documents governance org-units resolutions tasks',
  INSPECTION_STAFF:
    'overview alerts courses students certificates exams documents audit governance org-units resolutions tasks',
  ADMISSIONS_STAFF: 'workflow alerts courses students allocation submissions documents org-units resolutions tasks',
  EXAM_STAFF: 'overview alerts courses students certificates exams submissions documents governance org-units resolutions tasks',
  INVESTOR: 'my-group',
  TEACHER: 'my-teaching documents',
  STUDENT: 'my-learning',
  SYSTEM_ADMIN:
    'overview workflow alerts courses students certificates cabins exams yard-bookings teachers vehicles maintenance inspections investors allocation submissions finance transactions payroll budgets approvals reports imports audit documents settings accounts governance org-units resolutions tasks',
};

describe('DEV role preview HTML fidelity', () => {
  it('covers the 19 school-attached contract roles plus the legacy preview-only company director', () => {
    // V5.1 UserRole registry has 20 codes; OWNER is independent-only.
    const schoolRoles = Object.values(UserRole).filter((role) => role !== 'OWNER');
    expect(schoolRoles).toHaveLength(19);
    expect(PREVIEW_ROLES).toHaveLength(20);
    expect(new Set(PREVIEW_ROLES).size).toBe(20);
    expect(PREVIEW_ROLES.filter((role) => roleDefinition(role).currentRole).sort()).toEqual([...schoolRoles].sort());
    expect(PREVIEW_ROLES.filter((role) => !roleDefinition(role).currentRole)).toEqual(['COMPANY_DIRECTOR']);
  });
  it.each(Object.entries(expected))(
    'matches effective HTML menu and default home for %s',
    (role, menu) => {
      expect(isPreviewRole(role)).toBe(true);
      if (!isPreviewRole(role)) throw new Error('Unexpected role');
      const pages = previewGroups(role).flatMap((group) => group.pages);
      expect(pages.map((page) => page.id)).toEqual(menu.split(' '));
      expect(previewHome(role)).toBe(pages[0].id);
      for (const page of pages) {
        expect(rolePreviewPath(role, page.id)).toMatch(/^\/role-preview\//);
        expect(findPreviewPage(role, page.id)).toEqual(page);
      }
    },
  );
  it('keeps the legacy proposed company director out of live permissions', () => {
    for (const role of ['COMPANY_DIRECTOR'] as const) {
      expect(isCurrentPreviewPage(role, 'overview')).toBe(false);
      expect(canAccessUserPage({ role }, 'overview')).toBe(false);
      expect(
        previewGroups(role)
          .flatMap((group) => group.pages)
          .every((page) => !page.current),
      ).toBe(true);
    }
    for (const page of ['payroll', 'transactions', 'approvals'])
      expect(findPreviewPage('BOARD_MEMBER', page)).toBeUndefined();
    expect(findPreviewPage('BOARD_CHAIRMAN', 'approvals')).toBeDefined();
    expect(HTML_GAPS.approvals).toBeTruthy();
  });
  it('preserves scoped portal boundaries without extra prototype menu entries', () => {
    expect(findPreviewPage('TEACHER', 'my-teaching')?.current).toBe(true);
    expect(findPreviewPage('TEACHER', 'teacher-exams')).toBeUndefined();
    expect(findPreviewPage('TEACHER', 'my-group')).toBeUndefined();
    expect(findPreviewPage('STUDENT', 'accounts')).toBeUndefined();
    expect(findPreviewPage('INVESTOR', 'my-learning')).toBeUndefined();
    expect(findPreviewPage('INVESTOR', 'investor-exams')).toBeUndefined();
    expect(HTML_GAPS['my-teaching']).toContain('scoped');
    expect(HTML_GAPS['my-group']).toContain('scoped');
  });
  it('maps composite pages to their HTML parent and preserves existing routes', () => {
    expect(findPreviewPage('DIRECTOR', 'report1')?.id).toBe('courses');
    expect(findPreviewPage('DIRECTOR', 'dat')?.id).toBe('cabins');
    expect(findPreviewPage('DIRECTOR', 'candidates')?.id).toBe('exams');
    expect(findPreviewPage('DIRECTOR', 'expenses')?.id).toBe('transactions');
    expect(findPreviewPage('TRAINING_DIRECTOR', 'quality')).toBeUndefined();
    expect(findPreviewPage('STUDENT', 'documents')).toBeUndefined();
    expect(findPreviewPage('TEACHER', 'workspace')?.id).toBe('workspace');
  });
  it('intersects live navigation with authoritative RBAC instead of granting prototype permissions', () => {
    for (const role of PREVIEW_ROLES) {
      const user = { role, linked_entity_id: 'linked' };
      const nav = permittedHtmlNavigation(role, (route) => canAccessUserPage(user, route));
      expect(nav.map((item) => item.id)).toEqual(HTML_MENUS[role]);
      for (const item of nav) {
        expect(item.routes.every((route) => canAccessUserPage(user, route))).toBe(true);
        if (!item.routes.length) expect(item.routes).toEqual([]);
      }
    }
    expect(
      permittedHtmlNavigation('STUDENT', () => false).every((item) => !item.routes.length),
    ).toBe(true);
    // Board members are V5.1 contract roles, not preview-only roles.
    // They may access aggregate pages, never restricted financial rows by default.
    for (const role of ['BOARD_CHAIRMAN', 'BOARD_MEMBER'] as const) {
      const routes = permittedHtmlNavigation(role, (route) => canAccessUserPage({ role }, route)).flatMap((item) => item.routes);
      expect(routes).toContain('my-center');
      if (role === 'BOARD_CHAIRMAN') {
        expect(routes).toContain('allocation');
        expect(routes).toContain('budgets');
      } else {
        // Final customer NAV excludes both entries for a board member.
        expect(routes).not.toContain('allocation');
        expect(routes).not.toContain('budgets');
        expect(canAccessUserPage({ role }, 'allocation')).toBe(false);
        expect(canAccessUserPage({ role }, 'budgets')).toBe(false);
      }
      for (const restricted of ['transactions', 'expenses', 'payroll', 'vouchers', 'submissions', 'reconcile']) {
        expect(routes).not.toContain(restricted);
        expect(canAccessUserPage({ role }, restricted)).toBe(false);
      }
    }
    expect(permittedHtmlNavigation('COMPANY_DIRECTOR', (route) => canAccessUserPage({ role: 'COMPANY_DIRECTOR' }, route)).every((item) => !item.routes.length)).toBe(true);
    expect(permittedHtmlNavigation('OWNER', () => true)).toEqual([]);
  });
  it('covers every HTML page with a structured reference or a specialized layout', () => {
    const specialized = ['hdqt', 'finance', 'imports', 'my-group', 'my-teaching', 'my-learning'];
    for (const id of Object.keys(HTML_PAGES)) {
      expect(specialized.includes(id) || Object.hasOwn(HTML_SCREEN_SCHEMA, id)).toBe(true);
    }
  });
  it('rejects unknown role/page and reserved auth redirects', () => {
    for (const role of ['OWNER', 'constructor', '__proto__', undefined]) {
      expect(isPreviewRole(role)).toBe(false);
      expect(htmlMenuForRole(role)).toBeUndefined();
    }
    expect(findPreviewPage('DIRECTOR', 'constructor')).toBeUndefined();
    expect(adminReturnPath('/role-preview')).toBe('/overview');
    expect(adminReturnPath('/role-preview/DIRECTOR/workspace')).toBe('/overview');
    expect(adminPagePath('role-preview')).toBe('/overview');
  });
});