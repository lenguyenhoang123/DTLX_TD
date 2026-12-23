import { z } from 'zod';

const kmField = z
  .string()
  .trim()
  .min(1, 'Vui lòng nhập số km')
  .refine((v) => /^\d+$/.test(v), 'Số km phải là số nguyên không âm');

export const odometerSchema = z.object({
  km: kmField,
  recorded_at: z.string(),
  note: z.string().max(500, 'Ghi chú tối đa 500 ký tự'),
});
export type OdometerFormValues = z.infer<typeof odometerSchema>;

export const correctionSchema = z.object({
  km: kmField,
  reason: z
    .string()
    .trim()
    .min(1, 'Bắt buộc nhập lý do hiệu chỉnh')
    .max(500),
  recorded_at: z.string(),
  note: z.string().max(500, 'Ghi chú tối đa 500 ký tự'),
});
export type CorrectionFormValues = z.infer<typeof correctionSchema>;

export const recordSchema = z.object({
  performed_at: z.string().min(1, 'Chọn ngày bảo dưỡng'),
  km_at_service: kmField,
  next_interval_km: z.string().refine((value) => value === '' || (/^\d+$/.test(value) && Number(value) > 0 && Number(value) <= 1000000), 'Nhập chu kỳ từ 1 đến 1.000.000 km').optional(),
  work_content: z
    .string()
    .trim()
    .min(1, 'Nhập nội dung công việc')
    .max(2000),
  location: z.string().max(200),
  cost: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d+$/.test(v), 'Chi phí phải là số không âm'),
  invoice_id: z.string(),
  note: z.string().max(500, 'Ghi chú tối đa 500 ký tự'),
});
export type RecordFormValues = z.infer<typeof recordSchema>;

export const maintConfigSchema = z
  .object({
    interval_km: z
      .string()
      .trim()
      .refine(
        (v) => v === '' || (/^\d+$/.test(v) && Number(v) > 0),
        'Chu kỳ phải là số nguyên dương (để trống = dùng mặc định)',
      ),
    warn_km: z
      .string()
      .trim()
      .refine(
        (v) => v === '' || /^\d+$/.test(v),
        'Ngưỡng cảnh báo phải là số không âm',
      ),
  })
  .refine(
    (v) =>
      v.interval_km === '' ||
      v.warn_km === '' ||
      Number(v.warn_km) < Number(v.interval_km),
    {
      message: 'Ngưỡng cảnh báo phải nhỏ hơn chu kỳ bảo dưỡng',
      path: ['warn_km'],
    },
  );
export type MaintConfigFormValues = z.infer<typeof maintConfigSchema>;
