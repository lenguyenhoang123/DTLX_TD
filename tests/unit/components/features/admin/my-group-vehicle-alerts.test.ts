import { describe, expect, it } from 'vitest';
import { vehicleAlerts } from '@/components/features/admin/portals/investor/MyGroupPage';

const inDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

describe('vehicleAlerts theo ngưỡng Cài đặt (L12)', () => {
  it('ngưỡng 45 báo xe còn 40 ngày, ngưỡng 30 thì không', () => {
    const vehicles = [{ plate_number: 'X1', permit_expires_at: inDays(40) }];
    expect(vehicleAlerts(vehicles, 45)).toHaveLength(1);
    expect(vehicleAlerts(vehicles, 45)[0]?.detail).toContain('còn 40 ngày');
    expect(vehicleAlerts(vehicles, 30)).toHaveLength(0);
  });

  it('xe đã hết hạn vẫn báo với mọi ngưỡng', () => {
    const vehicles = [{ plate_number: 'X2', inspection_expires_at: inDays(-1) }];
    expect(vehicleAlerts(vehicles, 30)[0]?.detail).toContain('đã hết hạn');
  });
});
