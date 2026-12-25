import type { Schedule } from '@/api/models';
import { fmtDate } from '@/components/features/admin/format';
import { vnDay } from '@/components/features/admin/scheduling/schedule-meta';

const text = (value: unknown) => (typeof value === 'string' || typeof value === 'number' ? String(value) : '');

/** Lịch chạy DAT và lịch cabin của từng học viên, lấy lượt gần nhất chưa qua. */
export function studentSlots(items: readonly Schedule[], today: string): Map<string, { dat?: string; cabin?: string }> {
  const out = new Map<string, { dat?: string; cabin?: string }>();
  const planned = items
    .filter((s) => s.plan_id && s.start_at && vnDay(s.end_at ?? s.start_at) >= today)
    .sort((a, b) => (a.start_at ?? '').localeCompare(b.start_at ?? ''));
  for (const s of planned) {
    const from = fmtDate(s.start_at);
    for (const p of s.participants ?? []) {
      if (!p.enrollment_id) continue;
      const slot = out.get(p.enrollment_id) ?? {};
      if (s.schedule_type === 'CABIN')
        slot.cabin ??= [`Cabin ${from} ${text(s.meta?.shift)}`.trim(), s.meta?.machine_no ? `cabin số ${text(s.meta.machine_no)}` : ''].filter(Boolean).join(' · ');
      else slot.dat ??= [`Lịch DAT ${from} – ${fmtDate(s.end_at ?? s.start_at)}`, s.vehicle_plate].filter(Boolean).join(' · ');
      out.set(p.enrollment_id, slot);
    }
  }
  return out;
}
