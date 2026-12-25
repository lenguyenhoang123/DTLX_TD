import { z } from 'zod';

export const formSchema = z
  .object({
    name: z.string().trim().min(1, 'Vui lòng nhập tên khoá').max(200),
    license_class: z.string().trim().min(1, 'Chọn hạng đào tạo').max(30),
    campus_code: z.string().max(20).optional(),
    official_code: z
      .string()
      .trim()
      .toUpperCase()
      .refine(
        (value) =>
          value === '' || /^[0-9]{5}K(?:[0-9]{6}|[0-9]{2}[A-Z][0-9]{3,4})$/.test(value),
        'Nhập 5 chữ số, chữ K và 6 chữ số; mã cũ dùng 2 chữ số, 1 chữ cái và 3–4 chữ số sau K.',
      )
      .optional(),
    start_date: z.string(),
    end_date: z.string(),
    target_students: z.string(),
    status: z.enum(['OPEN', 'CLOSED']),
  })
  .refine(
    (v) => !v.start_date || !v.end_date || v.end_date >= v.start_date,
    { path: ['end_date'], message: 'Ngày bế giảng phải sau ngày khai giảng' },
  );

export type FormValues = z.infer<typeof formSchema>;
