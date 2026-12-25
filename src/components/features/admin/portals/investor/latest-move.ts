import type { Instructor } from '@/api/models';

/** Lần vào hoặc ra gần nhất; chưa có lịch sử thì lấy ngày vào làm. */
export function latestMove(t: Instructor): { label: string; date?: string; active: boolean } | null {
  const last = [...(t.history ?? [])]
    .filter((e) => e.to === 'ACTIVE' || e.to === 'PAUSED' || e.to === 'INACTIVE')
    .sort((a, b) => Date.parse(b.at ?? '') - Date.parse(a.at ?? ''))[0];
  if (last) return { label: last.to === 'ACTIVE' ? 'Vào' : 'Ra', date: last.at, active: last.to === 'ACTIVE' };
  return t.hired_at ? { label: 'Vào', date: t.hired_at, active: true } : null;
}
