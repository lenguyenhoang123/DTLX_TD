import { describe, it, expect } from 'vitest';
import {
  allocate,
  EMPTY_RECORDS,
  investorPoints,
  trainingReady,
  addMonths,
  type Records,
} from './domain';
describe('training rules from legacy prototype', () => {
  const records: Records = {
    ...EMPTY_RECORDS,
    investors: [
      { id: 'i1', values: { name: 'I1', carry: '0' } },
      { id: 'i2', values: { name: 'I2', carry: '0' } },
    ],
    vehicles: [
      { id: 'v1', values: { investor: 'i1', permitExpiry: '2027-01-01' } },
      { id: 'v2', values: { investor: 'i2', permitExpiry: '2025-12-31' } },
    ],
    teachers: [
      { id: 't1', values: { vehicle: 'v1', kind: 'Thực hành', status: 'Đang dạy', hang: 'B' } },
      { id: 't2', values: { vehicle: 'v2', kind: 'Thực hành', status: 'Đang dạy', hang: 'B' } },
      { id: 't3', values: { vehicle: 'v1', kind: 'Lý thuyết', status: 'Đang dạy', hang: 'B' } },
    ],
  };
  it('excludes expired vehicles and theory-only teachers', () => {
    expect(investorPoints(records, 'i1', '2026-12-03')).toBe(5);
    expect(investorPoints(records, 'i2', '2026-12-03')).toBe(0);
  });
  it('gives an exact share to the sole eligible investor', () =>
    expect(
      allocate(records, { id: 'c', values: { capacity: '9' } }, '2026-12-03').map((r) => r.granted),
    ).toEqual([9, 0]));
  it('keeps the unallocated slots and truncates carryover to cents', () => {
    const investors = ['A', 'B', 'C'].map((id, i) => ({
      id, values: { name: id, carry: ['0.10', '0.20', '0.15'][i] },
    }));
    const vehicles = ['A', 'AC', 'B', 'C'].map((id) => ({
      id, values: { investor: id[0], permitExpiry: '2027-01-01' },
    }));
    const teachers = ['A', 'A', 'AC', 'B', 'B', 'C'].map((vehicle, i) => ({
      id: String(i),
      values: { vehicle, kind: 'Thực hành', status: 'Đang dạy', hang: i === 2 ? 'C' : 'b' },
    }));
    const fixture: Records = { ...EMPTY_RECORDS, investors, vehicles, teachers };
    const course = { id: 'class', values: { capacity: '25' } };
    const rows = allocate(fixture, course, '2026-12-03');
    expect(rows.map((r) => r.points)).toEqual([18, 10, 5]);
    expect(rows.map((r) => r.granted)).toEqual([13, 7, 3]);
    expect(rows.map((r) => r.nextCarry)).toEqual([0.73, 0.77, 0.93]);
    expect(25 - rows.reduce((sum, row) => sum + row.granted, 0)).toBe(2);
    expect(allocate(fixture, course, '2026-12-03', { B: 2.5 }).map((r) => r.points)).toEqual([13, 5, 2.5]);
  });
  it('does not carry negative remainders from older demo data', () => {
    const fixture: Records = {
      ...records,
      investors: records.investors.map((row) => ({ ...row, values: { ...row.values, carry: '-0.20' } })),
    };
    const rows = allocate(fixture, { id: 'class', values: { capacity: '9' } }, '2026-12-03');
    expect(rows.map(({ granted, nextCarry }) => [granted, nextCarry])).toEqual([[9, 0], [0, 0]]);
  });
  it('checks all training requirements', () => {
    const c = { id: 'c', values: { hang: 'B' } };
    const s = { id: 's', values: { lt: '152', cabin: '2', km: '810', night: '3', automatic: '3' } };
    expect(trainingReady(s, c)).toBe(false);
    expect(trainingReady({ ...s, values: { ...s.values, automatic: '4' } }, c)).toBe(true);
  });
  it('clamps month-end dates', () => expect(addMonths('2024-02-29', 12)).toBe('2025-02-28'));
});
