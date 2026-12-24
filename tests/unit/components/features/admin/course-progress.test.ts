import { describe, expect, it } from 'vitest';
import {
  courseStage,
  editableStages,
  filledStages,
  planLines,
  report1State,
} from '@/components/features/admin/courses/course-progress';
import { report1DocumentHtml } from '@/components/features/admin/courses/report1/report1-document';

const course = { status: 'OPEN', start_date: '2027-01-20', end_date: '2027-04-20' } as const;

describe('trạng thái khoá học', () => {
  it('suy bốn trạng thái từ ngày, tính cả ngày đầu và ngày cuối', () => {
    expect(courseStage(course, '2027-01-19').label).toBe('Sắp khai giảng');
    expect(courseStage(course, '2027-01-20').label).toBe('Đang học');
    expect(courseStage(course, '2027-04-20').label).toBe('Đang học');
    expect(courseStage(course, '2027-04-21').label).toBe('Đã bế giảng');
    expect(courseStage({ ...course, status: 'CLOSED' }, '2027-02-01').label).toBe('Đã kết thúc');
    expect(courseStage({ status: 'OPEN', start_date: null }, '2027-02-01').label).toBe('Chưa có lịch');
  });

  it('Báo cáo 1 nhắc hạn trước khai giảng 7 ngày, gửi rồi thì thôi', () => {
    expect(report1State(course, '2027-01-01')).toEqual({ label: 'Chưa gửi', tone: 'warn', note: 'Hạn gửi 13/01/2027' });
    expect(report1State(course, '2027-01-06').tone).toBe('bad');
    expect(report1State(course, '2027-01-13').note).toBe('Hạn gửi 13/01/2027');
    expect(report1State(course, '2027-01-14').note).toBe('Quá hạn gửi 13/01/2027');
    expect(report1State({ ...course, report1_status: 'APPROVED' }, '2027-01-14').tone).toBe('bad');
    expect(
      report1State({ ...course, report1_status: 'FILED', report1_submitted_at: '2027-01-10T03:00:00Z' }, '2027-02-01'),
    ).toEqual({ label: 'Đã gửi Sở', tone: 'good', note: 'Lập 10/01/2027' });
  });
});

describe('kế hoạch đào tạo', () => {
  it('hiện bốn mốc đúng thứ tự, thiếu ngày coi như chưa lập', () => {
    expect(planLines([{ type: 'THEORY', hours: 90 }])).toEqual([]);
    expect(
      planLines([
        { type: 'GRADUATION', start_at: '2027-04-20' },
        { type: 'THEORY', start_at: '2027-01-20', end_at: '2027-02-10' },
      ]),
    ).toEqual(['Lý thuyết 20/01/2027 – 10/02/2027', 'Tốt nghiệp 20/04/2027']);
  });

  it('biểu mẫu sửa giữ giai đoạn đã lưu, mốc bỏ trống không được lưu', () => {
    const saved = [{ type: 'CABIN' as const, hours: 2 }, { type: 'THEORY' as const, hours: 0 }];
    const form = editableStages(saved);
    expect(form.map((s) => s.type)).toEqual(['CABIN', 'THEORY', 'PRACTICE_YARD', 'DAT', 'GRADUATION']);
    expect(filledStages(form)).toEqual(saved);
  });
});

describe('văn bản Báo cáo 1', () => {
  const data = {
    course: { name: 'Khoá <b>', license_class: 'B' },
    center: { name: 'Trung tâm Mẫu' },
    students: [{
      full_name: 'Học viên Mẫu', cccd_number: '012345678901', address: 'Xã mẫu', existing_license_class: 'A1',
      missing: ['health_check_date', 'instructor_id'],
    }],
    instructors: [{ full_name: 'GV Mẫu', instructor_type: 'PRACTICE', cert_expires_at: '2027-05-01' }],
  };

  it('xem trước che căn cước và nơi cư trú, bản in có đủ', () => {
    const preview = report1DocumentHtml(data, { full: false });
    expect(preview).not.toContain('012345678901');
    expect(preview).not.toContain('Xã mẫu');
    const print = report1DocumentHtml(data, { full: true });
    expect(print).toContain('012345678901');
    expect(print).toContain('Xã mẫu');
  });

  it('không lộ mã thô, không chèn được HTML', () => {
    const html = report1DocumentHtml(data, { full: false });
    expect(html).toContain('Thực hành');
    expect(html).toContain('Thiếu: giấy khám SK, giáo viên phụ trách');
    expect(html).toContain('Khoá &lt;b&gt;');
    expect(html).not.toMatch(/PRACTICE|health_check_date|instructor_id/);
  });
});
