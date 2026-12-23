import { Link } from 'react-router-dom';
import { useOrgAccessibleRoutes, useOrgModel } from '@/auth/org-meta';
import { canAccessUserPage } from '@/auth/permissions';
import { adminPagePath } from '@/configs/app-routes';
import { loadExamEvents, showExamEvents } from './timetable-exams';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, Select } from '@/components/shared/Field';
import { CopyTableButton } from '@/components/shared/CopyTableButton';
import { FormDialog } from '@/components/shared/FormDialog';
import { useAuthStore } from '@/stores/auth';
import { listSchedules } from '@/api/endpoints/schedules/schedules';
import { listCourses } from '@/api/endpoints/courses/courses';
import { listInstructors } from '@/api/endpoints/instructors/instructors';
import { listVehicles } from '@/api/endpoints/vehicles/vehicles';
import type { Schedule } from '@/api/models';
import { fetchAllFiltered } from '@/lib/fetch-all';
import { getErrorMessage } from '@/utils/error';
import { scheduleDateRange, scheduleTypeLabel } from './schedule-meta';
import { ScheduleEditorDialog } from './ScheduleEditorDialog';
import { useScheduleManagement } from './useScheduleManagement';
import SchedulesPage from './SchedulesPage';
import './timetable.css';

const colors = {
  'Lý thuyết': '#2563eb',
  'Thực hành sa hình': 'var(--brand)',
  'Đường trường': '#d97706',
  'Mô tô trong hình': '#db2777',
  Cabin: '#7c3aed',
  'Ôn tập': 'var(--brand-d)',
  'Kiểm tra tốt nghiệp': '#9333ea',
  Khác: '#64748b',
  'Giờ tập sân': '#ea580c',
  'Sát hạch': '#dc2626',
  'Khoá học': '#475569',
} as const;
type Kind = keyof typeof colors;
type View = 'day' | 'week' | 'month';
type Event = { id: string; day: string; kind: Kind; title: string; sub: string; start?: string; end?: string; instructor?: string; vehicle?: string; course?: string; schedule?: Schedule };
const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const dateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parseDate = (s: string) => new Date(s + 'T12:00:00');
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
const monday = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));
const format = (s: string) => parseDate(s).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
const time = (s?: string) => s ? new Date(s).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '';
const eventTime = (e: Event) => [time(e.start), time(e.end)].filter(Boolean).join('–') || 'Cả ngày';
const scheduleKind = (s: Schedule): Kind => { const label = scheduleTypeLabel(s); return label in colors ? label as Kind : 'Khác'; };

