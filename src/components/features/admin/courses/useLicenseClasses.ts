import { useMemo } from 'react';
import { useGetSetting } from '@/api/endpoints/settings/settings';
import { programSettingKeys } from '@/components/features/admin/settings/settings-meta';
import {
  useListAdmissionCampuses,
  useListTrainingClasses,
  type ApiAdmissionCampus,
  type ApiTrainingClass,
} from '@/api/admissions';

export interface TrainingClassOption {
  code: string;
  name: string;
  shortLabel: string;
  gplxClass: string;
  trainingDays: number;
  minAge: number;
  isUpgrade: boolean;
  campusCodes: string[];
  enabledOnAnyCampus: boolean;
  hasProgramSetting: boolean;
  preservedOnly?: boolean;
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!m || !Number.isFinite(days) || days <= 0) return '';
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (Number.isNaN(dt.getTime())) return '';
  dt.setUTCDate(dt.getUTCDate() + Math.round(days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function normalizeCourseCodeToken(raw: string | undefined | null): string {
  return String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function previewStandardCourseCode({
  licenseClass,
  startDate,
  campusCode,
  existingCodes = [],
  nowYear = new Date().getFullYear(),
}: {
  licenseClass?: string;
  startDate?: string;
  campusCode?: string;
  existingCodes?: readonly string[];
  nowYear?: number;
}): string {
  const yearMatch = /^(\d{4})/.exec(String(startDate ?? '').trim());
  const year = yearMatch ? Number(yearMatch[1]) : nowYear;
  const cls = normalizeCourseCodeToken(licenseClass);
  const cp = normalizeCourseCodeToken(campusCode);

  if (!cls) {
    return cp ? `[HẠNG]-${year}-K01-${cp}` : `[HẠNG]-${year}-K01`;
  }

  const prefix = `${cls}-${year}-K`;
  const suffix = cp ? `-${cp}` : '';
  let maxSeq = 0;
  for (const raw of existingCodes) {
    const upper = String(raw ?? '').trim().toUpperCase();
    if (!upper.startsWith(prefix)) continue;
    let rest = upper.slice(prefix.length);
    if (suffix) {
      if (!rest.endsWith(suffix)) continue;
      rest = rest.slice(0, rest.length - suffix.length);
    } else if (rest.includes('-')) {
      continue;
    }
    if (/^\d+$/.test(rest)) {
      const n = Number(rest);
      if (n > maxSeq) maxSeq = n;
    }
  }
  const nextSeq = String(maxSeq + 1).padStart(2, '0');
  return `${prefix}${nextSeq}${suffix}`;
}

export function buildTrainingClassOptions({
  trainingClasses,
  campuses,
  programKeys,
  campusCode,
  preserveCode,
}: {
  trainingClasses: readonly ApiTrainingClass[];
  campuses: readonly ApiAdmissionCampus[];
  programKeys: readonly string[];
  campusCode?: string;
  preserveCode?: string;
}): TrainingClassOption[] {
  const progKeySet = new Set(programKeys.map((k) => k.trim().toUpperCase()).filter(Boolean));

  // Build map of campus memberships from campuses[].class_codes + classes[].campus_codes
  const campusMapByClass = new Map<string, Set<string>>();
  for (const cp of campuses) {
    if (!cp.is_active) continue;
    const cpCode = cp.code.trim().toUpperCase();
    for (const cls of cp.class_codes ?? []) {
      const key = cls.trim().toUpperCase();
      if (!key) continue;
      if (!campusMapByClass.has(key)) campusMapByClass.set(key, new Set());
      campusMapByClass.get(key)!.add(cpCode);
    }
  }
  for (const tc of trainingClasses) {
    const key = tc.code.trim().toUpperCase();
    for (const cpCode of tc.campus_codes ?? []) {
      const upperCp = cpCode.trim().toUpperCase();
      if (!upperCp) continue;
      if (!campusMapByClass.has(key)) campusMapByClass.set(key, new Set());
      campusMapByClass.get(key)!.add(upperCp);
    }
  }

  const allByUpper = new Map<string, TrainingClassOption>();
  const sortedCatalog = [...trainingClasses]
    .filter((tc) => tc.is_active)
    .sort((a, b) => (a.sort_order ?? 100) - (b.sort_order ?? 100) || a.code.localeCompare(b.code));

  for (const tc of sortedCatalog) {
    const upper = tc.code.trim().toUpperCase();
    const cps = [...(campusMapByClass.get(upper) ?? [])].sort();
    allByUpper.set(upper, {
      code: tc.code,
      name: tc.name,
      shortLabel: tc.short_label || tc.code,
      gplxClass: tc.license_class || tc.code,
      trainingDays: tc.training_days ?? 0,
      minAge: tc.min_age ?? 18,
      isUpgrade: Boolean(tc.is_upgrade),
      campusCodes: cps,
      enabledOnAnyCampus: cps.length > 0 || Boolean(tc.online_enabled),
      hasProgramSetting: progKeySet.has(upper),
    });
  }

  // Append any custom class codes configured in settings.training.programs not present in DM_HangDT
  for (const rawKey of [...programKeys].sort()) {
    const code = rawKey.trim();
    if (!code) continue;
    const upper = code.toUpperCase();
    if (allByUpper.has(upper)) continue;
    const cps = [...(campusMapByClass.get(upper) ?? [])].sort();
    allByUpper.set(upper, {
      code,
      name: `Hạng ${code}`,
      shortLabel: code,
      gplxClass: code,
      trainingDays: 0,
      minAge: 18,
      isUpgrade: false,
      campusCodes: cps,
      enabledOnAnyCampus: cps.length > 0,
      hasProgramSetting: true,
    });
  }

  const allOptions = [...allByUpper.values()];
  const upperCampus = String(campusCode ?? '').trim().toUpperCase();

  let filtered: TrainingClassOption[];
  if (upperCampus) {
    const matchedCampus = campuses.find((c) => c.code.trim().toUpperCase() === upperCampus);
    if (matchedCampus && Array.isArray(matchedCampus.class_codes)) {
      const allowedSet = new Set(matchedCampus.class_codes.map((c) => c.trim().toUpperCase()));
      filtered = allOptions.filter((opt) => allowedSet.has(opt.code.toUpperCase()));
    } else if (allOptions.some((opt) => opt.campusCodes.length > 0)) {
      filtered = allOptions.filter((opt) =>
        opt.campusCodes.some((c) => c.toUpperCase() === upperCampus),
      );
    } else {
      filtered = allOptions;
    }
  } else {
    // When "Tất cả cơ sở" is selected, put classes open on at least one campus first
    const openFirst = allOptions.filter((o) => o.enabledOnAnyCampus);
    const others = allOptions.filter((o) => !o.enabledOnAnyCampus);
    filtered = [...openFirst, ...others];
  }

  const preserved = String(preserveCode ?? '').trim();
  if (
    preserved &&
    !filtered.some((opt) => opt.code.toUpperCase() === preserved.toUpperCase())
  ) {
    const existing = allByUpper.get(preserved.toUpperCase());
    filtered = [
      existing
        ? { ...existing, preservedOnly: true }
        : {
            code: preserved,
            name: `Hạng ${preserved}`,
            shortLabel: preserved,
            gplxClass: preserved,
            trainingDays: 0,
            minAge: 18,
            isUpgrade: false,
            campusCodes: [],
            enabledOnAnyCampus: false,
            hasProgramSetting: progKeySet.has(preserved.toUpperCase()),
            preservedOnly: true,
          },
      ...filtered,
    ];
  }

  return filtered;
}

export function useTrainingClassOptions(campusCode?: string, preserveCode?: string) {
  const programsQuery = useGetSetting('training.programs', {
    query: { retry: false },
  });
  const classesQuery = useListTrainingClasses({ active_only: true });
  const campusesQuery = useListAdmissionCampuses();

  const programKeys = useMemo(() => {
    const value = programsQuery.data?.data?.value;
    if (!value || typeof value !== 'object' || Array.isArray(value)) return [] as string[];
    return programSettingKeys(value as Record<string, unknown>);
  }, [programsQuery.data]);

  const trainingClasses = useMemo(() => classesQuery.data?.data ?? [], [classesQuery.data]);
  const campuses = useMemo(() => campusesQuery.data?.data ?? [], [campusesQuery.data]);

  const options = useMemo(
    () =>
      buildTrainingClassOptions({
        trainingClasses,
        campuses,
        programKeys,
        campusCode,
        preserveCode,
      }),
    [trainingClasses, campuses, programKeys, campusCode, preserveCode],
  );

  return {
    options,
    campuses,
    trainingClasses,
    isLoading: classesQuery.isPending || campusesQuery.isPending,
  };
}

export function useLicenseClasses(campusCode?: string): string[] {
  const { options } = useTrainingClassOptions(campusCode);
  return useMemo(() => options.map((o) => o.code), [options]);
}
