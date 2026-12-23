import { describe, expect, it } from 'vitest';
import { auditRecordPath, auditRecordTarget } from './audit-record-link';

describe('audit-record-link', () => {
  it('mỗi loại dữ liệu mở đúng trang và đúng tham số', () => {
    expect(auditRecordTarget('students')).toEqual({ page: 'students', param: 'student' });
    expect(auditRecordTarget('instructors')).toEqual({ page: 'teachers', param: 'instructor' });
    expect(auditRecordTarget('financial_transactions')).toEqual({
      page: 'transactions',
      param: 'transaction',
    });
    expect(auditRecordTarget('khong_biet')).toBeUndefined();
  });

  it('dựng đường dẫn kèm mã hồ sơ, thiếu mã thì thôi', () => {
    expect(auditRecordPath('students', 'abc')).toBe('/students?student=abc');
    expect(auditRecordPath('courses', 'c 1')).toBe('/courses?course=c%201');
    expect(auditRecordPath('students', undefined)).toBeUndefined();
    expect(auditRecordPath('khong_biet', 'abc')).toBeUndefined();
    expect(auditRecordPath('vehicles', 'v1', (page) => `/demo/${page}`)).toBe(
      '/demo/vehicles?vehicle=v1',
    );
  });
});
