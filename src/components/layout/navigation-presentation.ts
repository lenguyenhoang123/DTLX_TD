import type { AdminNavItem } from './AdminShell';
type Group = { title: string; items: AdminNavItem[] };
const sections: readonly { title: string; ids: readonly string[] }[] = [
  { title: 'Tổng quan', ids: ['overview', 'hdqt', 'workspace', 'workflow', 'alerts', 'quality'] },
  {
    title: 'Đào tạo',
    ids: [
      'courses',
      'report1',
      'students',
      'certificates',
      'report2',
      'timetable',
      'cabins',
      'dat',
      'exams',
      'candidates',
      'graduation',
      'graduation-sessions',
      'graduation-results',
      'yard-bookings',
      'documents',
      'regulations',
    ],
  },
  { title: 'Nguồn lực', ids: ['investors', 'teachers', 'vehicles', 'inspections', 'allocation'] },
  {
    title: 'Tài chính',
    ids: [
      'submissions',
      'finance',
      'transactions',
      'expenses',
      'reconcile',
      'finance-alerts',
      'approvals',
      'budgets',
      'payroll',
      'reports',
    ],
  },
  { title: 'Cổng cá nhân', ids: ['my-group', 'my-teaching', 'my-learning', 'profile'] },
  { title: 'Hệ thống', ids: ['settings', 'accounts', 'audit', 'imports'] },
];
export function normalizeNavigationText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('vi-VN')
    .replace(/đ/g, 'd');
}
/** Presentation only: regroup the already permission-filtered links, never create or discard a link. */
export function organizeAdminNavigation(groups: readonly Group[]): Group[] {
  return groups.flatMap((group) => {
    if (group.title !== 'Chức năng' || group.items.length < 6) return [group];
    const seen = new Set<AdminNavItem>();
    const organized = sections.flatMap((section) => {
      const items = group.items.filter((item) => section.ids.includes(item.id) && !seen.has(item));
      items.forEach((item) => seen.add(item));
      return items.length ? [{ title: section.title, items }] : [];
    });
    const rest = group.items.filter((item) => !seen.has(item));
    return rest.length ? [...organized, { title: 'Khác', items: rest }] : organized;
  });
}
