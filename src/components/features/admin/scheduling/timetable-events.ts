import type { Schedule, ScheduleConflict, ScheduleOptions } from '@/api/models';
import { fmtDate } from '@/components/features/admin/format';
import { addDays, SCHEDULE_TYPE_LABELS, scheduleTypeLabel, vnDay, vnTime, type EventKind } from './schedule-meta';

export interface TimetableEvent {
  id: string;
  day: string;
  kind: EventKind;
  title: string;
  sub: string;
  /** Giờ HH:mm; để trống là cả ngày. */
  start?: string;
  end?: string;
  instructor?: string;
  vehicle?: string;
  location?: string;
  content?: string;
  /** Màn hình đang giữ mục này; buổi thêm ngay tại Thời khoá biểu thì không có. */
  source?: string;
  /** Chỉ có ở buổi thêm tại Thời khoá biểu. */
  schedule?: Schedule;
}

const text = (value: unknown) => (typeof value === 'string' ? value : '');
const join = (...parts: Array<string | undefined>) => parts.filter(Boolean).join(' · ');

export function scheduleEvents(rows: readonly Schedule[], from: string, to: string): TimetableEvent[] {
  const events: TimetableEvent[] = [];
  for (const s of rows) {
    if (!s.id || !s.start_at) continue;
    const kind = scheduleTypeLabel(s);
    const base = {
      id: s.id,
      kind,
      instructor: s.instructor_name || undefined,
      vehicle: s.vehicle_plate || undefined,
    };
    if (s.plan_id && s.schedule_type === 'DAT') {
      // Một đợt chạy DAT kéo dài vài ngày: hiện ở từng ngày, end_at là 0 giờ ngày kế tiếp.
      const last = s.end_at ? addDays(vnDay(s.end_at), -1) : vnDay(s.start_at);
      const first = vnDay(s.start_at);
      for (let day = first > from ? first : from; day <= last && day <= to; day = addDays(day, 1)) {
        events.push({
          ...base,
          id: `${s.id}-${day}`,
          day,
          title: join('DAT', s.student_name),
          sub: join(s.vehicle_plate && `Xe ${s.vehicle_plate}`, s.auto_vehicle_plate && `số tự động ${s.auto_vehicle_plate}`),
          source: 'Lịch chạy DAT',
        });
      }
      continue;
    }
    const day = vnDay(s.start_at);
    if (day < from || day > to) continue;
    const timed = { ...base, day, start: vnTime(s.start_at), end: vnTime(s.end_at) };
    if (s.plan_id) {
      const machine = s.meta?.machine_no;
      events.push({
        ...timed,
        title: join('Cabin', s.student_name),
        sub: machine ? `Cabin số ${String(machine)}` : '',
        source: 'Lịch học cabin',
      });
    } else if (kind === 'Giờ tập sân') {
      const yard = s.meta?.yard as { confirmed_at?: unknown } | null | undefined;
      events.push({
        ...timed,
        title: join('Tập sân sát hạch', s.instructor_name),
        sub: join(`${s.participants?.length ?? 0} học viên`, yard?.confirmed_at ? 'Đã xác nhận' : 'Chờ xác nhận'),
        source: 'Giờ tập sân sát hạch',
      });
    } else {
      const location = text(s.meta?.location);
      events.push({
        ...timed,
        title: join(kind, s.course_name),
        sub: join(s.instructor_name, s.vehicle_plate && `xe ${s.vehicle_plate}`, location),
        location,
        content: text(s.meta?.content),
        schedule: s,
      });
    }
  }
  return events;
}

const MILESTONES: Record<string, string> = {
  THEORY: 'Bắt đầu lý thuyết',
  PRACTICE_YARD: 'Bắt đầu sa hình',
  DAT: 'Bắt đầu đường trường',
  GRADUATION: 'Kiểm tra tốt nghiệp',
};

