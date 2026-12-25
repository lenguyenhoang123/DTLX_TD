import { describe, expect, it } from 'vitest';
import { examRequestFormHtml, studentProfileFormHtml } from '@/lib/student-forms';

const student = {
  full_name: 'Học viên mẫu',
  gender: 'Nữ',
  cccd_issued_at: '2024-03-05',
  cccd_issued_place: 'Nơi cấp mẫu',
};

describe('mẫu in lấy thông tin hồ sơ học viên', () => {
  it('phiếu học viên điền giới tính', () => {
    expect(studentProfileFormHtml(student)).toContain('Nam, Nữ: <b>Nữ</b>');
    expect(studentProfileFormHtml({ full_name: student.full_name })).toMatch(/Nam, Nữ: [.…]/);
  });

  it('đơn đề nghị sát hạch điền ngày cấp, nơi cấp', () => {
    const html = examRequestFormHtml(student);
    expect(html).toContain('Ngày cấp: 05/03/2024');
    expect(html).toContain('Nơi cấp: <b>Nơi cấp mẫu</b>');
  });
});
