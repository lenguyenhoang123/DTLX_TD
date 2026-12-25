import { describe, expect, it } from 'vitest';
import {
  courseStage,
  editableStages,
  filledStages,
  planLines,
  report1State,
} from '@/components/features/admin/courses/course-progress';
import { report1DocumentHtml } from '@/components/features/admin/courses/report1/report1-document';
import { wordHtml } from '@/lib/download';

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

  const deadlines = {
    ...course,
    report1_internal_due: '2027-01-13',
    report1_legal_due: '2027-01-29',
  };

  it.each([
    ['2027-01-01', 'warn', 'Hạn nội bộ 13/01/2027'],
    ['2027-01-13', 'warn', 'Hạn nội bộ 13/01/2027'],
    ['2027-01-14', 'warn', 'Đã qua mốc nội bộ, hạn gửi Sở 29/01/2027'],
    ['2027-01-29', 'warn', 'Đã qua mốc nội bộ, hạn gửi Sở 29/01/2027'],
    ['2027-01-30', 'bad', 'Quá hạn gửi Sở 29/01/2027'],
  ])('hiện đúng hạn Báo cáo 1 vào %s', (today, tone, note) => {
    expect(report1State(deadlines, today)).toEqual({ label: 'Chưa gửi', tone, note });
  });

  it('giữ trạng thái duyệt và không nhắc hạn khi khoá đã đóng hoặc thiếu hạn', () => {
    expect(report1State({ ...deadlines, report1_status: 'SUBMITTED' }, '2027-01-15')).toEqual({
      label: 'Chờ duyệt', tone: 'warn', note: 'Đã qua mốc nội bộ, hạn gửi Sở 29/01/2027',
    });
    expect(report1State({ ...deadlines, report1_status: 'APPROVED' }, '2027-01-30')).toEqual({
      label: 'Đã duyệt, chưa gửi', tone: 'bad', note: 'Quá hạn gửi Sở 29/01/2027',
    });
    expect(report1State({ ...deadlines, status: 'CLOSED' }, '2027-02-01')).toEqual({
      label: 'Chưa gửi', tone: 'warn', note: undefined,
    });
    expect(report1State(course, '2027-02-01')).toEqual({
      label: 'Chưa gửi', tone: 'warn', note: undefined,
    });
    expect(report1State({ ...deadlines, report1_legal_due: null }, '2027-02-01').note).toBeUndefined();
  });

  it('không nhắc hạn khi đã gửi Sở', () => {
    expect(report1State({
      ...deadlines,
      report1_status: 'FILED',
      report1_submitted_at: '2027-01-10T03:00:00Z',
    }, '2027-02-01')).toEqual({ label: 'Đã gửi Sở', tone: 'good', note: 'Lập 10/01/2027' });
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
      enrollment_id: 'e1', student_code: 'HV001', complete: false,
      full_name: 'Học viên Mẫu', cccd_number: '012345678901', address: 'Xã mẫu', existing_license_class: 'A1',
      missing: ['health_check_date', 'instructor_id'],
    }],
    instructors: [{ full_name: 'GV Mẫu', instructor_type: 'PRACTICE', cert_expires_at: '2027-05-01' }],
  };

  it('văn bản tải có đủ dữ liệu và khai báo khổ giấy', () => {
    const print = report1DocumentHtml(data);
    expect(print).toContain('012345678901');
    expect(print).toContain('Xã mẫu');
    expect(wordHtml(print)).toContain('@page Trang{size:21cm 29.7cm');
    expect(wordHtml(print, true)).toContain('mso-page-orientation:landscape');
  });

  it('escape dữ liệu HTML và nhãn hồ sơ', () => {
    const html = report1DocumentHtml(data);
    expect(html).toContain('Thực hành');
    expect(html).toContain('Thiếu: giấy khám SK, giáo viên phụ trách');
    expect(html).toContain('Khoá &lt;b&gt;');
    expect(html).not.toMatch(/PRACTICE|health_check_date|instructor_id/);
  });
});
