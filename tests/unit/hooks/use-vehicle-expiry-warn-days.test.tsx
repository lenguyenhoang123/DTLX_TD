import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  query: {} as Record<string, unknown>,
}));

vi.mock('@/api/endpoints/settings/settings', () => ({
  useGetSetting: () => mocks.query,
}));

import {
  parseVehicleExpiryWarnDays,
  useVehicleExpiryWarnDays,
} from '@/hooks/use-vehicle-expiry-warn-days';

function Probe() {
  const { days, ready } = useVehicleExpiryWarnDays();
  return <span>{`${days}:${ready}`}</span>;
}

describe('useVehicleExpiryWarnDays (L12)', () => {
  it('đọc ngưỡng vehicle_expiry_warn_days từ alerts.config', () => {
    mocks.query = {
      data: { data: { value: { vehicle_expiry_warn_days: 45 } } },
      isPending: false,
    };
    expect(renderToStaticMarkup(<Probe />)).toContain('45:true');
  });

  it('khoá chưa cấu hình (404 → lỗi) dùng 30 ngày và không chờ', () => {
    mocks.query = { isError: true, isPending: false };
    expect(renderToStaticMarkup(<Probe />)).toContain('30:true');
  });

  it('giá trị không hợp lệ dùng 30 ngày', () => {
    mocks.query = {
      data: { data: { value: { vehicle_expiry_warn_days: -5 } } },
      isPending: false,
    };
    expect(renderToStaticMarkup(<Probe />)).toContain('30:true');
  });

  it('đang tải thì chưa ready', () => {
    mocks.query = { isPending: true };
    expect(renderToStaticMarkup(<Probe />)).toContain('30:false');
  });

  it('parse: thiếu/sai kiểu → 30, chuỗi số hợp lệ → số', () => {
    expect(parseVehicleExpiryWarnDays(undefined)).toBe(30);
    expect(parseVehicleExpiryWarnDays(0)).toBe(30);
    expect(parseVehicleExpiryWarnDays('')).toBe(30);
    expect(parseVehicleExpiryWarnDays('abc')).toBe(30);
    expect(parseVehicleExpiryWarnDays('60')).toBe(60);
    expect(parseVehicleExpiryWarnDays(45)).toBe(45);
  });
});
