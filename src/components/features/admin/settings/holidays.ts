export const MAX_HOLIDAYS = 400;

export interface HolidayDay {
  date: string;
  name: string;
}

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function buildHolidays(rows: readonly HolidayDay[]): { days: HolidayDay[] } | { error: string } {
  const days = rows.map(({ date, name }) => ({ date: date.trim(), name: name.trim() }))
    .filter(({ date, name }) => date || name);
  if (days.length > MAX_HOLIDAYS) return { error: `Tối đa ${MAX_HOLIDAYS} ngày nghỉ.` };

  const seen = new Set<string>();
  for (const { date, name } of days) {
    if (!isCalendarDate(date)) return { error: 'Mỗi ngày nghỉ cần có ngày hợp lệ.' };
    const label = date.split('-').reverse().join('/');
    if (seen.has(date)) return { error: `Ngày nghỉ ${label} bị trùng.` };
    if (!name) return { error: `Thiếu tên ngày nghỉ ${label}.` };
    if (Array.from(name).length > 100) {
      return { error: `Tên ngày nghỉ ${label} không được dài quá 100 ký tự.` };
    }
    seen.add(date);
  }
  return { days: days.sort((a, b) => a.date.localeCompare(b.date)) };
}
