import { HTML_PAGES } from './html-fidelity';

const RESERVED_ROOT_SLUGS = new Set([
  'login',
  'demo',
  'role-preview',
  'component-showcase',
  'change-password',
  'practice',
  'tuyen-sinh',
  'tra-cuu',
  'dang-ky',
  'dangky',
  'tracuu',
  'preview',
  'admin',
  '403',
  '404',
  '500',
]);

export const WORKSPACE_PAGE_SLUGS: ReadonlySet<string> = new Set([
  'overview',
  'workspace',
  'profile',
  'alerts',
  'allocation',
  'workflow',
  'graduation',
  'settings',
  'audit',
  'inspections',
  'violations',
  'quality',
  'documents',
  'regulations',
  'evaluations',
  'export',
  'my-center',
  'my-group',
  'my-teaching',
  'my-learning',
  'accounts',
  'investors',
  'vehicles',
  'maintenance',
  'teachers',
  'courses',
  'students',
  'online-admissions',
  'report1',
  'timetable',
  'cabins',
  'dat',
  'graduation-sessions',
  'graduation-results',
  'report2',
  'certificates',
  'exams',
  'candidates',
  'finance',
  'submissions',
  'expenses',
  'vouchers',
  'payroll',
  'budgets',
  'finance-reports',
  'candidate-report',
  'data-hub',
  'transactions',
  'reconcile',
  'finance-alerts',
  'yard-bookings',
  // V5.5 — Quản trị & hội đồng.
  'org-units',
  'resolutions',
  'school-council',
  'tasks',
  'governance',
  ...Object.keys(HTML_PAGES).map((id) => `pending-${id}`),
]);

export function isWorkspacePageSlug(slug: string): boolean {
  return WORKSPACE_PAGE_SLUGS.has(slug);
}

export const appRoutes = {
  home: '/',
  admissions: '/tuyen-sinh',
  admissionsLookup: '/tuyen-sinh/tra-cuu',
  admin: '/overview',
  login: '/login',
  rolePreview: '/role-preview',
  componentShowcase: '/component-showcase',
  changePassword: '/change-password',
  demo: '/demo',
  forbidden: '/403',
} as const;

export function canPreviewAdmin(apiConfigured: boolean, demoEnabled: boolean) {
  return !apiConfigured || demoEnabled;
}

export function adminPagePath(page?: string, demoMode = false) {
  if (
    !page ||
    page === 'overview' ||
    RESERVED_ROOT_SLUGS.has(page.toLowerCase()) ||
    !/^[a-z][a-z0-9-]*$/.test(page)
  ) {
    return demoMode ? appRoutes.demo : appRoutes.admin;
  }
  return demoMode ? `${appRoutes.demo}/${page}` : `/${page}`;
}

export function adminReturnPath(value: unknown): string {
  if (typeof value !== 'string') return appRoutes.admin;
  const [pathname] = value.split('?');
  const match = /^\/([a-z][a-z0-9-]*)$/.exec(pathname);
  if (match && !RESERVED_ROOT_SLUGS.has(match[1]) && isWorkspacePageSlug(match[1])) {
    return value;
  }
  return appRoutes.admin;
}
