import { describe, expect, it } from 'vitest';
import { UserRole } from '@/api/models';
import { permittedHtmlNavigation } from '@/configs/html-fidelity';
import { defaultHomePathForRole, resolvePermissions, routeAccessibleForRole } from './permissions';

const cases = [
  [UserRole.BOARD_CHAIRMAN, "school-council org-units my-center candidate-report finance-reports allocation budgets"],
  [UserRole.BOARD_MEMBER, "school-council org-units my-center candidate-report finance-reports"],
  [UserRole.PRINCIPAL, "tasks governance school-council org-units overview vouchers finance candidate-report finance-reports online-admissions courses timetable exams inspections allocation budgets audit regulations"],
  [UserRole.VICE_PRINCIPAL, "tasks governance org-units overview workflow alerts online-admissions courses timetable students candidate-report exams yard-bookings inspections allocation regulations"],
  [UserRole.ACADEMIC_DEPARTMENT, "org-units workflow courses timetable candidate-report exams audit regulations"],
  [UserRole.ACCOUNTANT, "finance transactions submissions exams yard-bookings payroll budgets vouchers finance-reports"],
  [UserRole.INSPECTION_STAFF, "org-units exams candidate-report alerts workflow audit regulations"],
  [UserRole.DIRECTOR, "governance org-units overview workflow alerts online-admissions courses timetable students candidate-report exams yard-bookings teachers vehicles maintenance inspections investors allocation submissions finance transactions vouchers budgets finance-reports data-hub audit regulations"],
  [UserRole.TRAINING_DIRECTOR, "governance workflow alerts online-admissions courses timetable students candidate-report exams yard-bookings teachers vehicles maintenance allocation data-hub regulations"],
  [UserRole.ADMISSIONS_STAFF, "online-admissions students submissions candidate-report allocation regulations"],
  [UserRole.DOCUMENT_STAFF, "workflow alerts online-admissions students candidate-report courses timetable exams submissions data-hub regulations"],
  [UserRole.TEACHER_LEADER, "teachers timetable students candidate-report exams yard-bookings regulations"],
  [UserRole.TECHNICIAN, "inspections vehicles maintenance timetable teachers yard-bookings data-hub regulations"],
  [UserRole.EXAM_STAFF, "exams yard-bookings timetable candidate-report alerts students regulations"],
  [UserRole.ADMIN_STAFF, "alerts online-admissions students timetable exams regulations"],
  [UserRole.INVESTOR, "my-group"],
  [UserRole.TEACHER, "my-teaching"],
  [UserRole.STUDENT, "my-learning"],
  [UserRole.SYSTEM_ADMIN, "org-units settings accounts audit data-hub regulations"],
] as const;

describe('school role home and menu', () => {
  it('never lets the vice principal approve spending, even with extra grants', () => {
    const perms = resolvePermissions(UserRole.VICE_PRINCIPAL, ['finance:read', 'finance:approve', 'owner:approve_large']);
    expect(perms.has('finance:read')).toBe(true);
    expect(perms.has('finance:approve')).toBe(false);
    expect(perms.has('owner:approve_large')).toBe(false);
    const menu = permittedHtmlNavigation(UserRole.VICE_PRINCIPAL, () => true);
    expect(menu.map((item) => item.id)).not.toContain('approvals');
  });

  it.each(cases)('%s follows the school menu contract', (role, expected) => {
    const perms = resolvePermissions(role, []);
    const menu = permittedHtmlNavigation(role, (route) => routeAccessibleForRole(role, perms, route));
    const routes = expected.split(' ');
    expect(menu.flatMap((item) => item.routes.slice(0, 1))).toEqual(routes);
    expect(defaultHomePathForRole(role)).toBe('/' + routes[0]);
  });
});
