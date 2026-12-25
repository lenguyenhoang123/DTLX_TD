import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { CopyTableButton } from '@/components/shared/CopyTableButton';
import { Field, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { adminPagePath } from '@/configs/app-routes';
import { fetchAllFiltered } from '@/lib/fetch-all';
import { useAuthStore } from '@/stores/auth';
import { getErrorMessage } from '@/utils/error';
import { listSchedules, useGetScheduleOptions } from '@/api/endpoints/schedules/schedules';
import type { Schedule } from '@/api/models';
import { fmtDate } from '@/components/features/admin/format';
import { ScheduleEditorDialog, type NewSession } from './ScheduleEditorDialog';
import { addDays, EVENT_COLORS, vnDay, vnInstant, type EventKind } from './schedule-meta';
import { assignments, courseEvents, eventTime, scheduleEvents, type TimetableEvent } from './timetable-events';
import { loadExamEvents, showExamEvents } from './timetable-exams';
import { useScheduleManagement } from './useScheduleManagement';
import './timetable.css';

type View = 'day' | 'week' | 'month';
const VIEWS: Array<[View, string]> = [['day', 'Ngày'], ['week', 'Tuần'], ['month', 'Tháng']];
const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const WEEKDAYS_LONG = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật'];
/** Thứ trong tuần, 0 là thứ Hai. */
const weekday = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
const monday = (day: string) => addDays(day, -weekday(day));

function shiftMonth(day: string, n: number) {
  const d = new Date(`${day.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
}

export default function TimetablePage() {
  const permissions = useAuthStore((s) => s.permissions);
  const userId = useAuthStore((s) => s.user?.id);
  const canEdit = useScheduleManagement('edit');
  const canPlan = useScheduleManagement('manage');
  const today = vnDay(new Date());
  const [view, setView] = useState<View>('week');
  const [anchor, setAnchor] = useState(today);
  const [course, setCourse] = useState('');
  const [teacher, setTeacher] = useState('');
  const [kind, setKind] = useState('');
  const [selected, setSelected] = useState<TimetableEvent | null>(null);
  const [editor, setEditor] = useState<{ schedule?: Schedule; initial: NewSession } | null>(null);

  const first = view === 'day' ? anchor : monday(view === 'month' ? `${anchor.slice(0, 7)}-01` : anchor);
  const days = Array.from({ length: { day: 1, week: 7, month: 42 }[view] }, (_, i) => addDays(first, i));
  const from = first;
  const to = days[days.length - 1]!;
  const label = view === 'day'
    ? `${WEEKDAYS_LONG[weekday(anchor)]}, ${fmtDate(anchor)}`
    : view === 'week'
      ? `Tuần ${fmtDate(from)} – ${fmtDate(to)}`
      : `Tháng ${Number(anchor.slice(5, 7))}/${anchor.slice(0, 4)}`;

  const optionsQuery = useGetScheduleOptions({ query: { enabled: permissions.has('schedule:read') } });
  const options = optionsQuery.data?.data;
  const sessions = useQuery({
    queryKey: ['/api/v1/schedules', 'timetable', from, to, course, teacher],
    queryFn: () => fetchAllFiltered((page) => listSchedules({
      ...page,
      from: vnInstant(from, '00:00:00'),
      to: vnInstant(addDays(to, 1), '00:00:00'),
      course_id: course || undefined,
      instructor_id: teacher || undefined,
      sort: 'start_at',
      order: 'asc',
    }), Infinity),
    enabled: permissions.has('schedule:read'),
  });
  const showExams = showExamEvents(permissions, teacher, kind);
  const exams = useQuery({
    queryKey: ['/api/v1/exam-sessions', 'timetable', userId, from, to, course],
    queryFn: ({ signal }) => loadExamEvents(from, to, course, signal),
    enabled: showExams,
  });

  const events = [
    ...scheduleEvents(sessions.data?.rows ?? [], from, to),
    ...(teacher ? [] : courseEvents((options?.courses ?? []).filter((c) => !course || c.id === course), from, to)),
    ...(showExams ? exams.data?.rows ?? [] : []),
  ]
    .filter((e) => !kind || e.kind === kind)
    .sort((a, b) => a.day.localeCompare(b.day) || (a.start ?? '').localeCompare(b.start ?? ''));

  const loading = sessions.isFetching || optionsQuery.isFetching || (showExams && exams.isFetching);
  const error = sessions.error ?? optionsQuery.error ?? (showExams ? exams.error : null);

  const move = (step: number) =>
    setAnchor(view === 'month' ? shiftMonth(anchor, step) : addDays(anchor, view === 'week' ? step * 7 : step));
  const openDay = (day: string) => { setAnchor(day); setView('day'); };
  const add = (day: string) => setEditor({ initial: { day, course, instructor: teacher } });
  const open = (e: TimetableEvent) => {
    if (e.schedule && canEdit && options) setEditor({ schedule: e.schedule, initial: { day: e.day, course, instructor: teacher } });
    else setSelected(e);
  };

  const dot = (k: EventKind) => <i className="timetable-dot" style={{ backgroundColor: EVENT_COLORS[k] }} />;
  const chip = (e: TimetableEvent) => (
    <button key={e.id} type="button" className="timetable-event" style={{ borderLeftColor: EVENT_COLORS[e.kind] }} onClick={() => open(e)}>
      <span>{e.start && <b>{eventTime(e)} </b>}{e.title}</span>
      {view === 'week' && e.sub && <small>{e.sub}</small>}
    </button>
  );

  return (
    <section className="timetable space-y-4">
      <header className="timetable-heading">
        <div>
          <h1>Thời khoá biểu</h1>
          <p>Lịch học lý thuyết, thực hành, phân công giáo viên và xe; tự hiện kế hoạch khoá học, kỳ sát hạch, giờ tập sân, lịch DAT. Báo trùng khi một giáo viên hoặc một xe có hai buổi cùng giờ.</p>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-2">
          {canPlan && <Button asChild variant="outline"><Link to={adminPagePath('cabins')}>Lịch cabin – DAT</Link></Button>}
          {canEdit && <Button disabled={!options} onClick={() => add(view === 'day' ? anchor : today)}>Thêm buổi học</Button>}
        </div>
      </header>

      <div className="timetable-tools">
        <div className="timetable-nav">
          <Button variant="outline" size="icon" aria-label="Trước" onClick={() => move(-1)}><ChevronLeft size={16} /></Button>
          <Button variant="outline" onClick={() => setAnchor(today)}>Hôm nay</Button>
          <Button variant="outline" size="icon" aria-label="Sau" onClick={() => move(1)}><ChevronRight size={16} /></Button>
          <strong>{label}</strong>
        </div>
        <div className="timetable-views" role="group" aria-label="Chế độ xem">
          {VIEWS.map(([v, name]) => <Button key={v} variant={view === v ? 'default' : 'outline'} aria-pressed={view === v} onClick={() => setView(v)}>{name}</Button>)}
        </div>
        <Field label="Khoá">
          <Select value={course} onChange={(e) => setCourse(e.target.value)}>
            <option value="">Tất cả</option>
            {options?.courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Giáo viên">
          <Select value={teacher} onChange={(e) => setTeacher(e.target.value)}>
            <option value="">Tất cả</option>
            {options?.instructors.filter((i) => i.status === 'ACTIVE').map((i) => <option key={i.id} value={i.id}>{i.full_name}</option>)}
          </Select>
        </Field>
        <Field label="Loại">
          <Select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">Tất cả</option>
            {Object.keys(EVENT_COLORS).map((k) => <option key={k}>{k}</option>)}
          </Select>
        </Field>
        <CopyTableButton
          disabled={loading || !!error}
          headers={['Ngày', 'Giờ', 'Loại', 'Nội dung', 'Giáo viên', 'Xe']}
          rows={() => events.map((e) => [fmtDate(e.day), eventTime(e), e.kind, e.title, e.instructor, e.vehicle])}
        />
      </div>

      {loading && <p className="text-sm text-muted-foreground" role="status">Đang tải lịch…</p>}
      {error && <p role="alert" className="text-sm text-destructive">{getErrorMessage(error)}</p>}

      {view === 'day' && (events.length ? (
        <div className="timetable-table">
          <table>
            <thead><tr>{['Giờ', 'Loại', 'Nội dung', 'Giáo viên', 'Xe', 'Địa điểm'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id}>
                  <td><b>{eventTime(e)}</b></td>
                  <td>{dot(e.kind)}{e.kind}</td>
                  <td>
                    <button type="button" className="timetable-text-button" onClick={() => open(e)}>{e.title}</button>
                    {e.content && <small className="block text-muted-foreground">{e.content}</small>}
                  </td>
                  <td>{e.instructor}</td>
                  <td>{e.vehicle}</td>
                  <td>{e.schedule ? e.location : e.sub}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : !loading && !error && <p className="text-sm text-muted-foreground">Không có lịch trong ngày này.</p>)}

      {view !== 'day' && (
        <div className="timetable-scroll">
          <div className={`timetable-grid timetable-${view}`}>
            {view === 'month' && WEEKDAYS.map((w) => <div key={w} className="timetable-weekday">{w}</div>)}
            {days.map((day) => {
              const items = events.filter((e) => e.day === day);
              const outside = view === 'month' && day.slice(0, 7) !== anchor.slice(0, 7);
              return (
                <div key={day} className={`timetable-cell ${day === today ? 'is-today' : ''} ${outside ? 'outside-month' : ''}`}>
                  <button type="button" className="timetable-day" onClick={() => openDay(day)}>
                    {view === 'week' ? `${WEEKDAYS[weekday(day)]} ${fmtDate(day).slice(0, 5)}` : Number(day.slice(8))}
                  </button>
                  {(view === 'month' ? items.slice(0, 3) : items).map(chip)}
                  {view === 'month' && items.length > 3 && <button type="button" className="timetable-text-button" onClick={() => openDay(day)}>+{items.length - 3} khác</button>}
                  {view === 'week' && !items.length && <small className="text-muted-foreground">—</small>}
                  {view === 'week' && canEdit && <Button variant="outline" size="sm" className="mt-1 w-full px-1" disabled={!options} onClick={() => add(day)}>+ Buổi học</Button>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {view === 'week' && <Assignments events={events} />}

      <div className="timetable-legend">
        {Object.entries(EVENT_COLORS).map(([name, color]) => <span key={name}><i style={{ backgroundColor: color }} />{name}</span>)}
      </div>

      {selected && (
        <FormDialog open onOpenChange={(value) => !value && setSelected(null)} title={selected.title} className="max-w-xl"
          footer={<Button variant="outline" onClick={() => setSelected(null)}>Đóng</Button>}>
          <div className="space-y-2 text-sm">
            <p>{fmtDate(selected.day)} · {selected.start ? eventTime(selected) : 'cả ngày'}</p>
            {selected.sub && <p className="text-muted-foreground">{selected.sub}</p>}
            {selected.content && <p>{selected.content}</p>}
            {selected.source && <p className="text-xs text-muted-foreground">Mục này lấy từ {selected.source}; sửa ở màn hình đó.</p>}
          </div>
        </FormDialog>
      )}
      {editor && options && <ScheduleEditorDialog {...editor} options={options} onClose={() => setEditor(null)} />}
    </section>
  );
}

function Assignments({ events }: { events: readonly TimetableEvent[] }) {
  const rows = assignments(events);
  return (
    <div className="timetable-assignment">
      <h2>Phân công giáo viên tuần này</h2>
      {rows.length ? (
        <div className="timetable-table">
          <table>
            <thead><tr><th>Giáo viên</th><th className="num">Số buổi</th><th className="num">Số giờ</th><th>Xe</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.id}><td>{r.name}</td><td className="num">{r.count}</td><td className="num">{r.hours}</td><td>{r.vehicles}</td></tr>)}</tbody>
          </table>
        </div>
      ) : <p className="text-sm text-muted-foreground">Chưa có buổi học nào được phân công trong tuần.</p>}
    </div>
  );
}
