import { describe, expect, it } from 'vitest';
import {
  addDaysToIsoDate,
  buildTrainingClassOptions,
  normalizeCourseCodeToken,
  previewStandardCourseCode,
} from '@/components/features/admin/courses/useLicenseClasses';
import type { ApiAdmissionCampus, ApiTrainingClass } from '@/api/admissions';

const TS = '2026-01-01T00:00:00Z';

const SAMPLE_CAMPUSES: ApiAdmissionCampus[] = [
  {
    code: 'TA',
    short_name: 'Phường Long An',
    name: 'Trường CĐ Long An',
    address: '740 Đỗ Trình Thoại',
    phone: '0393121280',
    is_active: true,
    sort_order: 10,
    class_codes: ['B', 'B.01', 'C1', 'D'],
    created_at: TS,
    updated_at: TS,
  },
  {
    code: 'BL',
    short_name: 'Cơ sở Bến Lức',
    name: 'Cơ sở Bến Lức',
    address: '277 QL1A',
    phone: '02723871242',
    is_active: true,
    sort_order: 20,
    class_codes: ['B', 'C1'],
    created_at: TS,
    updated_at: TS,
  },
];

const SAMPLE_CLASSES: ApiTrainingClass[] = [
  {
    code: 'B.01',
    name: 'Hạng B.01 số tự động',
    short_label: 'B.01 tự động',
    license_class: 'B.01',
    min_age: 18,
    seniority_years: 0,
    safe_km: 0,
    training_days: 60,
    is_active: true,
    online_enabled: true,
    sort_order: 20,
    is_upgrade: false,
    campus_codes: ['TA'],
    created_at: TS,
    updated_at: TS,
  },
  {
    code: 'B',
    name: 'Hạng B số sàn',
    short_label: 'B số sàn',
    license_class: 'B',
    min_age: 18,
    seniority_years: 0,
    safe_km: 0,
    training_days: 90,
    is_active: true,
    online_enabled: true,
    sort_order: 25,
    is_upgrade: false,
    campus_codes: ['TA', 'BL'],
    created_at: TS,
    updated_at: TS,
  },
  {
    code: 'C1',
    name: 'Hạng C1',
    short_label: 'Hạng C1',
    license_class: 'C1',
    min_age: 18,
    seniority_years: 0,
    safe_km: 0,
    training_days: 90,
    is_active: true,
    online_enabled: true,
    sort_order: 30,
    is_upgrade: false,
    campus_codes: ['TA', 'BL'],
    created_at: TS,
    updated_at: TS,
  },
  {
    code: 'D',
    name: 'Nâng hạng D',
    short_label: 'Nâng hạng D',
    license_class: 'D',
    min_age: 27,
    seniority_years: 2,
    safe_km: 0,
    training_days: 60,
    is_active: true,
    online_enabled: true,
    sort_order: 40,
    is_upgrade: true,
    campus_codes: ['TA'],
    created_at: TS,
    updated_at: TS,
  },
  {
    code: 'A1m',
    name: 'Hạng A1m',
    license_class: 'A1m',
    min_age: 18,
    seniority_years: 0,
    safe_km: 0,
    training_days: 10,
    is_active: true,
    online_enabled: false,
    sort_order: 90,
    is_upgrade: false,
    campus_codes: [],
    created_at: TS,
    updated_at: TS,
  },
];

describe('course training class options per campus', () => {
  it('filters training classes strictly to the selected campus', () => {
    const blOptions = buildTrainingClassOptions({
      trainingClasses: SAMPLE_CLASSES,
      campuses: SAMPLE_CAMPUSES,
      programKeys: ['B'],
      campusCode: 'BL',
    });
    expect(blOptions.map((o) => o.code)).toEqual(['B', 'C1']);

    const taOptions = buildTrainingClassOptions({
      trainingClasses: SAMPLE_CLASSES,
      campuses: SAMPLE_CAMPUSES,
      programKeys: ['B'],
      campusCode: 'TA',
    });
    expect(taOptions.map((o) => o.code)).toEqual(['B.01', 'B', 'C1', 'D']);
  });

  it('preserves an existing course class when editing even if later disabled on that campus', () => {
    const blEditingD = buildTrainingClassOptions({
      trainingClasses: SAMPLE_CLASSES,
      campuses: SAMPLE_CAMPUSES,
      programKeys: [],
      campusCode: 'BL',
      preserveCode: 'D',
    });
    expect(blEditingD.map((o) => o.code)).toEqual(['D', 'B', 'C1']);
    expect(blEditingD[0]?.preservedOnly).toBe(true);
  });

  it('lists campus-enabled classes first and secondary active classes after when no campus is selected', () => {
    const allOptions = buildTrainingClassOptions({
      trainingClasses: SAMPLE_CLASSES,
      campuses: SAMPLE_CAMPUSES,
      programKeys: ['B2'],
    });
    expect(allOptions.map((o) => o.code)).toEqual(['B.01', 'B', 'C1', 'D', 'A1m', 'B2']);
  });

  it('computes projected end date from start_date + training_days', () => {
    expect(addDaysToIsoDate('2026-12-15', 60)).toBe('2027-02-13');
    expect(addDaysToIsoDate('2026-10-04', 90)).toBe('2027-01-02');
    expect(addDaysToIsoDate('', 60)).toBe('');
  });

  it('previews standardized auto-generated course codes by class, year, sequence, and campus', () => {
    expect(normalizeCourseCodeToken('B.01')).toBe('B01');
    expect(normalizeCourseCodeToken('B-C1')).toBe('BC1');

    expect(
      previewStandardCourseCode({
        licenseClass: '',
        startDate: '2026-12-15',
        campusCode: 'TA',
      }),
    ).toBe('[HẠNG]-2026-K01-TA');

    expect(
      previewStandardCourseCode({
        licenseClass: 'B.01',
        startDate: '2026-12-15',
        campusCode: 'TA',
        existingCodes: ['B01-2026-K01-TA', 'B01-2026-K02-TA', 'B01-2026-K01-BL'],
      }),
    ).toBe('B01-2026-K03-TA');

    expect(
      previewStandardCourseCode({
        licenseClass: 'B-C1',
        startDate: '2026-06-01',
        campusCode: '',
        existingCodes: ['BC1-2026-K01-TA'],
      }),
    ).toBe('BC1-2026-K01');
  });
});
