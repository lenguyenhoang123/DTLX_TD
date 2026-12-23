import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  warn: { days: 45, ready: true },
  listCalls: [] as Array<Record<string, unknown>>,
  permissions: new Set<string>(['vehicle:read', 'vehicle:inspect']),
}));

vi.mock('@/hooks/use-vehicle-expiry-warn-days', () => ({
  useVehicleExpiryWarnDays: () => mocks.warn,
}));

vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector: (s: unknown) => unknown) =>
    selector({ user: { role: 'ADMIN_STAFF' }, permissions: mocks.permissions }),
}));

vi.mock('@/api/endpoints/vehicles/vehicles', () => ({
  useListVehicles: (params: Record<string, unknown>) => {
    mocks.listCalls.push(params);
    return { data: undefined, isPending: false, isError: false, refetch: vi.fn() };
  },
  listVehicles: vi.fn(),
}));

import {
  docsExpiringDayOptions,
  InspectionsPage,
} from '@/components/features/admin/operations/inspections/InspectionsPage';

describe('InspectionsPage mặc định theo ngưỡng hạn giấy tờ xe (L12)', () => {
  it('ngưỡng 45 → gọi danh sách đúng một lần với docs_expiring_days=45', () => {
    mocks.warn = { days: 45, ready: true };
    mocks.listCalls.length = 0;
    renderToStaticMarkup(<InspectionsPage />);
    expect(mocks.listCalls).toHaveLength(1);
    expect(mocks.listCalls[0]).toMatchObject({ docs_expiring_days: 45 });
  });

  it('lựa chọn = ngưỡng + 30/60/90, bỏ trùng, tăng dần', () => {
    expect(docsExpiringDayOptions(45)).toEqual([30, 45, 60, 90]);
    expect(docsExpiringDayOptions(30)).toEqual([30, 60, 90]);
  });

  it('chưa có ngưỡng → chưa gọi danh sách', () => {
    mocks.warn = { days: 30, ready: false };
    mocks.listCalls.length = 0;
    renderToStaticMarkup(<InspectionsPage />);
    expect(mocks.listCalls).toHaveLength(0);
  });
});
