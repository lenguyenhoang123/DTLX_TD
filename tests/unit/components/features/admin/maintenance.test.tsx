import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  fmtKm,
  MAINT_STATE_LABELS,
  maintStateBadge,
} from '@/components/features/admin/vehicles/maintenance-meta';
import {
  correctionSchema,
  maintConfigSchema,
  odometerSchema,
  recordSchema,
} from '@/components/features/admin/vehicles/maintenance.schema';

// CN-F03 — trạng thái bảo dưỡng do BE tính; FE chỉ ánh xạ nhãn/tone.
describe('maintenance state mapping (CN-F03 §7)', () => {
  it('covers all five backend-computed states', () => {
    expect(Object.keys(MAINT_STATE_LABELS).sort()).toEqual([
      'DUE',
      'DUE_SOON',
      'INSUFFICIENT_DATA',
      'NOT_DUE',
      'OVERDUE',
    ]);
  });

  it('renders tones: overdue/due bad, soon warn, not-due good, insufficient muted', () => {
    const cases: Array<[string, string, string]> = [
      ['OVERDUE', 'bad', 'Quá hạn'],
      ['DUE', 'warn', 'Đến hạn'],
      ['DUE_SOON', 'warn', 'Sắp đến hạn'],
      ['NOT_DUE', 'good', 'Chưa đến hạn'],
      ['INSUFFICIENT_DATA', '', 'Chưa đủ dữ liệu'],
    ];
    for (const [state, tone, label] of cases) {
      const html = renderToStaticMarkup(maintStateBadge(state));
      // muted render trần "ops-status" không suffix.
      if (tone) {
        expect(html).toContain(`ops-status ${tone}`);
      } else {
        expect(html).toContain('class="ops-status"');
      }
      expect(html).toContain(label);
    }
  });

  it('unknown/empty state falls back to muted INSUFFICIENT_DATA, never "safe"', () => {
    const html = renderToStaticMarkup(maintStateBadge('WHATEVER'));
    expect(html).toContain('Chưa đủ dữ liệu');
    expect(html).toContain('ops-status');
    expect(html).not.toContain('ops-status good');
    expect(renderToStaticMarkup(maintStateBadge(undefined))).toContain(
      'Chưa đủ dữ liệu',
    );
  });

  it('fmtKm never substitutes 0 for missing data', () => {
    expect(fmtKm(null)).toBe('—');
    expect(fmtKm(undefined)).toBe('—');
    expect(fmtKm(0)).toBe('0 km');
    expect(fmtKm(12500)).toBe('12.500 km');
  });
});

describe('odometer form schemas (CN-F03 §5)', () => {
  it('rejects negative and non-integer km', () => {
    expect(odometerSchema.safeParse({ km: '-1', recorded_at: '', note: '' }).success).toBe(false);
    expect(odometerSchema.safeParse({ km: '10.5', recorded_at: '', note: '' }).success).toBe(false);
    expect(odometerSchema.safeParse({ km: 'abc', recorded_at: '', note: '' }).success).toBe(false);
    expect(odometerSchema.safeParse({ km: '', recorded_at: '', note: '' }).success).toBe(false);
  });

  it('accepts zero and positive integer km', () => {
    expect(odometerSchema.safeParse({ km: '0', recorded_at: '', note: '' }).success).toBe(true);
    expect(
      odometerSchema.safeParse({ km: '120000', recorded_at: '2026-01-02', note: 'x' }).success,
    ).toBe(true);
  });

  it('correction always requires a reason (audit trail)', () => {
    expect(
      correctionSchema.safeParse({ km: '100', recorded_at: '', reason: '', note: '' }).success,
    ).toBe(false);
    expect(
      correctionSchema
        .safeParse({ km: '100', recorded_at: '', reason: 'Thay đồng hồ', note: '' })
        .success,
    ).toBe(true);
  });
});

describe('maintenance config schema (CN-F03 §4)', () => {
  it('accepts clearing both fields (remove per-vehicle override)', () => {
    expect(
      maintConfigSchema.safeParse({ interval_km: '', warn_km: '' }).success,
    ).toBe(true);
  });

  it('rejects non-positive interval and warn >= interval', () => {
    expect(
      maintConfigSchema.safeParse({ interval_km: '0', warn_km: '' }).success,
    ).toBe(false);
    expect(
      maintConfigSchema.safeParse({ interval_km: '5000', warn_km: '5000' }).success,
    ).toBe(false);
    expect(
      maintConfigSchema.safeParse({ interval_km: '5000', warn_km: '6000' }).success,
    ).toBe(false);
    expect(
      maintConfigSchema.safeParse({ interval_km: '5000', warn_km: '500' }).success,
    ).toBe(true);
  });
});

describe('maintenance record schema (CN-F03 §6)', () => {
  const base = {
    performed_at: '2026-02-01',
    km_at_service: '45000',
    work_content: 'Thay dầu + lọc gió',
    location: '',
    cost: '',
    invoice_id: '',
    note: '',
  };
  it('requires date, km at service and work content', () => {
    expect(recordSchema.safeParse(base).success).toBe(true);
    expect(recordSchema.safeParse({ ...base, performed_at: '' }).success).toBe(false);
    // km tại mốc bảo dưỡng = 0 hợp lệ theo BE (xe mới chưa lăn bánh).
    expect(recordSchema.safeParse({ ...base, km_at_service: '0' }).success).toBe(true);
    expect(recordSchema.safeParse({ ...base, work_content: '   ' }).success).toBe(false);
  });
  it('rejects negative cost and non-integer km', () => {
    expect(recordSchema.safeParse({ ...base, cost: '-100' }).success).toBe(false);
    expect(recordSchema.safeParse({ ...base, km_at_service: 'x' }).success).toBe(false);
  });
});