export default function TimetablePage({ type }: { type: 'CABIN' | 'DAT' }) {
  const permissions = useAuthStore((s) => s.permissions);
  const [view, setView] = useState<View>('week');
  const [anchor, setAnchor] = useState(() => dateKey(new Date()));
  const [course, setCourse] = useState('');
  const [teacher, setTeacher] = useState('');
  const [kind, setKind] = useState('');
  const [selected, setSelected] = useState<Event | null>(null);
  const [management, setManagement] = useState(false);
  const [editing, setEditing] = useState<Schedule | 'new' | null>(null);
  const canManage = useScheduleManagement();
  const canEdit = useScheduleManagement('edit');
  const date = parseDate(anchor);
  const first = view === 'month' ? monday(new Date(date.getFullYear(), date.getMonth(), 1, 12)) : view === 'week' ? monday(date) : date;
  const days = Array.from({ length: view === 'month' ? 42 : view === 'week' ? 7 : 1 }, (_, i) => dateKey(addDays(first, i)));
  const from = days[0]!;
  const to = days[days.length - 1]!;
  const today = dateKey(new Date());
  const label = view === 'month' ? `Tháng ${date.getMonth() + 1}/${date.getFullYear()}` : view === 'week' ? `Tuần ${format(from)} – ${format(to)}` : format(from);
  const courses = useQuery({
    queryKey: ['/api/v1/courses', 'timetable'],
    queryFn: ({ signal }) => fetchAllFiltered((page) => listCourses(page, undefined, signal), Infinity),
    enabled: permissions.has('course:read'),
  });
  const teachers = useQuery({
    queryKey: ['/api/v1/instructors', 'timetable'],
    queryFn: ({ signal }) => fetchAllFiltered((page) => listInstructors(page, undefined, signal), Infinity),
    enabled: permissions.has('instructor:read'),
  });
  const vehicles = useQuery({
    queryKey: ['/api/v1/vehicles', 'timetable'],
    queryFn: ({ signal }) => fetchAllFiltered((page) => listVehicles(page, undefined, signal), Infinity),
    enabled: permissions.has('vehicle:read'),
  });
  const courseName = (id?: string) => courses.data?.rows?.find((c) => c.id === id)?.name ?? courses.data?.rows?.find((c) => c.id === id)?.code ?? '';
  const teacherName = (id?: string) => teachers.data?.rows?.find((t) => t.id === id)?.full_name ?? '';
  const vehicleName = (id?: string) => vehicles.data?.rows?.find((v) => v.id === id)?.plate_number ?? '';
  const query = useQuery({
    queryKey: ['/api/v1/schedules', 'timetable', from, to, course, teacher],
    queryFn: () => fetchAllFiltered((p) => listSchedules({ ...p, ...scheduleDateRange(from, to), course_id: course || undefined, instructor_id: teacher || undefined, sort: 'start_at' }), Infinity),
    enabled: permissions.has('schedule:read'),
  });
  const user = useAuthStore((s) => s.user);
  const routes = useOrgAccessibleRoutes();
  const model = useOrgModel();
  const showExams = showExamEvents(permissions, teacher, kind);
  const exams = useQuery({
    queryKey: ['/api/v1/exam-sessions', 'timetable', user?.id, from, to, course],
    queryFn: ({ signal }) => loadExamEvents(from, to, course, signal),
    enabled: showExams,
  });
  const canOpenExams = showExams && (routes?.has('exams') ?? canAccessUserPage(user, 'exams', permissions, model));
  const events: Event[] = showExams ? [...(exams.data?.rows ?? [])] : [];
  for (const s of query.data?.rows ?? []) {
    if (!s.id || !s.start_at) continue;
    const day = dateKey(new Date(s.start_at));
    const k = scheduleKind(s);
    events.push({ id: s.id, day, kind: k, title: [k, courseName(s.course_id)].filter(Boolean).join(' · '), sub: [teacherName(s.instructor_id ?? undefined), vehicleName(s.vehicle_id ?? undefined)].filter(Boolean).join(' · '), start: s.start_at, end: s.end_at ?? undefined, instructor: s.instructor_id ?? undefined, vehicle: s.vehicle_id ?? undefined, course: s.course_id, schedule: s });
  }
  if (!teacher) for (const c of courses.data?.rows ?? []) {
    if (course && c.id !== course) continue;
    for (const [value, title] of [[c.start_date, 'Khai giảng'], [c.end_date, 'Bế giảng']] as const) {
      if (!value) continue;
      const day = value.slice(0, 10);
      if (day >= from && day <= to) events.push({ id: `${c.id}-${title}`, day, kind: 'Khoá học', title: `${title} ${c.name ?? c.code ?? ''}`, sub: 'Kế hoạch đào tạo', course: c.id });
    }
  }
  const visible = events.filter((e) => e.day >= from && e.day <= to && (!kind || e.kind === kind)).sort((a, b) => a.day.localeCompare(b.day) || (a.start ?? '').localeCompare(b.start ?? ''));
  const assignments = new Map<string, { count: number; hours: number; vehicles: Set<string> }>();
  for (const e of visible) {
    if (!e.instructor) continue;
    const item = assignments.get(e.instructor) ?? { count: 0, hours: 0, vehicles: new Set<string>() };
    item.count += 1;
    if (e.start && e.end) item.hours += Math.max(0, (Date.parse(e.end) - Date.parse(e.start)) / 3600000);
    if (e.vehicle && vehicleName(e.vehicle)) item.vehicles.add(vehicleName(e.vehicle));
    assignments.set(e.instructor, item);
  }
  const move = (direction: number) => setAnchor(dateKey(view === 'month' ? new Date(date.getFullYear(), date.getMonth() + direction, 1, 12) : addDays(date, direction * (view === 'week' ? 7 : 1))));
  const openDay = (day: string) => { setAnchor(day); setView('day'); };
  const chip = (e: Event) => <button key={e.id} type="button" className="timetable-event" style={{ borderLeftColor: colors[e.kind] }} onClick={() => setSelected(e)}><span>{e.start && <b>{eventTime(e)} </b>}{e.title}</span>{e.sub && <small>{e.sub}</small>}</button>;
  return (
    <section className="timetable space-y-4">
      <header className="timetable-heading">
        <div><h1>Thời khoá biểu</h1><p>Lịch học lý thuyết, sa hình, đường trường, mô tô, cabin, ôn tập, kiểm tra tốt nghiệp; phân công giáo viên và xe; kế hoạch khoá học, kỳ sát hạch và giờ tập sân.</p></div>
        {canManage && <Button onClick={() => setEditing('new')}>Thêm buổi học</Button>}
      </header>
      <div className="timetable-tools">
        <div className="timetable-nav">
          <Button variant="outline" size="icon" aria-label="Trước" onClick={() => move(-1)}><ChevronLeft size={16} /></Button>
          <Button variant="outline" onClick={() => setAnchor(today)}>Hôm nay</Button>
          <Button variant="outline" size="icon" aria-label="Sau" onClick={() => move(1)}><ChevronRight size={16} /></Button>
          <strong>{label}</strong>
        </div>
        <div className="timetable-views" aria-label="Chế độ xem">
          {([['day', 'Ngày'], ['week', 'Tuần'], ['month', 'Tháng']] as const).map(([v, name]) => <Button key={v} variant={view === v ? 'default' : 'outline'} aria-pressed={view === v} onClick={() => setView(v)}>{name}</Button>)}
        </div>
        <Field label="Khoá"><Select value={course} onChange={(e) => setCourse(e.target.value)}><option value="">Tất cả</option>{(courses.data?.rows ?? []).map((c) => <option key={c.id} value={c.id}>{c.name ?? c.code}</option>)}</Select></Field>
        <Field label="Giáo viên"><Select value={teacher} onChange={(e) => setTeacher(e.target.value)}><option value="">Tất cả</option>{(teachers.data?.rows ?? []).map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}</Select></Field>
        <Field label="Loại"><Select value={kind} onChange={(e) => setKind(e.target.value)}><option value="">Tất cả</option>{Object.keys(colors).map((k) => <option key={k}>{k}</option>)}</Select></Field>
        <CopyTableButton disabled={query.isFetching || query.isError || (showExams && (exams.isFetching || exams.isError))} headers={['Ngày', 'Giờ', 'Loại', 'Nội dung', 'Giáo viên', 'Xe']} rows={() => visible.map((e) => [format(e.day), eventTime(e), e.kind, e.title, teacherName(e.instructor), vehicleName(e.vehicle)])} />
      </div>
      {(query.isFetching || exams.isFetching) && <p className="text-sm text-muted-foreground" role="status">Đang tải lịch…</p>}
      {(query.isError || courses.isError || teachers.isError || vehicles.isError) && <p role="alert" className="text-sm text-destructive">{getErrorMessage(query.error ?? courses.error ?? teachers.error ?? vehicles.error)}</p>}
      {showExams && exams.isError && <p role="alert">{getErrorMessage(exams.error)}</p>}
      {(query.data?.truncated || (showExams && exams.data?.truncated)) && <p role="alert" className="text-sm text-muted-foreground">Lịch vượt giới hạn tải. Vui lòng thu hẹp khoảng thời gian.</p>}
      {view === 'day' ? <div className="timetable-table"><table><thead><tr>{['Giờ', 'Loại', 'Nội dung', 'Giáo viên', 'Xe', 'Địa điểm / Ghi chú'].map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{visible.map((e) => <tr key={e.id}><td>{eventTime(e)}</td><td>{e.kind}</td><td><button type="button" className="timetable-text-button" onClick={() => setSelected(e)}>{e.title}</button></td><td>{teacherName(e.instructor) || '—'}</td><td>{vehicleName(e.vehicle) || '—'}</td><td>{e.sub || '—'}</td></tr>)}{!visible.length && <tr><td colSpan={6}>Không có lịch trong ngày này.</td></tr>}</tbody></table></div> :
      <div className="timetable-scroll"><div className={`timetable-grid timetable-${view}`}>
        {view === 'month' && weekdays.map((w) => <div key={w} className="timetable-weekday">{w}</div>)}
        {days.map((day, i) => { const items = visible.filter((e) => e.day === day); return <div key={day} className={`timetable-cell ${day === today ? 'is-today' : ''} ${view === 'month' && parseDate(day).getMonth() !== date.getMonth() ? 'outside-month' : ''}`}>
          <button type="button" className="timetable-day" onClick={() => openDay(day)}>{view === 'week' ? `${weekdays[i]} ${format(day).slice(0, 5)}` : Number(day.slice(8))}</button>
          {(view === 'month' ? items.slice(0, 3) : items).map(chip)}
          {view === 'month' && items.length > 3 && <button type="button" className="timetable-text-button" onClick={() => openDay(day)}>+{items.length - 3} khác</button>}
          {view === 'week' && !items.length && <small className="text-muted-foreground">—</small>}
        </div>; })}
      </div></div>}
      {view === 'week' && <div className="timetable-assignment"><h2>Phân công giáo viên tuần này</h2>{assignments.size ? <div className="timetable-table"><table><thead><tr><th>Giáo viên</th><th>Số buổi</th><th>Số giờ</th><th>Xe</th></tr></thead><tbody>{[...assignments.entries()].sort((a, b) => b[1].hours - a[1].hours).map(([id, a]) => <tr key={id}><td>{teacherName(id) || 'Giáo viên đã phân công'}</td><td>{a.count}</td><td>{a.hours.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}</td><td>{[...a.vehicles].join(', ') || '—'}</td></tr>)}</tbody></table></div> : <p className="text-sm text-muted-foreground">Chưa có buổi học nào được phân công trong tuần.</p>}</div>}
      <div className="timetable-legend">{Object.entries(colors).map(([name, color]) => <span key={name}><i style={{ backgroundColor: color }} />{name}</span>)}</div>
      <div><Button variant="outline" aria-expanded={management} onClick={() => setManagement(!management)}>{management ? 'Thu gọn quản lý lịch thực hành' : 'Quản lý lịch Cabin / DAT'}</Button></div>
      {management && <SchedulesPage type={type} />}
      {selected && <FormDialog open onOpenChange={(open) => !open && setSelected(null)} title={selected.title} description={format(selected.day)}><div className="space-y-2 text-sm"><p><b>Loại:</b> {selected.kind}</p><p><b>Thời gian:</b> {eventTime(selected)}</p><p><b>Giáo viên:</b> {teacherName(selected.instructor) || '—'}</p><p><b>Xe:</b> {vehicleName(selected.vehicle) || '—'}</p>{selected.sub && <p>{selected.sub}</p>}{canOpenExams && selected.kind === 'Sát hạch' && <Button asChild><Link to={adminPagePath('exams')}>Kỳ sát hạch</Link></Button>}{canEdit && selected.schedule && <Button variant="outline" onClick={() => { setEditing(selected.schedule!); setSelected(null); }}>Chỉnh sửa buổi học</Button>}</div></FormDialog>}
      {editing && (editing === 'new' ? canManage : canEdit) && <ScheduleEditorDialog type={editing === 'new' ? 'THEORY' : editing.schedule_type ?? 'OTHER'} schedule={editing} selectType onClose={() => setEditing(null)} />}
    </section>
  );
}
