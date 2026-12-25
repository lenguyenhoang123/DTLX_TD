import type { SchedulePlan, SchedulePlanItem } from '@/api/models';
import type { ClipboardRow } from '@/lib/clipboard';
import { fmtDate } from '@/components/features/admin/format';

/** "tên · số điện thoại · Zalo" của người nộp hồ sơ. */
export const leadInfo = (item: SchedulePlanItem) =>
  [item.lead_name || '—', item.lead_phone, item.lead_has_zalo ? 'Zalo' : ''].filter(Boolean).join(' · ');

export function byLead(items: readonly SchedulePlanItem[]): Array<[string, SchedulePlanItem[]]> {
  const groups = new Map<string, SchedulePlanItem[]>();
  for (const item of items) {
    const key = leadInfo(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return [...groups.entries()];
}

/** Tin nhắn báo lịch cabin, mỗi đầu mối một đoạn. */
export const cabinMessage = (plan: SchedulePlan) =>
  byLead(plan.items)
    .map(([lead, items]) => [
      `Gửi thầy ${lead}:`,
      ...items.map((x) => `- ${x.student_name}: ${fmtDate(x.from_date)} ca ${x.shift ?? ''}, cabin số ${x.cabin_no ?? ''}`),
    ].join('\n'))
    .join('\n\n');

export const planOrder = (item: SchedulePlanItem) => String(item.seq).padStart(2, '0');

export function datTable(plan: SchedulePlan): { headers: string[]; rows: ClipboardRow[] } {
  const auto = plan.auto_vehicle_plate;
  return {
    headers: ['STT', 'Họ và tên', 'Khoá', 'Năm sinh', 'CCCD', 'Đầu mối', 'Giáo viên', 'Xe DAT', ...(auto ? ['Xe số tự động'] : []), 'Ngày chạy'],
    rows: plan.items.map((x) => [
      planOrder(x), x.student_name, x.course_name, x.birth_year, x.cccd_masked, leadInfo(x), x.instructor_name,
      plan.vehicle_plate, ...(auto ? [auto] : []), `${fmtDate(x.from_date)}-${fmtDate(x.to_date)}`,
    ]),
  };
}
