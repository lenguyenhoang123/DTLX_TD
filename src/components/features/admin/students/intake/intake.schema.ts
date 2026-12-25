import { z } from 'zod';
import type { DocType } from '@/components/features/admin/enrollments/document-types';

export const intakeSchema = z.object({
  qr_data: z.string(),
  code: z.string().trim().max(50, 'Tối đa 50 ký tự'),
  full_name: z.string().trim().min(1, 'Vui lòng nhập họ tên').max(150, 'Họ tên tối đa 150 ký tự'),
  cccd_number: z.string().trim(),
  gender: z.enum(['', 'Nam', 'Nữ', 'Khác']),
  id_document_type: z.enum(['CCCD', 'PASSPORT']),
  cccd_issued_at: z.string(),
  cccd_issued_place: z.string().trim().max(150, 'Nơi cấp tối đa 150 ký tự'),
  email: z.string().trim().email('Email không hợp lệ').or(z.literal('')),
  data_consent: z.boolean(),
  birth_year: z.string(),
  phone: z.string().max(20, 'Tối đa 20 ký tự'),
  address: z.string(),
  course_id: z.string().min(1, 'Chọn khoá'),
  investor_id: z.string(),
  // [Alignment-02 §7/HDSD §11.1] Hai vai trò riêng biệt: giáo viên
  // phụ trách (instructor_id) và đầu mối nộp hồ sơ
  // (contact_instructor_id — lịch cabin/DAT xếp theo đầu mối).
  instructor_id: z.string(),
  contact_instructor_id: z.string(),
  health_check_date: z.string(),
  existing_license_no: z.string().trim().max(50, 'Tối đa 50 ký tự'),
  existing_license_class: z.string().trim().max(20, 'Tối đa 20 ký tự'),
  existing_license_issued_at: z.string(),
  existing_license_expires_at: z.string(),
  existing_license_issued_place: z.string().trim().max(150, 'Nơi cấp GPLX tối đa 150 ký tự'),
  safe_driving_years: z.string().refine((value) => {
    if (!value.trim()) return true;
    const years = Number(value);
    return Number.isInteger(years) && years >= 0 && years <= 60;
  }, 'Số năm lái xe an toàn phải từ 0 đến 60'),
  license_revoked: z.enum(['', 'false', 'true']),
  theory_mode: z.enum(['CENTER', 'REMOTE']),
}).superRefine((values, ctx) => {
  if (!values.cccd_number) return;
  const valid = values.id_document_type === 'PASSPORT'
    ? /^[A-Za-z0-9]{6,20}$/.test(values.cccd_number)
    : /^[0-9]{12}$/.test(values.cccd_number);
  if (!valid) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['cccd_number'],
      message: values.id_document_type === 'PASSPORT'
        ? 'Số hộ chiếu phải gồm 6–20 chữ hoặc số'
        : 'Số căn cước phải gồm đúng 12 chữ số',
    });
  }
});

export function intakeFullNameError(value: string, existingStudent: boolean): string | undefined {
  return !existingStudent && value.trim().length > 50
    ? 'Họ tên tối đa 50 ký tự'
    : undefined;
}

export type IntakeValues = z.infer<typeof intakeSchema>;

// Giấy tờ đánh dấu đã nhận lúc tiếp nhận — đúng danh mục §11.1.

export const INTAKE_RECEIVED_DOCS: DocType[] = [
  'portrait',
  'cccd',
  'health_check',
  'application_form',
  'commitment',
  'training_contract',
];
