import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/premium-controls';
import { CalendarDatePicker } from '@/components/ui/calendar-date-picker';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Field, Select } from '@/components/shared/Field';
import { Loading } from '@/components/shared/Feedback';
import { useAuthStore } from '@/stores/auth';
import { getErrorMessage } from '@/utils/error';
import { fetchAllFiltered } from '@/lib/fetch-all';
import { queryClient } from '@/lib/query-client';
import { cn } from '@/lib/utils';
import {
  listSchedules,
  useDeleteSchedule,
} from '@/api/endpoints/schedules/schedules';
import { useListCourses } from '@/api/endpoints/courses/courses';
import { useListInstructors } from '@/api/endpoints/instructors/instructors';
import { useListVehicles } from '@/api/endpoints/vehicles/vehicles';
import type { ListSchedulesParams, Schedule } from '@/api/models';
import { fmtDate } from '@/components/features/admin/format';
import { panel } from '@/components/features/admin/scheduling/schedule-meta';
import { useScheduleManagement } from '@/components/features/admin/scheduling/useScheduleManagement';
import { ScheduleEditorDialog } from '@/components/features/admin/scheduling/ScheduleEditorDialog';
import { ParticipantsDialog } from '@/components/features/admin/scheduling/ParticipantsDialog';

/**
 * CN-D03 — Thời khóa biểu trên schedule module hiện hữu.
 * Day/Week/Month view + điều hướng + lọc khóa/GV/loại buổi/xe,
 * tạo-sửa-huỷ-qua dialog có sẵn, tổng buổi/giờ/xe theo khoảng
 * đang xem. Xung đột tài nguyên do BE validate khi tạo/sửa
 * (409 → toast trong ScheduleEditorDialog).
 */

type ViewMode = 'day' | 'week' | 'month';
type TypeFilter = '' | 'CABIN' | 'DAT' | 'PRACTICE_YARD';

const TYPE_LABELS: Record<string, string> = {
  CABIN: 'Cabin',
  DAT: 'DAT',
  PRACTICE_YARD: 'Tập sân',
};

const TYPE_TONES: Record<string, string> = {
  CABIN: 'border-sky-300 bg-sky-50 text-sky-900',
  DAT: 'border-primary/30 bg-primary-soft text-primary-dark',
  PRACTICE_YARD: 'border-primary/30 bg-primary-soft text-primary-dark',
};

const DAY_MS = 86_400_000;
const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function startOfWeek(d: Date): Date {
  const day = startOfDay(d);
  const dow = (day.getDay() + 6) % 7; // Monday-first
  return new Date(day.getTime() - dow * DAY_MS);
}

function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function rangeFor(mode: ViewMode, base: Date): { from: Date; to: Date } {
  if (mode === 'day') {
    const from = startOfDay(base);
    return { from, to: new Date(from.getTime() + DAY_MS) };
  }
  if (mode === 'week') {
    const from = startOfWeek(base);
    return { from, to: new Date(from.getTime() + 7 * DAY_MS) };
  }
  const first = startOfMonth(base);
  // Lưới tháng: từ thứ Hai của tuần chứa ngày 1 tới hết chủ nhật
  // của tuần chứa ngày cuối.
  const from = startOfWeek(first);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  const to = new Date(
    startOfWeek(last).getTime() + 7 * DAY_MS,
  );
  return { from, to };
}

