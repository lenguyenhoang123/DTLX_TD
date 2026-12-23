import { z } from 'zod';
import type { DocType } from '@/components/features/admin/enrollments/document-types';

export const intakeSchema = z.object({
  qr_data: z.string(),
  code: z.string().trim().max(50, 'Tối đa 50 ký tự'),
  full_name: z.string().trim().min(1, 'Vui lòng nhập họ tên').max(150),
  cccd_number: z.string().trim().regex(/^(?:[0-9]{12})?$/, 'Số căn cước phải gồm đúng 12 chữ số'),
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
});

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