export function courseEvents(courses: ScheduleOptions['courses'], from: string, to: string): TimetableEvent[] {
  return courses.flatMap((c) => {
    const dates: Array<[string | undefined, string]> = [
      [c.start_date, 'Khai giảng'],
      [c.end_date, 'Bế giảng'],
      ...c.milestones.map((m): [string, string] => [m.date, MILESTONES[m.type] ?? '']),
    ];
    return dates.flatMap(([value, label]) => {
      const day = value?.slice(0, 10) ?? '';
      if (!label || day < from || day > to) return [];
      return [{
        id: `${c.id}-${label}`,
        day,
        kind: label === 'Kiểm tra tốt nghiệp' ? ('Kiểm tra tốt nghiệp' as const) : ('Khoá học' as const),
        title: `${label} ${c.name}`,
        sub: 'Kế hoạch đào tạo',
        source: 'kế hoạch đào tạo của khoá',
      }];
    });
  });
}

export const eventTime = (e: Pick<TimetableEvent, 'start' | 'end'>) =>
  [e.start, e.end].filter(Boolean).join('–') || 'Cả ngày';

const minutes = (time = '') => {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return h * 60 + m;
};

/** Số buổi, số giờ và xe của từng giáo viên; chỉ tính buổi thêm tại Thời khoá biểu. */
export function assignments(events: readonly TimetableEvent[]) {
  const by = new Map<string, { name: string; count: number; minutes: number; vehicles: Set<string> }>();
  for (const e of events) {
    const id = e.schedule?.instructor_id;
    if (!id) continue;
    const row = by.get(id) ?? { name: e.instructor ?? '', count: 0, minutes: 0, vehicles: new Set<string>() };
    row.count += 1;
    if (e.start && e.end) row.minutes += Math.max(0, minutes(e.end) - minutes(e.start));
    if (e.vehicle) row.vehicles.add(e.vehicle);
    by.set(id, row);
  }
  return [...by.entries()]
    .map(([id, r]) => ({
      id,
      name: r.name,
      count: r.count,
      hours: String(Math.round(r.minutes / 6) / 10).replace('.', ','),
      minutes: r.minutes,
      vehicles: [...r.vehicles].join(', '),
    }))
    .sort((a, b) => b.minutes - a.minutes);
}

/** Câu báo trùng của mẫu: mỗi buổi trùng tính một lần, giáo viên xét trước xe. */
export function conflictMessage(conflicts: readonly ScheduleConflict[], options?: ScheduleOptions): string {
  const rank = (c: ScheduleConflict) => (c.resource === 'instructor' ? 0 : c.resource === 'vehicle' ? 1 : 2);
  const seen = new Map<string, ScheduleConflict>();
  for (const c of conflicts) {
    const key = `${c.item_start_at ?? ''}|${c.schedule_id ?? ''}`;
    const old = seen.get(key);
    if (!old || rank(c) < rank(old)) seen.set(key, c);
  }
  const who = (c: ScheduleConflict) => {
    if (c.resource === 'instructor')
      return options?.instructors.find((i) => i.id === c.resource_id)?.full_name ?? 'Giáo viên';
    if (c.resource === 'vehicle')
      return `xe ${options?.vehicles.find((v) => v.id === c.resource_id)?.plate_number ?? ''}`.trim();
    return 'Học viên';
  };
  const items = [...seen.values()];
  const type = (c: ScheduleConflict) =>
    SCHEDULE_TYPE_LABELS[c.schedule_type as keyof typeof SCHEDULE_TYPE_LABELS] ?? 'Khác';
  const lines = items.slice(0, 4).map((c) =>
    `${fmtDate(vnDay(c.item_start_at ?? c.start_at ?? ''))}: ${who(c)} đã có buổi ${type(c)} ${[vnTime(c.start_at), vnTime(c.end_at)].filter(Boolean).join('–')}`);
  return `Trùng lịch ${items.length} buổi: ${lines.join('; ')}${items.length > 4 ? '; …' : ''}. Đổi giờ, đổi giáo viên hoặc xe, hoặc đánh dấu "Vẫn lưu khi trùng lịch".`;
}
