import type { PeriodFinanceReport200Data as Report } from '@/api/models';
import { fmtMoney } from '../../format';
import { VOUCHER_CATEGORIES } from '../vouchers/voucher-meta';

export const unavailable = 'Tài khoản chưa có quyền xem';
export const missing = 'Chưa có dữ liệu';
export const money = (value?: number | null) => value == null ? missing : fmtMoney(value);
export const number = (value?: number | null) => value == null ? missing : value.toLocaleString('vi-VN', { maximumFractionDigits: 1 });

export function comparison(current?: number | null, previous?: number | null) {
  if (current == null || previous == null) return missing;
  if (previous === 0) return 'Năm trước chưa có số liệu';
  const change = (current - previous) / Math.abs(previous) * 100;
  return `${change < 0 ? '↓' : change > 0 ? '↑' : '→'} ${number(Math.abs(change))}% so với năm trước`;
}

export const categories: Record<string, string> = { TUITION_SUBMISSION: 'Thu từ phiếu nộp hồ sơ', VEHICLE_INVOICE: 'Chi phí xe', PAYROLL_SALARY: 'Lương và thù lao' };
export const kinds: Record<string, string> = { EXAM: 'Lệ phí sát hạch', RETAKE: 'Phí thi lại, vắng thi', GRADUATION: 'Lệ phí xét tốt nghiệp', YARD: 'Phí tập sân sát hạch', TAX: 'Thuế thu nhập doanh nghiệp', OTHER: 'Khoản thu hộ khác' };

export function composition(periods: NonNullable<Report>['periods'], key: 'revenue_by_category' | 'expense_by_category', total: number) {
  const grouped = new Map<string, number>();
  for (const period of periods) {
    for (const [code, amount] of Object.entries(period[key] ?? {})) {
      const label = VOUCHER_CATEGORIES[code]?.label ?? categories[code] ?? 'Khoản khác';
      grouped.set(label, (grouped.get(label) ?? 0) + Number(amount));
    }
  }
  return [...grouped].sort((a,b) => b[1] - a[1]).map(([label, amount]) => ({ label, amount, share: total ? amount / total * 100 : null }));
}

