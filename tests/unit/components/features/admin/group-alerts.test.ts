import { describe, expect, it } from 'vitest';
import type { StudentAlerts, Vehicle } from '@/api/models';
import { groupAlerts, urgentStudentAlerts } from '@/components/features/admin/portals/investor/group-alerts';

const base = { investor: 'Nhóm A', vehicles: [], instructors: [], urgentStudents: 0, warnDays: 30, today: '2026-12-24' };
const car = (extra: Partial<Vehicle>): Vehicle => ({ plate_number: '60A-1', dat_status: 'ACTIVE', ownership_type: 'INVESTOR', ...extra });

describe('Cảnh báo của nhóm', () => {
  it('chỉ báo hạn nằm trong ngưỡng Cài đặt', () => {
    const vehicles = [car({ permit_expires_at: '2027-02-02' })]; // còn 40 ngày
    expect(groupAlerts({ ...base, vehicles })).toEqual([]);
    expect(groupAlerts({ ...base, vehicles, warnDays: 45 })[0]).toMatchObject({
      level: 'warn', title: 'Xe 60A-1 sắp hết hạn giấy phép (40 ngày)',
    });
  });

  it('việc gấp đứng trước việc chú ý', () => {
    const out = groupAlerts({
      ...base,
      vehicles: [car({ insurance_expires_at: '2026-12-30' }), car({ plate_number: '60A-2', inspection_expires_at: '2026-12-23' })],
      urgentStudents: 2,
    });
    expect(out.map((a) => a.level)).toEqual(['bad', 'bad', 'warn']);
    expect(out[0].title).toBe('Đăng kiểm xe 60A-2 đã hết hạn');
    expect(out[1].title).toBe('2 cảnh báo gấp về hồ sơ học viên');
  });

  it('hợp đồng thuê chỉ tính cho xe thuê, DAT không hoạt động thì báo', () => {
    const rental_expires_at = '2026-12-25';
    expect(groupAlerts({ ...base, vehicles: [car({ rental_expires_at })] })).toEqual([]);
    expect(groupAlerts({ ...base, vehicles: [car({ rental_expires_at, ownership_type: 'RENTED', dat_status: 'LOCKED' })] })
      .map((a) => a.title)).toEqual(['Hợp đồng thuê xe 60A-1 còn 1 ngày', 'Thiết bị DAT xe 60A-1: Đã khóa']);
  });

  it('giáo viên nghỉ mà còn học viên thì báo phân công lại, không báo hạn chứng nhận', () => {
    const teacher = { full_name: 'GV Một', cert_expires_at: '2026-12-01', student_count: 3, vehicle_plate: '60A-1' };
    expect(groupAlerts({ ...base, instructors: [{ ...teacher, status: 'INACTIVE' }] }).map((a) => a.title))
      .toEqual(['GV Một đã nghỉ nhưng còn 3 học viên']);
    expect(groupAlerts({ ...base, instructors: [{ ...teacher, status: 'ACTIVE' }] })[0])
      .toEqual({ level: 'bad', title: 'Giấy chứng nhận GV Một đã hết hạn', detail: 'Xe 60A-1 · Nhóm A' });
  });

  it('đếm cảnh báo gấp của học viên', () => {
    expect(urgentStudentAlerts({ groups: { a: [{ severity: 'GAP' }, { severity: 'CHU_Y' }], b: [{ severity: 'GAP' }] } } as StudentAlerts)).toBe(2);
    expect(urgentStudentAlerts(undefined)).toBe(0);
  });
});
