import { describe, expect, it } from 'vitest';
import { HTML_SCREEN_SCHEMA } from '@/components/features/role-preview/html-preview-schema';
import {
  fixtureRows,
  students,
  teachers,
  courses,
  investors,
  groupStudents,
  teacherStudents,
  studentSelf,
  stageCounts,
  financeSeries,
  revenue,
  cost,
  formChoices,
} from '@/components/features/role-preview/preview-fixtures';
import {
  PREVIEW_ROLES,
  previewGroups,
} from '@/components/features/role-preview/role-preview-model';

describe('DEV mock presentation data', () => {
  it('hiện cấp duyệt cao nhất theo mô hình', () => {
    const section = { title: 'Duyệt chi', columns: ['Ngày', 'Khoản chi', 'Đơn vị', 'Số tiền', 'Cấp duyệt', 'Trạng thái'] };
    expect(fixtureRows(section, 'DIRECTOR', 'SCHOOL_ATTACHED')[1]['4']).toBe('Hiệu trưởng');
    expect(fixtureRows(section, 'DIRECTOR', 'INDEPENDENT')[1]['4']).toBe('Chủ sở hữu');
  });
  it.each(PREVIEW_ROLES)('populates each table in %s', (role) => {
    for (const page of previewGroups(role).flatMap((g) => g.pages)) {
      if (page.id === 'workspace') continue;
      for (const section of HTML_SCREEN_SCHEMA[page.id]?.sections ?? []) {
        const rows = fixtureRows(section, role);
        expect(rows.length, section.title).toBeGreaterThan(0);
        expect(rows.every((r) => Object.keys(r).length === section.columns.length)).toBe(true);
      }
    }
  });
  it('relates all students to their course, matching teacher, vehicle and investor', () => {
    expect(students).toHaveLength(36);
    for (const s of students) {
      expect(courses.some((c) => c.code === s.course && c.grade === s.grade)).toBe(true);
      expect(
        teachers.some(
          (t) =>
            t.name === s.teacher &&
            t.vehicle === s.vehicle &&
            t.investor === s.investor &&
            t.grade === s.grade,
        ),
      ).toBe(true);
    }
    expect(Object.values(stageCounts).reduce((a, b) => a + b, 0)).toBe(students.length);
    expect(Object.values(stageCounts).every((v) => v > 0)).toBe(true);
  });
  it('isolates personal and investor data', () => {
    expect(groupStudents.every((s) => s.investor === investors[0])).toBe(true);
    expect(teacherStudents.every((s) => s.teacher === teachers[0].name)).toBe(true);
    expect(teacherStudents).toContain(studentSelf);
    expect(studentSelf.step).toBe(4);
    const section = HTML_SCREEN_SCHEMA.students!.sections![0];
    expect(fixtureRows(section, 'INVESTOR')).toHaveLength(groupStudents.length);
    expect(fixtureRows(section, 'INVESTOR').every((row) => row['2'] === investors[0])).toBe(true);
    expect(formChoices('Nhà đầu tư', 'INVESTOR')).toEqual([investors[0]]);
    expect(formChoices('Học viên', 'INVESTOR')).toHaveLength(groupStudents.length);
  });
  it('reconciles annual chart totals and has no invented live identifiers', () => {
    expect(financeSeries.reduce((a, b) => a + b.revenue, 0)).toBe(revenue);
    expect(financeSeries.reduce((a, b) => a + b.cost, 0)).toBe(cost);
    expect(students.every((s) => s.code.startsWith('DEMO-'))).toBe(true);
  });
});
