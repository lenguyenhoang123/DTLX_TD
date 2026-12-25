// Public center details come from the admissions catalog.

export type PublicTrainingProgram = {
  duration_months?: number;
  total_hours?: number;
  theory_hours: number;
  practice_hours?: number;
};

export type PublicTrainingPrograms = Record<string, Record<string, PublicTrainingProgram>>;

export const TRAINING_PROGRAM_DEFAULTS = {
  B: { duration_months: 3, total_hours: 228, theory_hours: 152, practice_hours: 76 },
  'B.01': { duration_months: 2, total_hours: 196, theory_hours: 136, practice_hours: 60 },
  C1: { duration_months: 3, total_hours: 237, theory_hours: 152, practice_hours: 85 },
  A1: { total_hours: 12, theory_hours: 9, practice_hours: 3 },
  A: { total_hours: 32, theory_hours: 20, practice_hours: 12 },
} as const;

const PROGRAM_DISTANCE: Partial<Record<keyof typeof TRAINING_PROGRAM_DEFAULTS, number>> = {
  B: 1050,
  'B.01': 950,
  C1: 1050,
};

export const TRAINING_PROGRAM_NAMES = {
  B: 'B số sàn',
  'B.01': 'B số tự động',
  C1: 'C1',
  A1: 'Mô tô A1',
  A: 'Mô tô A',
} satisfies Record<keyof typeof TRAINING_PROGRAM_DEFAULTS, string>;

export function publicTrainingCards(programs: PublicTrainingPrograms = {}) {
  return Object.entries(TRAINING_PROGRAM_DEFAULTS).map(([key, defaults]) => {
    const code = key as keyof typeof TRAINING_PROGRAM_DEFAULTS;
    const aliases = code === 'B.01' ? ['B.01', 'B1', 'B TỰ ĐỘNG'] : code === 'B' ? ['B', 'B2'] : [code];
    const find = (layer: Record<string, PublicTrainingProgram> = {}) =>
      Object.entries(layer).find(([id]) => aliases.includes(id.trim().toUpperCase()))?.[1];
    const general = { ...defaults, ...find(programs['']) };
    const campuses = Object.keys(programs).filter(Boolean).sort().flatMap((campus) => {
      const specific = find(programs[campus]);
      return specific ? [{ campus, ...general, ...specific }] : [];
    });
    return {
      code,
      name: TRAINING_PROGRAM_NAMES[code],
      ...general,
      durationLabel: general.duration_months ? `${general.duration_months} tháng` : 'Không quá 10 ngày',
      km: PROGRAM_DISTANCE[code],
      campuses,
    };
  });
}

