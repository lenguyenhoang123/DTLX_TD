import { describe, expect, it } from 'vitest';
import { studentSchema } from '@/components/features/admin/students/student.schema';

const validStudent = {
  code: '',
  official_code: '',
  full_name: 'Nguyễn An',
  cccd_number: '012345678901',
  gender: 'Nam',
  id_document_type: 'CCCD',
  cccd_issued_at: '',
  cccd_issued_place: '',
  email: '',
  data_consent: false,
  birth_year: '',
  phone: '',
  address: '',
};

describe('student identity document validation', () => {
  it('requires exactly 12 digits for a citizen identity card', () => {
    expect(studentSchema.safeParse({ ...validStudent, cccd_number: '12345678901' }).success).toBe(false);
    expect(studentSchema.safeParse(validStudent).success).toBe(true);
  });

  it('accepts only 6 to 20 letters or digits for a passport', () => {
    expect(studentSchema.safeParse({ ...validStudent, id_document_type: 'PASSPORT', cccd_number: 'A12345' }).success).toBe(true);
    expect(studentSchema.safeParse({ ...validStudent, id_document_type: 'PASSPORT', cccd_number: 'AB-12345' }).success).toBe(false);
    expect(studentSchema.safeParse({ ...validStudent, id_document_type: 'PASSPORT', cccd_number: '12345' }).success).toBe(false);
  });
});
