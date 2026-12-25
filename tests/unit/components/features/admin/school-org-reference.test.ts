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
  orgSubtreeIds,
  schoolPersonnelGroups,
  buildLiveOrgForest,
} from '@/components/features/admin/governance/school-org-reference';
const unit = (name: string, id: string, active = true, kind = 'DEPARTMENT'): Unit => ({
  id,
  name,
  kind,
  code: id,
  display_order: 0,
  is_active: active,
  member_count: 0,
  version: 0,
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

it('finds every descendant, excludes unrelated roots and terminates on cyclic input', () => {
  const a = { ...unit('A', 'a'), parent_id: 'c' };
  const b = { ...unit('B', 'b'), parent_id: 'a' };
  const c = { ...unit('C', 'c'), parent_id: 'b' };
  expect([...orgSubtreeIds([a, b, c, unit('X', 'x')], 'a')]).toEqual(['a', 'b', 'c']);
});

it('groups centre personnel using real descendants without mixing unrelated departments', () => {
  const center = unit('Trung tâm Đào tạo lái xe', 'center', true, 'CENTER');
  const parent = { ...unit('Đào tạo', 'parent'), parent_id: center.id };
  const child = { ...unit('A Giáo viên', 'child'), parent_id: parent.id, display_order: -1 };
  const disabled = { ...unit('Ngừng hoạt động', 'off', false), parent_id: center.id };
  const groups = schoolPersonnelGroups([child, parent, center, disabled, unit('Phòng khác', 'other')]);
  expect(groups.map(({ title }) => title)).toEqual([
    'Hội đồng trường', 'Ban Giám hiệu', 'Trung tâm Đào tạo lái xe',
  ]);
  expect(groups[2].units.map(({ id }) => id)).toEqual(['center', 'parent', 'child']);
});

it('rebuilds the live hierarchy after a unit changes parent', () => {
  const first = unit('Ban A', 'a');
  const second = unit('Ban B', 'b');
  const child = { ...unit('Bộ phận C', 'c'), parent_id: first.id };
  const grandchild = { ...unit('Tổ D', 'd'), parent_id: child.id };
  const moved = buildLiveOrgForest([first, second, { ...child, parent_id: second.id }, grandchild]);
  expect(moved[0].children).toHaveLength(0);
  expect(moved[1].children[0].unit.id).toBe(child.id);
  expect(moved[1].children[0].children[0].unit.id).toBe(grandchild.id);
});

it('keeps orphan units visible if the live parent is missing', () => {
  const orphan = { ...unit('Đơn vị chưa liên kết', 'x'), parent_id: 'missing' };
  expect(buildLiveOrgForest([orphan])).toEqual([{ unit: orphan, children: [], missingParent: true }]);
});

it('keeps the original three-block school diagram even when real units are loaded', () => {
  const html = renderToStaticMarkup(
    createElement(SchoolOrgReference, {
      units: [unit('Hội đồng trường', 'board', true, 'BOARD')],
      pending: false,
      onSelect: () => undefined,
    }),
  );
  expect(html).toContain('school-org-columns');
  expect(html).toContain('Khối phòng chức năng');
  expect(html).toContain('Khối trung tâm và cơ sở');
  expect(html).toContain('Khối khoa chuyên môn');
  expect(html).not.toContain('school-live-tree');
});
