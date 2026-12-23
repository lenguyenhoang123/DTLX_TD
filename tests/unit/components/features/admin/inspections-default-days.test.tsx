import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { DocEntry, Vehicle } from '@/api/models';
import { ApiError } from '@/lib/api-error';

const mocks = vi.hoisted(() => ({
  warn: { days: 45, ready: true },
  listCalls: [] as Array<Record<string, unknown>>,
  listData: undefined as unknown,
  permissions: new Set<string>(['vehicle:read', 'vehicle:inspect', 'vehicle:manage']),
}));

vi.mock('@/hooks/use-vehicle-expiry-warn-days', () => ({
  useVehicleExpiryWarnDays: () => mocks.warn,
}));

vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector: (s: unknown) => unknown) =>
    selector({ user: { role: 'ADMIN_STAFF' }, permissions: mocks.permissions }),
}));

vi.mock('@/api/endpoints/vehicles/vehicles', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/endpoints/vehicles/vehicles')>();
  return {
    ...actual,
    useListVehicles: (params: Record<string, unknown>) => {
      mocks.listCalls.push(params);
      return {
        data: mocks.listData,
        isPending: false,
        isError: false,
        error: undefined,
        refetch: vi.fn(),
      };
    },
  };
});

import { InspectionsPage } from '@/components/features/admin/operations/inspections/InspectionsPage';
import {
  inspectionModeParams,
  performStepChange,
  permitRequest,
  REGISTRATION_COPY_HEADERS,
  registrationCopyRows,
  stepErrorMessage,
} from '@/components/features/admin/operations/inspections/inspection-logic';
import { ownerSubmissions } from '@/components/features/admin/vehicles/dossier';
import { fmtVnDate, vnToday } from '@/components/features/admin/vehicles/vehicle-meta';

