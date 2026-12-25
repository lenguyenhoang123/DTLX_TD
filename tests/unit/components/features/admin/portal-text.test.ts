import { describe, expect, it } from 'vitest';
import type { ExamCandidateView, ProgressView, Schedule } from '@/api/models';
import { latestMove } from '@/components/features/admin/portals/investor/latest-move';
import { practiceText, progressItems } from '@/components/features/admin/portals/portal-progress';
import { sessionText, sessionTime, weekRange } from '@/components/features/admin/portals/portal-schedule-text';
import { resultText } from '@/components/features/admin/portals/student/exam-result';
import { studentSlots } from '@/components/features/admin/portals/teacher/teacher-slots';

const view = {
  domains: {
    theory: { state: 'met', actual_hours: 90, required_hours: 90 },
    cabin: { state: 'not_applicable', required_hours: 3 },
    dat_km: { state: 'below', actual_km: 320, required_km: 810 },
    dat_night: { state: 'below', required_hours: 4 },
  },
} as unknown as ProgressView;

describe('Tiến độ trên cổng', () => {
  it('bỏ nội dung hạng này không yêu cầu, thiếu số liệu tính là 0', () => {
    expect(progressItems(view).map((x) => [x.key, x.actual, x.required])).toEqual([
      ['theory', 90, 90], ['dat_km', 320, 810], ['dat_night', 0, 4],
    ]);
    expect(practiceText(view)).toBe('DAT 320/810 km · đêm 0/4 giờ');
  });
});

describe('Lịch trên cổng', () => {
  const lesson = {
    id: '1', schedule_type: 'THEORY', start_at: '2026-12-27T17:30:00Z', end_at: '2026-12-27T20:00:00Z',
    course_name: 'Khoá B-01', vehicle_plate: '60A-1', meta: { location: 'Phòng 2' },
  } as unknown as Schedule;
  it('ghi thứ, ngày, giờ theo giờ Việt Nam', () => {
    expect(sessionTime(lesson)).toBe('T2 28/12 · 00:30–03:00');
    expect(sessionText(lesson)).toBe('Lý thuyết · Khoá B-01 · xe 60A-1 · Phòng 2');
  });
  it('bảy ngày tới tính cả hôm nay', () => {
    expect(weekRange(new Date('2026-12-28T18:00:00Z'))).toEqual({ from: '2026-12-29', to: '2027-01-04' });
  });
  it('mỗi học viên lấy lượt DAT, cabin gần nhất chưa qua', () => {
    const plan = (extra: object) => ({ plan_id: 'p', participants: [{ enrollment_id: 'e1' }], ...extra }) as unknown as Schedule;
    const slots = studentSlots([
      plan({ schedule_type: 'DAT', start_at: '2027-01-05T00:00:00Z', end_at: '2027-01-06T10:00:00Z', vehicle_plate: '60A-9' }),
      plan({ schedule_type: 'DAT', start_at: '2026-12-01T00:00:00Z', end_at: '2026-12-02T10:00:00Z', vehicle_plate: '60A-0' }),
      plan({ schedule_type: 'CABIN', start_at: '2026-12-26T00:00:00Z', meta: { shift: '7:00–9:00', machine_no: 2 } }),
      { schedule_type: 'DAT', start_at: '2026-12-25T00:00:00Z', participants: [{ enrollment_id: 'e2' }] } as unknown as Schedule,
    ], '2026-12-24');
    expect(slots.get('e1')).toEqual({ dat: 'Lịch DAT 05/01/2027 – 06/01/2027 · 60A-9', cabin: 'Cabin 26/12/2026 7:00–9:00 · cabin số 2' });
    expect(slots.has('e2')).toBe(false);
  });
});

describe('Kết quả và lịch sử', () => {
  it('ghi điểm từng phần theo thứ tự thi', () => {
    expect(resultText({ result_status: 'FAIL', scores: { SH: { score: 60, result: 'FAIL' }, LT: { score: 27, result: 'PASS' } } } as unknown as ExamCandidateView))
      .toBe('Lý thuyết 27 (đạt), Sa hình 60 (không đạt)');
    expect(resultText({ result_status: 'ABSENT' } as ExamCandidateView)).toBe('Vắng thi');
  });
  it('lấy lần vào ra mới nhất, chưa có thì lấy ngày vào làm', () => {
    expect(latestMove({ history: [{ to: 'ACTIVE', at: '2026-01-01' }, { to: 'PAUSED', at: '2026-05-01' }] } as never)).toMatchObject({ label: 'Ra', active: false });
    expect(latestMove({ hired_at: '2025-01-01' })).toMatchObject({ label: 'Vào', date: '2025-01-01' });
    expect(latestMove({})).toBeNull();
  });
});