function shift(mode: ViewMode, base: Date, dir: -1 | 1): Date {
  if (mode === 'day') {
    return new Date(base.getTime() + dir * DAY_MS);
  }
  if (mode === 'week') {
    return new Date(base.getTime() + dir * 7 * DAY_MS);
  }
  return new Date(base.getFullYear(), base.getMonth() + dir, 1);
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function timeHM(iso?: string): string {
  if (!iso) return '--:--';
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function hoursOf(s: Schedule): number {
  if (!s.start_at || !s.end_at) return 0;
  return Math.max(
    0,
    (new Date(s.end_at).getTime() - new Date(s.start_at).getTime()) / 3_600_000,
  );
}

export default function TimetableView() {
  const permissions = useAuthStore((s) => s.permissions);
  const canManage = useScheduleManagement();
  const canEdit = useScheduleManagement('edit');
  const [mode, setMode] = useState<ViewMode>('week');
  const [base, setBase] = useState(() => new Date());
  const [filters, setFilters] = useState<{
    course_id?: string;
    instructor_id?: string;
    vehicle_id?: string;
    schedule_type?: TypeFilter;
  }>({});
  const [viewing, setViewing] = useState<Schedule | null>(null);
  const [editing, setEditing] = useState<Schedule | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Schedule | null>(null);
  const del = useDeleteSchedule();

  const canCourse = permissions.has('course:read');
  const canInstructor = permissions.has('instructor:read');
  const canVehicle = permissions.has('vehicle:read');
  const courses = useListCourses({ per_page: 100 }, { query: { enabled: canCourse } });
  const instructors = useListInstructors(
    { per_page: 100 },
    { query: { enabled: canInstructor } },
  );
  const vehicles = useListVehicles(
    { per_page: 100 },
    { query: { enabled: canVehicle } },
  );

  const { from, to } = useMemo(() => rangeFor(mode, base), [mode, base]);
  const fromIso = from.toISOString();
  const toIso = to.toISOString();

  const query = useQuery({
    queryKey: [
      '/api/v1/schedules',
      'timetable',
      fromIso,
      toIso,
      filters.course_id,
      filters.instructor_id,
      filters.vehicle_id,
      filters.schedule_type,
    ],
    queryFn: async () => {
      const params: ListSchedulesParams = {
        from: fromIso,
        to: toIso,
        sort: 'start_at',
        order: 'asc',
        ...(filters.course_id ? { course_id: filters.course_id } : {}),
        ...(filters.instructor_id
          ? { instructor_id: filters.instructor_id }
          : {}),
        ...(filters.vehicle_id ? { vehicle_id: filters.vehicle_id } : {}),
        ...(filters.schedule_type
          ? { schedule_type: filters.schedule_type }
          : {}),
      };
      const { rows } = await fetchAllFiltered(({ page, per_page }) =>
        listSchedules({ ...params, page, per_page }),
      );
      return rows;
    },
    staleTime: 30_000,
  });
  const events = useMemo(
    () =>
      (query.data ?? [])
        .filter((s) => s.start_at)
        .sort(
          (a, b) =>
            new Date(a.start_at!).getTime() - new Date(b.start_at!).getTime(),
        ),
    [query.data],
  );

  const courseName = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of courses.data?.data ?? []) if (c.id) m.set(c.id, c.code ?? c.id);
    return m;
  }, [courses.data]);
  const instructorName = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of instructors.data?.data ?? [])
      if (i.id) m.set(i.id, `${i.code ?? ''} ${i.full_name ?? ''}`.trim());
    return m;
  }, [instructors.data]);
  const vehicleName = useMemo(() => {
    const m = new Map<string, string>();
    for (const v of vehicles.data?.data ?? [])
      if (v.id) m.set(v.id, v.plate_number ?? v.id);
    return m;
  }, [vehicles.data]);

  /** Tổng buổi/giờ/xe/GV của khoảng đang xem (CN-D03). */
  const stats = useMemo(() => {
    const vehiclesSet = new Set<string>();
    const instructorsSet = new Set<string>();
    let hours = 0;
    for (const s of events) {
      hours += hoursOf(s);
      if (s.vehicle_id) vehiclesSet.add(s.vehicle_id);
      if (s.instructor_id) instructorsSet.add(s.instructor_id);
    }
    return {
      sessions: events.length,
      hours,
      vehicles: vehiclesSet.size,
      instructors: instructorsSet.size,
    };
  }, [events]);

  const days = useMemo(() => {
    const out: Date[] = [];
    if (mode === 'day') return [from];
    for (let t = from.getTime(); t < to.getTime(); t += DAY_MS) {
      out.push(new Date(t));
    }
    return out;
  }, [mode, from, to]);

  const byDay = useMemo(() => {
    const m = new Map<number, Schedule[]>();
    for (const s of events) {
      const key = startOfDay(new Date(s.start_at!)).getTime();
      const arr = m.get(key) ?? [];
      arr.push(s);
      m.set(key, arr);
    }
    return m;
  }, [events]);

  const rangeLabel =
    mode === 'day'
      ? fmtDate(fromIso.slice(0, 10))
      : mode === 'week'
        ? `${fmtDate(fromIso.slice(0, 10))} — ${fmtDate(
            new Date(to.getTime() - DAY_MS).toISOString().slice(0, 10),
          )}`
        : `Tháng ${base.getMonth() + 1}/${base.getFullYear()}`;

  const renderEvent = (s: Schedule, compact: boolean) => {
    const st = s.schedule_type ?? '';
    const tone = TYPE_TONES[st] ?? 'border-input bg-muted/40';
    const title = courseName.get(s.course_id ?? '') ?? 'Khoá học';
    const teacher = s.instructor_id
      ? instructorName.get(s.instructor_id) ?? 'GV'
      : 'Chưa phân GV';
    const vehicle = s.vehicle_id ? vehicleName.get(s.vehicle_id) : null;
    const count = s.participants?.length ?? 0;
    return (
      <div
        key={s.id}
        className={cn(
          'group rounded-md border-l-4 p-1.5 text-left text-xs',
          tone,
          compact && 'p-1',
        )}
      >
        <div className="flex items-center justify-between gap-1">
          <button
            type="button"
            className="min-w-0 flex-1 truncate text-left font-semibold hover:underline"
            onClick={() => setViewing(s)}
            title={`${title} — ${teacher}`}
          >
            {timeHM(s.start_at)}
            {s.end_at ? `–${timeHM(s.end_at)}` : ''} · {title}
          </button>
          {(canEdit || canManage) && !compact && (
            <span className="hidden shrink-0 gap-0.5 group-hover:flex">
              {canEdit && <button
                type="button"
                aria-label="Sửa buổi"
                className="rounded p-0.5 hover:bg-white/60"
                onClick={() => setEditing(s)}
              >
                <Pencil className="h-3 w-3" />
              </button>}
              {canManage && <button
                type="button"
                aria-label="Huỷ buổi"
                className="rounded p-0.5 hover:bg-white/60"
                onClick={() => setDeleting(s)}
              >
                <Trash2 className="h-3 w-3" />
              </button>}
            </span>
          )}
        </div>
        {!compact && (
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] opacity-80">
            <span>{TYPE_LABELS[st] ?? st}</span>
            <span>{teacher}</span>
            {vehicle && <span>Xe {vehicle}</span>}
            {count > 0 && (
              <span className="inline-flex items-center gap-0.5">
                <Users className="h-3 w-3" /> {count}
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3">
      <div className={cn(panel, 'flex flex-wrap items-center gap-2')}>
        <Tabs
          label="Chế độ xem"
          value={mode}
          onChange={setMode}
          items={[
            { value: 'day', label: 'Ngày' },
            { value: 'week', label: 'Tuần' },
            { value: 'month', label: 'Tháng' },
          ]}
        />
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            aria-label="Khoảng trước"
            onClick={() => setBase(shift(mode, base, -1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setBase(new Date())}>
            Hôm nay
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Khoảng sau"
            onClick={() => setBase(shift(mode, base, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <span className="min-w-36 font-medium">{rangeLabel}</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {canManage && (
            <Button size="sm" onClick={() => setEditing('new')}>
              <Plus className="mr-1 h-4 w-4" /> Tạo buổi học
            </Button>
          )}
        </div>
      </div>

      <div className={cn(panel, 'grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-5')}>
        <Field label="Loại buổi">
          <Select
            value={filters.schedule_type ?? ''}
            onChange={(e) =>
              setFilters({
                ...filters,
                schedule_type: e.target.value as TypeFilter || undefined,
              })
            }
          >
            <option value="">— Tất cả —</option>
            <option value="CABIN">Cabin</option>
            <option value="DAT">DAT</option>
            <option value="PRACTICE_YARD">Tập sân</option>
          </Select>
        </Field>
        <Field label="Khoá học">
          <Select
            value={filters.course_id ?? ''}
            onChange={(e) =>
              setFilters({ ...filters, course_id: e.target.value || undefined })
            }
          >
            <option value="">— Tất cả —</option>
            {(courses.data?.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.code}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Giáo viên">
          <Select
            value={filters.instructor_id ?? ''}
            onChange={(e) =>
              setFilters({
                ...filters,
                instructor_id: e.target.value || undefined,
              })
            }
          >
            <option value="">— Tất cả —</option>
            {(instructors.data?.data ?? []).map((i) => (
              <option key={i.id} value={i.id}>
                {i.code} · {i.full_name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Xe">
          <Select
            value={filters.vehicle_id ?? ''}
            onChange={(e) =>
              setFilters({ ...filters, vehicle_id: e.target.value || undefined })
            }
          >
            <option value="">— Tất cả —</option>
            {(vehicles.data?.data ?? []).map((v) => (
              <option key={v.id} value={v.id}>
                {v.plate_number}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Nhảy đến ngày">
          <CalendarDatePicker
            aria-label="Nhảy đến ngày"
            value={base.toISOString().slice(0, 10)}
            onValueChange={(v) => v && setBase(new Date(v + 'T00:00:00'))}
          />
        </Field>
      </div>

      <div className={cn(panel, 'flex flex-wrap items-center gap-x-4 gap-y-1 text-sm')}>
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-4 w-4 text-muted-foreground" />
          <b>{stats.sessions}</b> buổi
        </span>
        <span>
          <b>{stats.hours.toFixed(1)}</b> giờ
        </span>
        <span>
          <b>{stats.vehicles}</b> xe được phân công
        </span>
        <span>
          <b>{stats.instructors}</b> giáo viên
        </span>
        {query.isFetching && (
          <span className="text-xs text-muted-foreground">Đang tải…</span>
        )}
      </div>

      {query.isPending && <Loading label="Đang tải thời khoá biểu..." />}
      {query.isError && (
        <div role="alert" className={cn(panel, 'flex items-center justify-between')}>
          <p className="text-sm text-destructive">{getErrorMessage(query.error)}</p>
          <Button variant="outline" onClick={() => query.refetch()}>
            Thử lại
          </Button>
        </div>
      )}

      {query.data && mode === 'day' && (
        <div className={cn(panel, 'space-y-2')}>
          {(byDay.get(startOfDay(base).getTime()) ?? []).map((s) =>
            renderEvent(s, false),
          )}
          {!(byDay.get(startOfDay(base).getTime()) ?? []).length && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Không có buổi học nào trong ngày này.
            </p>
          )}
        </div>
      )}

      {query.data && mode === 'week' && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-7">
          {days.map((d, i) => {
            const list = byDay.get(startOfDay(d).getTime()) ?? [];
            const today = sameDay(d, new Date());
            return (
              <section
                key={d.toISOString()}
                className={cn(
                  'min-h-28 rounded-lg border bg-card p-2',
                  today && 'border-primary/60 ring-1 ring-primary/30',
                )}
              >
                <header className="mb-1.5 flex items-baseline justify-between">
                  <span className="text-xs font-semibold text-muted-foreground">
                    {WEEKDAYS[i]}
                  </span>
                  <span
                    className={cn(
                      'text-sm font-semibold',
                      today && 'text-primary',
                    )}
                  >
                    {d.getDate()}/{d.getMonth() + 1}
                  </span>
                </header>
                <div className="space-y-1">
                  {list.map((s) => renderEvent(s, true))}
                  {!list.length && (
                    <p className="py-2 text-center text-[11px] text-muted-foreground">
                      —
                    </p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {query.data && mode === 'month' && (
        <div className="overflow-x-auto">
          <div className="grid min-w-[840px] grid-cols-7 gap-px rounded-lg border bg-border">
            {WEEKDAYS.map((w) => (
              <div
                key={w}
                className="bg-muted px-2 py-1 text-center text-xs font-semibold text-muted-foreground"
              >
                {w}
              </div>
            ))}
            {days.map((d) => {
              const list = byDay.get(startOfDay(d).getTime()) ?? [];
              const inMonth = d.getMonth() === base.getMonth();
              const today = sameDay(d, new Date());
              return (
                <div
                  key={d.toISOString()}
                  className={cn(
                    'min-h-24 bg-card p-1.5',
                    !inMonth && 'opacity-45',
                    today && 'ring-1 ring-inset ring-primary/40',
                  )}
                >
                  <div className="mb-1 flex items-baseline justify-between">
                    <span
                      className={cn('text-xs font-semibold', today && 'text-primary')}
                    >
                      {d.getDate()}
                    </span>
                    {list.length > 0 && (
                      <span className="text-[10px] text-muted-foreground">
                        {list.length} buổi
                      </span>
                    )}
                  </div>
                  <div className="space-y-0.5">
                    {list.slice(0, 3).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setViewing(s)}
                        className={cn(
                          'block w-full truncate rounded border-l-2 px-1 py-0.5 text-left text-[10px] font-medium hover:underline',
                          TYPE_TONES[s.schedule_type ?? ''] ??
                            'border-input bg-muted/40',
                        )}
                      >
                        {timeHM(s.start_at)} {TYPE_LABELS[s.schedule_type ?? '']}{' '}
                        {courseName.get(s.course_id ?? '') ?? ''}
                      </button>
                    ))}
                    {list.length > 3 && (
                      <button
                        type="button"
                        className="w-full text-left text-[10px] text-muted-foreground hover:underline"
                        onClick={() => {
                          setBase(d);
                          setMode('day');
                        }}
                      >
                        +{list.length - 3} nữa…
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {viewing && (
        <ParticipantsDialog
          key={viewing.id}
          schedule={viewing}
          onClose={() => setViewing(null)}
        />
      )}
      {editing && (editing === 'new' ? canManage : canEdit) && (
        <ScheduleEditorDialog
          type={
            filters.schedule_type === 'DAT' ? 'DAT' : 'CABIN'
          }
          schedule={editing}
          onClose={() => {
            setEditing(null);
            void queryClient.invalidateQueries({
              queryKey: ['/api/v1/schedules'],
            });
          }}
        />
      )}
      <ConfirmDialog
        confirmLabel="Hủy lịch"
        tone="destructive"
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Huỷ lịch?"
        description="Huỷ lịch học này cùng danh sách học viên tham gia. Tiến độ đào tạo đã ghi nhận sẽ không bị ảnh hưởng."
        pending={del.isPending}
        onConfirm={async () => {
          if (!deleting?.id) return;
          try {
            await del.mutateAsync({ id: deleting.id });
            void queryClient.invalidateQueries({
              queryKey: ['/api/v1/schedules'],
            });
            setDeleting(null);
            toast.success('Đã huỷ lịch');
          } catch (err) {
            setDeleting(null);
            toast.error(getErrorMessage(err));
          }
        }}
      />
    </div>
  );
}
