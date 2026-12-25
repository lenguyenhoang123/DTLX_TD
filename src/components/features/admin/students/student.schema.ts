import { z } from 'zod';

export const studentSchema = z.object({
  code: z.string().trim().max(50, 'Tối đa 50 ký tự'),
  official_code: z.string().trim(),
  full_name: z.string().trim().min(1, 'Vui lòng nhập họ tên'),
  cccd_number: z.string().trim(),
  gender: z.enum(['Nam', 'Nữ', 'Khác']).or(z.literal('')),
  id_document_type: z.enum(['CCCD', 'PASSPORT']),
  cccd_issued_at: z.string(),
  cccd_issued_place: z.string().max(150, 'Tối đa 150 ký tự'),
  email: z.string().trim().email('Email không hợp lệ').or(z.literal('')),
  data_consent: z.boolean(),
  birth_year: z.string(),
  phone: z.string().max(20, 'Tối đa 20 ký tự'),
  address: z.string(),
}).superRefine((values, context) => {
  const validIdentity = values.cccd_number === '' || (values.id_document_type === 'CCCD'
    ? /^[0-9]{12}$/.test(values.cccd_number)
    : /^[a-zA-Z0-9]{6,20}$/.test(values.cccd_number));
  if (!validIdentity) context.addIssue({ code: 'custom', path: ['cccd_number'], message: values.id_document_type === 'CCCD' ? 'Số căn cước phải gồm đúng 12 chữ số' : 'Số hộ chiếu phải gồm 6–20 chữ hoặc số' });
});

export type StudentFormValues = z.infer<typeof studentSchema>;
