/** vi-VN date/datetime helpers used across admin detail views. */
export function fmtDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function fmtDateTime(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString('vi-VN');
}

/** VNĐ nguyên — BE trả int64; không dùng số thực để tính tiền. */
export function fmtMoney(value?: number | null): string {
  return `${(value ?? 0).toLocaleString('vi-VN')}đ`;
}

/**
 * Biển số xe VN: "36h12345" → "36H-123.45", "51ld1234" → "51LD-1234".
 * Biển ngoài mẫu ô tô (ngoại giao, quân sự...) giữ nguyên — chỉ uppercase.
 */
export function formatPlate(value?: string | null): string {
  if (!value) return '';
  const raw = value.toUpperCase().replace(/[^0-9A-Z]/g, '');
  const m = /^(\d{2}[A-Z]{1,2})(\d{4,5})$/.exec(raw);
  if (!m) return value.toUpperCase().trim();
  const serial = m[2];
  return serial.length === 5
    ? `${m[1]}-${serial.slice(0, 3)}.${serial.slice(3)}`
    : `${m[1]}-${serial}`;
}

/** Định dạng các chuỗi tiền chưa có dấu phân cách nghìn (vd: 6000000đ → 6.000.000đ). */
export function fmtInlineMoney(text?: string | null): string {
  if (!text) return '';
  return text.replace(/\b(\d{4,})(đ)\b/g, (_, num: string, unit: string) => {
    const n = Number(num);
    return Number.isFinite(n) ? `${n.toLocaleString('vi-VN')}${unit}` : `${num}${unit}`;
  });
}

/** Phương thức thanh toán nội bộ (BC-05 §9) — mirror enum BE/OpenAPI. */
export const PAYMENT_METHODS: Record<string, string> = {
  CASH: 'Tiền mặt',
  TRANSFER: 'Chuyển khoản',
  CARD: 'Thẻ',
  EWALLET: 'Ví điện tử',
};

/** Nhãn 5 chỉ số tiến độ BC-03 §6 (+ practice khi snapshot có practice_hours). */
export const DOMAIN_LABELS: Record<string, string> = {
  theory: 'Lý thuyết (giờ)',
  cabin: 'Cabin (giờ)',
  dat_km: 'Đường trường (km)',
  dat_night: 'DAT ban đêm (giờ)',
  dat_auto: 'ĐT số tự động (giờ)',
  practice: 'Thực hành (giờ)',
};
export const DOMAIN_ORDER = ['theory', 'cabin', 'dat_km', 'dat_night', 'dat_auto', 'practice'];

export function domainLabel(key: string): string {
  return DOMAIN_LABELS[key] ?? key;
}

/** Document category → nhãn hiển thị (dùng chung documents + portal). */
export const CATEGORY_LABELS: Record<string, string> = {
  LESSON_PLAN: 'Giáo án',
  TEXTBOOK: 'Giáo trình',
  FORM_TEMPLATE: 'Mẫu biểu',
  REGULATION: 'Văn bản quy định',
  ATTACHMENT: 'Tài liệu đính kèm',
  OTHER: 'Khác',
  TEMPLATE: 'Mẫu (cũ)',
};

// Use A06 canonical enrollment workflow labels.
export { WORKFLOW_STEP_LABELS as WORKFLOW_STEPS } from '@/lib/workflow-steps';
