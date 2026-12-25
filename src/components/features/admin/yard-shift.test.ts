import { describe, expect, it } from 'vitest';
import { CreateYardBookingRequestShift } from '@/api/models';
import { YARD_SLOTS } from '@/components/features/admin/scheduling/yard-bookings/yard-meta';

// [BUG-04] Option "Tối" từng gửi giá trị backend không nhận → 400.
// Mọi ca trên form đăng ký sân phải nằm trong enum của API.
describe('BUG-04: ca tập sân đúng giá trị backend nhận', () => {
  const allowed: string[] = Object.values(CreateYardBookingRequestShift);

  it('không còn ca TOI', () => {
    expect(allowed).not.toContain('TOI');
    expect(YARD_SLOTS.map((s) => s.start)).not.toContain('TOI');
  });

  it('mọi ca trên form đều hợp lệ', () => {
    expect(YARD_SLOTS.length).toBeGreaterThan(0);
    for (const slot of YARD_SLOTS) expect(allowed).toContain(slot.start);
  });
});
