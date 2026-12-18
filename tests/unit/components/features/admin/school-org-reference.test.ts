import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SchoolOrgReference } from '@/components/features/admin/governance/SchoolOrgReference';
import { describe, expect, it } from 'vitest';
import type { ListOrgUnits200DataItem as Unit } from '@/api/models';
import {
  departments,
  faculties,
  campuses,
  workAreas,
  responsibilityColumns,
  responsibilityRows,
  findReferenceUnit,
} from '@/components/features/admin/governance/school-org-reference';
const unit = (name: string, id: string, active = true, kind = 'DEPARTMENT'): Unit => ({
  id,
  name,
  kind,
  code: id,
  display_order: 0,
  is_active: active,
  member_count: 0,
  created_at: '',
  updated_at: '',
});

describe('School organization reference', () => {
  it('contains the full organization chart and five operational areas', () => {
    expect([departments.length, faculties.length, campuses.length, workAreas.length]).toEqual([
      5, 7, 4, 5,
    ]);
    expect(workAreas.every((area) => area.duties.length === 4 && area.roles.length > 0)).toBe(true);
  });
  it('includes all nine workflow rows and nine responsibility columns', () => {
    expect(responsibilityColumns).toHaveLength(9);
    expect(responsibilityRows).toHaveLength(9);
    expect(responsibilityRows.every((row) => row.cells.length === 9)).toBe(true);
    expect(responsibilityRows[0].cells).toEqual(['GS', 'PD', 'TH', 'PH', '', '', '', 'PH', '']);
    expect(responsibilityRows[8].cells).toEqual(['GS', 'PD', 'PD', '', '', '', '', 'TH', 'GS']);
  });
  it('links only a unique active real unit and tolerates punctuation', () => {
    const u = unit('Phòng Kế hoạch - Tài chính', 'a');
    expect(findReferenceUnit([u], 'Phòng Kế hoạch – Tài chính')?.id).toBe('a');
    expect(findReferenceUnit([unit(u.name, 'b', false)], u.name)).toBeUndefined();
    expect(findReferenceUnit([u, unit(u.name, 'c')], u.name)).toBeUndefined();
    expect(findReferenceUnit([u], u.name, 'CENTER')).toBeUndefined();
  });
});
it('renders chart, operational cards, workflow matrix, and people in reference order', () => {
  const html = renderToStaticMarkup(
    createElement(SchoolOrgReference, {
      units: [],
      pending: false,
      onSelect: () => undefined,
    }),
  );
  const headings = [
    'HỘI ĐỒNG TRƯỜNG',
    'BAN GIÁM HIỆU',
    'Khối phòng chức năng',
    'Khối trung tâm và cơ sở',
    'Khối khoa chuyên môn',
    '5 mảng nghiệp vụ',
    'Phân công trách nhiệm theo quy trình',
    'Nhân sự chủ chốt',
  ];
  const positions = headings.map((heading) => html.indexOf(heading));
  expect(positions.every((index) => index >= 0)).toBe(true);
  expect(positions).toEqual([...positions].sort((a, b) => a - b));
  expect(html).toContain('Chưa liên kết đơn vị');
  expect(html).toContain('Chưa có nhân sự được phân công.');
  expect(html).toContain('Số 277 QL1A');
  expect(html).not.toContain('Lê Quốc Hùng');
});
