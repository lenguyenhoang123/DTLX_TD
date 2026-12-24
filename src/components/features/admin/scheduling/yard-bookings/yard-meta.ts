import type { YardBookingView } from '@/api/models';

/** Sáu ca theo mẫu khách; máy chủ nhận giờ bắt đầu. */
export const YARD_SLOTS = [
  { start: '07:00', end: '08:00' },
  { start: '08:00', end: '09:00' },
  { start: '09:00', end: '10:00' },
  { start: '13:30', end: '14:30' },
  { start: '14:30', end: '15:30' },
  { start: '15:30', end: '16:30' },
] as const;

/** Ngày mai theo giờ Việt Nam, dạng YYYY-MM-DD. */
export const tomorrow = () =>
  new Date(Date.now() + 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });


const clock = (value?: string) =>
  value
    ? new Date(value).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })
    : '';

/** Giờ bắt đầu và kết thúc thật của buổi tập. */
export function yardTime(booking: Pick<YardBookingView, 'start_at' | 'end_at'>): string {
  return [clock(booking.start_at), clock(booking.end_at)].filter(Boolean).join('–') || '—';
}

export interface YardMoney {
  expected: number;
  remitted: number;
  pending: number;
}

export function yardMoney(booking: YardBookingView): YardMoney {
  const sum = (pick: (p: NonNullable<YardBookingView['participants']>[number]) => number | undefined) =>
    (booking.participants ?? []).reduce((total, p) => total + (pick(p) ?? 0), 0);
  return {
    expected: sum((p) => p.expected),
    remitted: sum((p) => p.remitted),
    pending: sum((p) => p.remitted_pending),
  };
}

type State = { label: string; tone: 'good' | 'warn' | 'muted' };

/** Tình trạng giáo viên nộp trung tâm; khai báo chưa xác nhận thì chưa tính là đã nộp. */
export function teacherState({ expected, remitted, pending }: YardMoney): State {
  if (expected > 0 && remitted >= expected) return { label: 'Đã nộp', tone: 'good' };
  if (pending > 0) return { label: 'Chờ xác nhận tiền', tone: 'warn' };
  if (remitted > 0) return { label: 'Nộp một phần', tone: 'warn' };
  return { label: 'Chưa nộp', tone: 'warn' };
}
