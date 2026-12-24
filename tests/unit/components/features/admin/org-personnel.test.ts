import { expect, it } from 'vitest';
import type { ListOrgUnits200DataItem } from '@/api/models';
import { changedPersonnel } from '@/components/features/admin/governance/org-personnel';
import { RACI_LABELS } from '@/components/features/admin/governance/governance-meta';
import { daysRemaining, vnToday } from '@/components/features/admin/vehicles/vehicle-meta';

const unit = {
  id: 'u1', name: 'Ban Giám hiệu',
  members: [
    { id: 'm1', user_id: 'a', user_name: 'Người một', title: 'Hiệu trưởng', domain: 'Phụ trách chung', raci: 'A' },
    { id: 'm2', user_id: 'b', user_name: 'Người hai', title: 'Phó Hiệu trưởng', domain: null, raci: 'R' },
  ],
} as unknown as ListOrgUnits200DataItem;

it('chỉ gửi dòng nhân sự đã đổi và giữ nguyên phân công', () => {
  expect(changedPersonnel([unit], {
    m1: { title: 'Hiệu trưởng ', domain: 'Phụ trách chung' },
    m2: { title: 'Phó Hiệu trưởng', domain: 'Cơ sở Đức Hòa', version: 4 },
  })).toEqual([{
    unitId: 'u1', memberId: 'm2', name: 'Người hai', version: 4,
    data: { user_id: 'b', title: 'Phó Hiệu trưởng', raci: 'R', domain: 'Cơ sở Đức Hòa' },
  }]);
  expect(changedPersonnel([unit], {})).toEqual([]);
});

it('nhãn phân công không còn chữ tiếng Anh', () => {
  expect(Object.values(RACI_LABELS).join(' ')).not.toMatch(/Responsible|Accountable|Consulted|Informed/);
});

it('đếm ngày tới mốc pháp lý theo ngày Việt Nam', () => {
  // 18:00 UTC ngày 23 đã là ngày 24 ở Việt Nam.
  const today = vnToday(new Date('2026-12-23T18:00:00Z'));
  expect(today).toBe('2026-12-24');
  expect(daysRemaining('2027-01-01', today)).toBe(8);
});
