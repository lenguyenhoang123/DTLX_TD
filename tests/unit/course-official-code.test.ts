import { describe, expect, it } from 'vitest';
import { formSchema } from '@/components/features/admin/courses/course.schema';
import { actionLabel, fieldLabel, formatAuditValue } from '@/lib/audit-labels';

const courseForm = (official_code?: string) =>
  formSchema.safeParse({
    name: 'Khóa mẫu',
    license_class: 'B',
    campus_code: 'CS1',
    official_code,
    start_date: '',
    end_date: '',
    target_students: '',
    status: 'OPEN',
  });

describe('mã chính thức của khóa học', () => {
  it('cho phép không gửi trường mã chính thức', () => {
    expect(courseForm().success).toBe(true);
  });

  it('cho phép để trống để hệ thống tự cấp mã', () => {
    expect(courseForm('').success).toBe(true);
  });

  it('chấp nhận mã mới gồm 5 chữ số, K và 6 chữ số', () => {
    expect(courseForm('12345K123456').success).toBe(true);
  });

  it('chấp nhận mẫu mã cũ gồm 2 chữ số, 1 chữ cái và 3–4 chữ số sau K', () => {
    expect(courseForm('12345K12A3456').success).toBe(true);
    expect(courseForm('12345K12A345').success).toBe(true);
  });

  it('chuẩn hóa mã nhập thường thành chữ hoa', () => {
    expect(courseForm(' 12345k12a345 ')).toMatchObject({
      success: true,
      data: { official_code: '12345K12A345' },
    });
  });

  it('từ chối mã không đúng độ dài hoặc thiếu phần chữ cái ở mẫu cũ', () => {
    expect(courseForm('1234K123456').success).toBe(false);
    expect(courseForm('12345K12345').success).toBe(false);
    expect(courseForm('12345K12AB345').success).toBe(false);
  });
});

describe('nhãn nhật ký FE-5', () => {
  it('hiện tên thao tác cấp mã', () => {
    expect(actionLabel('OFFICIAL_CODE_ASSIGN')).toBe('Cấp mã chính thức');
  });

  it.each([
    ['official_code', 'Mã chính thức'],
    ['students_assigned', 'Số học viên được cấp mã'],
    ['students_total', 'Tổng số học viên'],
    ['gender', 'Giới tính'],
    ['id_document_type', 'Loại giấy tờ'],
    ['cccd_issued_at', 'Ngày cấp giấy tờ'],
    ['cccd_issued_place', 'Nơi cấp giấy tờ'],
    ['email', 'Email'],
    ['data_consent_at', 'Ngày đồng ý xử lý dữ liệu'],
    ['existing_license_issued_place', 'Nơi cấp GPLX đã có'],
    ['safe_driving_years', 'Số năm lái xe an toàn'],
    ['license_revoked', 'Bị tước GPLX'],
    ['theory_mode', 'Hình thức học lý thuyết'],
  ])('hiện nhãn của trường %s', (field, label) => {
    expect(fieldLabel(field)).toBe(label);
  });

  it.each([
    ['id_document_type', 'CCCD', 'CCCD'],
    ['id_document_type', 'PASSPORT', 'Hộ chiếu'],
    ['theory_mode', 'CENTER', 'Tập trung'],
    ['theory_mode', 'REMOTE', 'Từ xa'],
  ])('định dạng giá trị %s = %s', (field, value, label) => {
    expect(formatAuditValue(field, value)).toBe(label);
  });
});
