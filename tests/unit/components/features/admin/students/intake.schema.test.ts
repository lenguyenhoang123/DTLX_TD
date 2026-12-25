import { describe, expect, it } from 'vitest';
import { intakeFullNameError, intakeSchema } from '@/components/features/admin/students/intake/intake.schema';

const base = {
  qr_data: '',
  code: '',
  full_name: 'Nguyen Van A',
  cccd_number: '012345678901',
  gender: 'Nam',
  id_document_type: 'CCCD' as const,
  cccd_issued_at: '',
  cccd_issued_place: '',
  email: '',
  data_consent: false,
  birth_year: '',
  phone: '',
  address: '',
  course_id: 'course-1',
  investor_id: '',
  instructor_id: '',
  contact_instructor_id: '',
  health_check_date: '',
  existing_license_no: '',
  existing_license_class: '',
  existing_license_issued_at: '',
  existing_license_expires_at: '',
  existing_license_issued_place: '',
  safe_driving_years: '',
  license_revoked: '' as const,
  theory_mode: 'CENTER' as const,
};

describe('intakeSchema', () => {
  it('giới hạn họ tên tạo mới ở 50 ký tự và giữ dữ liệu học viên hiện có', () => {
    expect(intakeFullNameError('a'.repeat(51), false)).toBe('Họ tên tối đa 50 ký tự');
    expect(intakeFullNameError('a'.repeat(51), true)).toBeUndefined();
  });

  it('kiểm tra căn cước đúng 12 chữ số', () => {
    expect(intakeSchema.safeParse({ ...base, cccd_number: '01234567890' }).success).toBe(false);
    expect(intakeSchema.safeParse({ ...base, cccd_number: '012345678901' }).success).toBe(true);
  });

  it('kiểm tra hộ chiếu dài 6 đến 20 chữ hoặc số', () => {
    expect(intakeSchema.safeParse({ ...base, id_document_type: 'PASSPORT', cccd_number: 'A1234' }).success).toBe(false);
    expect(intakeSchema.safeParse({ ...base, id_document_type: 'PASSPORT', cccd_number: 'A123456' }).success).toBe(true);
    expect(intakeSchema.safeParse({ ...base, id_document_type: 'PASSPORT', cccd_number: 'A'.repeat(21) }).success).toBe(false);
  });

  it('giới hạn số năm lái xe an toàn từ 0 đến 60', () => {
    expect(intakeSchema.safeParse({ ...base, safe_driving_years: '-1' }).success).toBe(false);
    expect(intakeSchema.safeParse({ ...base, safe_driving_years: '61' }).success).toBe(false);
    expect(intakeSchema.safeParse({ ...base, safe_driving_years: '60' }).success).toBe(true);
  });
});