/** Ngày YYYY-MM-DD lệch n ngày so với hôm nay (giờ Việt Nam). */
const dayOffset = (n: number): string => {
  const d = new Date(`${vnToday()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const doc = (fileKey?: string): DocEntry => ({
  title: 'Giấy tờ',
  uploaded_at: '2026-01-01T00:00:00Z',
  uploaded_by: 'u1',
  has_paper: false,
  ...(fileKey ? { file_key: fileKey } : {}),
});

const vehicle = (over: Partial<Vehicle> = {}): Vehicle => ({
  id: 'v1',
  plate_number: '51H-12345',
  license_class: 'B',
  ownership_type: 'CENTER',
  permit_expires_at: dayOffset(10),
  inspection_expires_at: dayOffset(20),
  insurance_expires_at: dayOffset(30),
  inspection_step: 0,
  version: 1,
  compliance: { brand: 'Toyota' },
  documents: {},
  ...over,
});

describe('InspectionsPage – danh sách xét xe theo mẫu HTML', () => {
  it('mặc định gửi ngưỡng Cài đặt và xếp hạn giấy phép gần nhất trước', () => {
    mocks.warn = { days: 45, ready: true };
    mocks.listCalls.length = 0;
    renderToStaticMarkup(<InspectionsPage />);
    expect(mocks.listCalls).toHaveLength(1);
    expect(mocks.listCalls[0]).toMatchObject({
      inspection_days: 45,
      sort: 'permit_expires_at',
      order: 'asc',
    });
  });

  it('chưa có ngưỡng → chưa gọi danh sách', () => {
    mocks.warn = { days: 30, ready: false };
    mocks.listCalls.length = 0;
    renderToStaticMarkup(<InspectionsPage />);
    expect(mocks.listCalls).toHaveLength(0);
  });

  it('đủ 8 cột đúng thứ tự và ba cột hạn có nhãn Hết hạn / Còn n ngày', () => {
    mocks.warn = { days: 30, ready: true };
    mocks.listData = {
      data: [
        vehicle({
          permit_expires_at: dayOffset(-5),
          inspection_expires_at: dayOffset(-1),
          insurance_expires_at: dayOffset(15),
        }),
      ],
      meta: { page: 1, per_page: 10, total: 1, total_pages: 1 },
      inspection_counts: [0, 0, 0, 0, 0],
    };
    const html = renderToStaticMarkup(<InspectionsPage />);
    const headers = [
      'Xe',
      'Nhà đầu tư',
      'Hết hạn giấy phép',
      'Đăng kiểm',
      'Bảo hiểm',
      'Giấy tờ chủ xe nộp',
      'Bước',
      'Giấy tờ',
    ];
    const positions = headers.map((h) => html.indexOf(`>${h}<`));
    positions.forEach((p, i) => expect(p, headers[i]).toBeGreaterThan(-1));
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(html).toContain('Hết hạn');
    expect(html).toContain('Còn ');
    expect(html).toContain('Toyota · B');
  });

  it('5 ô bước lấy số của máy chủ, không cộng từ trang đang xem', () => {
    mocks.warn = { days: 30, ready: true };
    mocks.listData = {
      // Trang chỉ có 1 xe bước 0, nhưng máy chủ đếm cả phạm vi.
      data: [vehicle({ inspection_step: 0 })],
      meta: { page: 1, per_page: 10, total: 1, total_pages: 1 },
      inspection_counts: [2, 4, 1, 1, 3],
    };
    const html = renderToStaticMarkup(<InspectionsPage />);
    const counts = [...html.matchAll(/data-count="(\d+)"/g)].map((m) => m[1]);
    expect(counts).toEqual(['2', '4', '1', '1', '3']);
    expect(html).toContain('trong 30 ngày');
  });
});

describe('inspection-logic', () => {
  it('chế độ xem ánh xạ đúng tham số API', () => {
    expect(inspectionModeParams('queue', 30)).toEqual({ inspection_days: 30 });
    expect(inspectionModeParams('all', 30)).toEqual({ inspection_days: 30, all_vehicles: true });
    expect(inspectionModeParams('expired', 30)).toEqual({
      inspection_days: 30,
      permit_expiry: 'expired',
    });
    expect(inspectionModeParams('soon', 45)).toEqual({
      inspection_days: 45,
      permit_expiry: 'soon',
      permit_days: 45,
    });
  });

  it('chọn bước bị máy chủ từ chối thì trả lại giá trị cũ', async () => {
    const events: string[] = [];
    const result = await performStepChange({
      vehicleId: 'v1',
      next: 3,
      save: async () => {
        throw new Error('máy chủ từ chối');
      },
      onOptimistic: (n) => events.push(`optimistic:${n}`),
      onRevert: () => events.push('revert'),
      onSaved: (n) => events.push(`saved:${n}`),
    });
    expect(result.ok).toBe(false);
    expect(events).toEqual(['optimistic:3', 'revert']);
  });

  it('chọn bước được nhận thì giữ giá trị mới', async () => {
    const events: string[] = [];
    const result = await performStepChange({
      vehicleId: 'v1',
      next: 4,
      save: async () => ({ data: {} }),
      onOptimistic: (n) => events.push(`optimistic:${n}`),
      onRevert: () => events.push('revert'),
      onSaved: (n) => events.push(`saved:${n}`),
    });
    expect(result.ok).toBe(true);
    expect(events).toEqual(['optimistic:4', 'saved:4']);
  });

  it('Để sau không gọi API; Lưu gửi số và hạn mới ở bước 4', () => {
    expect(permitRequest('v1', 'later', { permitNo: 'GP-1', expiresAt: '2027-01-01' })).toBeNull();
    expect(permitRequest('v1', 'save', { permitNo: 'GP-1', expiresAt: '' })).toBeNull();
    expect(permitRequest('v1', 'save', { permitNo: ' GP-1 ', expiresAt: '2027-01-01' })).toEqual({
      id: 'v1',
      body: { step: 4, permit_no: 'GP-1', permit_expires_at: '2027-01-01' },
    });
  });

  it('lời báo lỗi đổi bước là tiếng Việt, không lộ câu tiếng Anh', () => {
    const err = new ApiError({
      status: 400,
      code: 'BAD_REQUEST',
      message: 'step 5 is reserved — no business state defined',
    });
    expect(stepErrorMessage(err)).toBe('Bước này chưa có nghiệp vụ nên không chọn được.');
  });

  it('sao chép danh sách xe đủ hồ sơ đủ 7 cột như mẫu', () => {
    expect(REGISTRATION_COPY_HEADERS).toHaveLength(7);
    const rows = registrationCopyRows([
      vehicle({
        plate_number: '51H-99999',
        license_class: 'B1',
        ownership_type: 'INVESTOR',
        investor_name: 'NĐT A',
      }),
    ]);
    expect(rows).toEqual([
      [
        '51H-99999',
        'Toyota',
        'B1',
        'Xe nhà đầu tư',
        'NĐT A',
        fmtVnDate(dayOffset(20)),
        fmtVnDate(dayOffset(30)),
      ],
    ]);
  });
});

describe('ownerSubmissions – bốn giấy tờ chủ xe nộp', () => {
  it('xe thuê có hợp đồng thuê, xe chính chủ thì không', () => {
    expect(ownerSubmissions(vehicle()).map((s) => s.slot)).not.toContain('hop_dong_thue');
    expect(ownerSubmissions(vehicle({ ownership_type: 'RENTED' })).map((s) => s.slot)).toContain(
      'hop_dong_thue',
    );
  });

  it('chưa nhập ngày hạn thì không tự tích là còn hạn', () => {
    const items = ownerSubmissions(
      vehicle({
        ownership_type: 'RENTED',
        inspection_expires_at: undefined,
        insurance_expires_at: undefined,
        rental_expires_at: undefined,
      }),
    );
    expect(items.filter((s) => s.auto).map((s) => s.slot)).toEqual(['dang_ky_xe']);
  });

  it('có ảnh trong hồ sơ xe thì báo, giấy tờ hết hạn thì không tích được', () => {
    const items = ownerSubmissions(
      vehicle({
        inspection_expires_at: '2020-01-01',
        documents: { dang_kiem: doc('file-1'), bao_hiem: doc() },
      }),
    );
    const dangKiem = items.find((s) => s.slot === 'dang_kiem');
    const baoHiem = items.find((s) => s.slot === 'bao_hiem');
    expect(dangKiem).toMatchObject({ hasFile: true, auto: false });
    expect(baoHiem).toMatchObject({ hasFile: false, auto: true });
  });
});
