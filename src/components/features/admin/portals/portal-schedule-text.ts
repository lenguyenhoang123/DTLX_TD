import type { Schedule } from '@/api/models';
import { addDays, scheduleTypeLabel, vnDay, vnTime } from '@/components/features/admin/scheduling/schedule-meta';

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

/** "T2 dd/mm · 07:00–11:00" của một buổi, theo giờ Việt Nam. */
export function sessionTime(s: Pick<Schedule, 'start_at' | 'end_at'>): string {
  if (!s.start_at) return '—';
  const day = vnDay(s.start_at);
  const [, month, date] = day.split('-');
  const end = s.end_at ? `–${vnTime(s.end_at)}` : '';
  return `${WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()]} ${date}/${month} · ${vnTime(s.start_at)}${end}`;
}

/** "Loại · Khoá · xe X · địa điểm" của một buổi. */
export function sessionText(s: Schedule): string {
  const location = typeof s.meta?.location === 'string' ? s.meta.location : '';
  return [scheduleTypeLabel(s), s.course_name, s.vehicle_plate && `xe ${s.vehicle_plate}`, location].filter(Boolean).join(' · ');
}

/** Khoảng "7 ngày tới" tính cả hôm nay. */
export function weekRange(now: Date = new Date()): { from: string; to: string } {
  const from = vnDay(now);
  return { from, to: addDays(from, 6) };
}
