import { z } from 'zod';

export const studentSchema = z.object({
  code: z.string().trim().max(50, 'Tối đa 50 ký tự'),
  full_name: z.string().trim().min(1, 'Vui lòng nhập họ tên').max(150),
  cccd_number: z.string().trim().regex(/^(?:[0-9]{12})?$/, 'Số căn cước phải gồm đúng 12 chữ số'),
  birth_year: z.string(),
  phone: z.string().max(20, 'Tối đa 20 ký tự'),
  address: z.string(),
});

export type StudentFormValues = z.infer<typeof studentSchema>;
