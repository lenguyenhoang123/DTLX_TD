type HoursInput = string | number;

export interface ProgramHours {
  theory_hours: HoursInput;
  practice_hours: HoursInput;
  total_hours: HoursInput;
  yard_hours: HoursInput;
  road_hours: HoursInput;
  cabin_hours: HoursInput;
}

interface HoursCheck {
  label: string;
  difference: number;
  matches: boolean;
}

function compareHours(label: string, expected: HoursInput, parts: HoursInput[]): HoursCheck[] {
  if (expected === '') return [];
  const sum = parts.reduce<number>((total, part) => total + Number(part), 0);
  const difference = Math.abs(sum - Number(expected));
  if (!Number.isFinite(difference)) return [];
  // Còn ô trống thì chưa cộng đủ, chỉ chắc chắn sai khi các ô đã nhập vượt tổng.
  if (parts.includes('') && sum <= Number(expected) + 0.01) return [];
  return [{ label, difference, matches: difference <= 0.01 }];
}

export function programHourChecks(hours: ProgramHours): HoursCheck[] {
  return [
    ...compareHours('Lý thuyết + thực hành so với tổng', hours.total_hours, [
      hours.theory_hours, hours.practice_hours,
    ]),
    ...compareHours('Sân + đường + cabin so với thực hành', hours.practice_hours, [
      hours.yard_hours, hours.road_hours, hours.cabin_hours,
    ]),
  ];
}
