import { describe, expect, it } from 'vitest';
import type { Schedule, SchedulePlan, ScheduleOptions } from '@/api/models';
import { assignments, conflictMessage, courseEvents, scheduleEvents } from '@/components/features/admin/scheduling/timetable-events';
import { cabinMessage, datTable } from '@/components/features/admin/scheduling/plan-text';

const session: Schedule = {
  id: 's1', schedule_type: 'PRACTICE_YARD', course_name: 'Khoá B 01', instructor_id: 'g1', instructor_name: 'Thầy Mẫu',
  vehicle_plate: '49A-001', start_at: '2026-12-24T00:30:00Z', end_at: '2026-12-24T03:15:00Z', meta: { location: 'Sân 1', content: 'Bài 3' },
};
const week = (rows: Schedule[]) => scheduleEvents(rows, '2026-12-21', '2026-12-27');

describe('timetable events', () => {
  it('shows an own session with Vietnamese clock time and keeps it editable', () => {
    expect(week([session])).toMatchObject([{
      day: '2026-12-24', start: '07:30', end: '10:15', kind: 'Thực hành sa hình', title: 'Thực hành sa hình · Khoá B 01',
      sub: 'Thầy Mẫu · xe 49A-001 · Sân 1', content: 'Bài 3', schedule: { id: 's1' },
    }]);
  });

  it('spreads a DAT slot over each of its days, clipped to the visible range', () => {
    const dat: Schedule = {
      id: 'd', plan_id: 'p', schedule_type: 'DAT', student_name: 'Học viên Mẫu', vehicle_plate: '49A-002', auto_vehicle_plate: '49A-003',
      start_at: '2026-12-25T17:00:00Z', end_at: '2026-12-28T17:00:00Z',
    };
    const events = week([dat]);
    expect(events.map((e) => e.day)).toEqual(['2026-12-26', '2026-12-27']);
    expect(events[0]).toMatchObject({ kind: 'DAT', title: 'DAT · Học viên Mẫu', sub: 'Xe 49A-002 · số tự động 49A-003', source: 'Lịch chạy DAT' });
    expect(events[0]).not.toHaveProperty('schedule');
    expect(scheduleEvents([dat], '2026-12-29', '2026-12-31')).toEqual([]);
  });

  it('marks cabin plans and yard bookings as belonging to another screen', () => {
    const [cabin, yard] = week([
      { ...session, id: 'c', plan_id: 'p', schedule_type: 'CABIN', student_name: 'Học viên Mẫu', meta: { machine_no: 2 } },
      { ...session, id: 'y', meta: { yard: { confirmed_at: '2026-12-20T00:00:00Z' } }, participants: [{ id: 'a' }, { id: 'b' }] },
    ]);
    expect(cabin).toMatchObject({ kind: 'Cabin', title: 'Cabin · Học viên Mẫu', sub: 'Cabin số 2', source: 'Lịch học cabin' });
    expect(yard).toMatchObject({ kind: 'Giờ tập sân', title: 'Tập sân sát hạch · Thầy Mẫu', sub: '2 học viên · Đã xác nhận' });
    expect(yard).not.toHaveProperty('schedule');
  });

  it('counts only own sessions in the weekly assignment', () => {
    const events = week([session, { ...session, id: 's2' }, { ...session, id: 'y', meta: { yard: {} } }]);
    expect(assignments(events)).toMatchObject([{ name: 'Thầy Mẫu', count: 2, hours: '5,5', vehicles: '49A-001' }]);
  });

  it('lists the course dates in range', () => {
    const course = { id: 'k', code: 'K', name: 'Khoá B 01', license_class: 'B', status: 'OPEN', start_date: '2026-12-22', end_date: '2027-03-01', milestones: [{ type: 'GRADUATION', date: '2026-12-23' }] };
    expect(courseEvents([course], '2026-12-21', '2026-12-27')).toMatchObject([
      { title: 'Khai giảng Khoá B 01', kind: 'Khoá học' },
      { title: 'Kiểm tra tốt nghiệp Khoá B 01', kind: 'Kiểm tra tốt nghiệp' },
    ]);
  });
});

describe('conflict message', () => {
  const options: ScheduleOptions = {
    courses: [],
    instructors: [{ id: 'g1', full_name: 'Thầy Mẫu', status: 'ACTIVE' }],
    vehicles: [{ id: 'x1', plate_number: '49A-001', license_class: 'B', dat_active: false }],
  };
  const hit = (n: number, resource: 'instructor' | 'vehicle', resource_id: string) => ({
    resource, resource_id, schedule_id: `s${n}`, schedule_type: 'THEORY', item_start_at: '2026-12-24T00:30:00Z', start_at: '2026-12-24T01:00:00Z', end_at: '2026-12-24T02:00:00Z',
  });
  it('counts a clashing session once and names the teacher first', () => {
    expect(conflictMessage([hit(1, 'vehicle', 'x1'), hit(1, 'instructor', 'g1'), hit(2, 'vehicle', 'x1')], options)).toBe(
      'Trùng lịch 2 buổi: 24/12/2026: Thầy Mẫu đã có buổi Lý thuyết 08:00–09:00; 24/12/2026: xe 49A-001 đã có buổi Lý thuyết 08:00–09:00. Đổi giờ, đổi giáo viên hoặc xe, hoặc đánh dấu "Vẫn lưu khi trùng lịch".',
    );
  });
  it('shows four clashes at most', () => {
    expect(conflictMessage([1, 2, 3, 4, 5].map((n) => hit(n, 'vehicle', 'x1')), options)).toMatch(/^Trùng lịch 5 buổi: .*; …\. Đổi giờ/);
  });
});

describe('plan text', () => {
  const item = { seq: 1, student_name: 'Học viên Một', course_name: 'Khoá B 01', lead_name: 'Thầy Mẫu', lead_phone: '0900000000', lead_has_zalo: true, from_date: '2026-12-25', to_date: '2026-12-27', shift: '07:30–09:30', cabin_no: 1, dat_km: 0, dat_done: false };
  const plan: SchedulePlan = { id: 'p', code: 'CAB-01', kind: 'CABIN', start_date: '2026-12-25', shifts: ['07:30–09:30'], items: [item, { ...item, seq: 2, student_name: 'Học viên Hai', lead_name: undefined, lead_phone: undefined, lead_has_zalo: false }] };
  it('writes one message per contact', () => {
    expect(cabinMessage(plan)).toBe(
      'Gửi thầy Thầy Mẫu · 0900000000 · Zalo:\n- Học viên Một: 25/12/2026 ca 07:30–09:30, cabin số 1\n\nGửi thầy —:\n- Học viên Hai: 25/12/2026 ca 07:30–09:30, cabin số 1',
    );
  });
  it('adds the automatic vehicle column only when the plan has one', () => {
    expect(datTable(plan).headers).not.toContain('Xe số tự động');
    const table = datTable({ ...plan, vehicle_plate: '49A-002', auto_vehicle_plate: '49A-003' });
    expect(table.headers.slice(-3)).toEqual(['Xe DAT', 'Xe số tự động', 'Ngày chạy']);
    expect(table.rows[0]?.slice(-3)).toEqual(['49A-002', '49A-003', '25/12/2026-27/12/2026']);
  });
});
