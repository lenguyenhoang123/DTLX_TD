import { useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { toApiError } from '@/lib/api-error';
import { ifMatchHeader } from '@/lib/if-match';
import { queryClient } from '@/lib/query-client';
import { getErrorMessage } from '@/utils/error';
import { createSchedule, deleteSchedule, updateSchedule } from '@/api/endpoints/schedules/schedules';
import type { Schedule, ScheduleConflict, ScheduleOptions, ScheduleScheduleType } from '@/api/models';
import { SCHEDULE_TYPE_LABELS, SCHEDULE_TYPES, vnDay, vnInstant, vnTime } from './schedule-meta';
import { conflictMessage } from './timetable-events';

export interface NewSession {
  day: string;
  course: string;
  instructor: string;
}

const TEACHING = 'ACTIVE';

export function ScheduleEditorDialog({ schedule, initial, options, onClose }: {
  /** Buổi đang sửa; không có là thêm mới. */
  schedule?: Schedule;
  initial: NewSession;
  options: ScheduleOptions;
  onClose: () => void;
}) {
  const plate = (id: string) => options.instructors.find((i) => i.id === id)?.vehicle_id ?? '';
  const [form, setForm] = useState(() => ({
    day: schedule?.start_at ? vnDay(schedule.start_at) : initial.day,
    type: schedule?.schedule_type ?? ('PRACTICE_YARD' as ScheduleScheduleType),
    from: schedule ? vnTime(schedule.start_at) : '07:30',
    to: schedule ? vnTime(schedule.end_at) : '10:30',
    course: schedule ? (schedule.course_id ?? '') : initial.course,
    instructor: schedule ? (schedule.instructor_id ?? '') : initial.instructor,
    vehicle: schedule?.vehicle_id ?? '',
    location: typeof schedule?.meta?.location === 'string' ? schedule.meta.location : '',
    content: typeof schedule?.meta?.content === 'string' ? schedule.meta.content : '',
    weeks: '1',
    force: false,
  }));
  const [conflict, setConflict] = useState('');
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const lock = useRef(false);
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((old) => ({ ...old, [key]: value }));

  const courses = options.courses.filter((c) => c.status !== 'CLOSED' || c.id === form.course);
  const instructors = options.instructors.filter((i) => i.status === TEACHING || i.id === form.instructor);
  const headers = schedule && { headers: ifMatchHeader('training_schedules', schedule.id, schedule.version) };

  async function run(action: () => Promise<unknown>, done: string) {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setConflict('');
    try {
      await action();
      await queryClient.invalidateQueries({ queryKey: ['/api/v1/schedules'] });
      toast.success(done);
      onClose();
    } catch (error) {
      const details = toApiError(error).details as { conflicts?: ScheduleConflict[] } | undefined;
      if (details?.conflicts?.length) setConflict(conflictMessage(details.conflicts, options));
      else toast.error(getErrorMessage(error));
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.day || !form.from || !form.to) {
      toast.error('Nhập ngày, giờ bắt đầu và kết thúc');
      return;
    }
    if (form.to <= form.from) {
      toast.error('Giờ kết thúc phải sau giờ bắt đầu');
      return;
    }
    const common = {
      schedule_type: form.type,
      start_at: vnInstant(form.day, form.from),
      end_at: vnInstant(form.day, form.to),
      location: form.location.trim(),
      content: form.content.trim(),
      force: form.force,
    };
    if (schedule?.id) {
      const id = schedule.id;
      void run(() => updateSchedule(id, {
        ...common,
        ...(form.course ? { course_id: form.course } : { clear_course: true }),
        ...(form.instructor ? { instructor_id: form.instructor } : { clear_instructor: true }),
        ...(form.vehicle ? { vehicle_id: form.vehicle } : { clear_vehicle: true }),
      }, headers), 'Đã lưu buổi học');
      return;
    }
    const weeks = Math.max(1, Math.min(12, Math.trunc(Number(form.weeks)) || 1));
    void run(() => createSchedule({
      ...common,
      repeat_weeks: weeks,
      course_id: form.course || undefined,
      instructor_id: form.instructor || undefined,
      vehicle_id: form.vehicle || undefined,
    }), `Đã thêm ${weeks} buổi học`);
  }

  return (
    <>
      <FormDialog open onOpenChange={(open) => !open && onClose()} pending={pending} title={schedule ? 'Sửa buổi học' : 'Thêm buổi học'}>
        <form onSubmit={submit} noValidate>
          <fieldset disabled={pending} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Ngày"><Input type="date" value={form.day} onChange={(e) => set('day', e.target.value)} /></Field>
            <Field label="Loại">
              <Select value={form.type} onChange={(e) => set('type', e.target.value as ScheduleScheduleType)}>
                {SCHEDULE_TYPES.map((t) => <option key={t} value={t}>{SCHEDULE_TYPE_LABELS[t]}</option>)}
              </Select>
            </Field>
            <Field label="Từ giờ"><Input type="time" value={form.from} onChange={(e) => set('from', e.target.value)} /></Field>
            <Field label="Đến giờ"><Input type="time" value={form.to} onChange={(e) => set('to', e.target.value)} /></Field>
            <Field label="Khoá">
              <Select value={form.course} onChange={(e) => set('course', e.target.value)}>
                <option value="">—</option>
                {form.course && !courses.some((c) => c.id === form.course) && <option value={form.course}>{schedule?.course_name ?? 'Khoá hiện tại'}</option>}
                {courses.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.license_class}</option>)}
              </Select>
            </Field>
            <Field label="Giáo viên">
              <Select
                value={form.instructor}
                onChange={(e) => {
                  const id = e.target.value;
                  setForm((old) => ({ ...old, instructor: id, vehicle: old.vehicle || plate(id) }));
                }}
              >
                <option value="">—</option>
                {form.instructor && !instructors.some((i) => i.id === form.instructor) && <option value={form.instructor}>{schedule?.instructor_name ?? 'Giáo viên hiện tại'}</option>}
                {instructors.map((i) => <option key={i.id} value={i.id}>{[i.full_name, i.vehicle_plate].filter(Boolean).join(' · ')}</option>)}
              </Select>
            </Field>
            <Field label="Xe">
              <Select value={form.vehicle} onChange={(e) => set('vehicle', e.target.value)}>
                <option value="">—</option>
                {form.vehicle && !options.vehicles.some((v) => v.id === form.vehicle) && <option value={form.vehicle}>{schedule?.vehicle_plate ?? 'Xe hiện tại'}</option>}
                {options.vehicles.map((v) => <option key={v.id} value={v.id}>{v.plate_number}</option>)}
              </Select>
            </Field>
            <Field label="Địa điểm"><Input value={form.location} maxLength={200} placeholder="Phòng học, sân tập, tuyến đường" onChange={(e) => set('location', e.target.value)} /></Field>
            <Field label="Nội dung" className="sm:col-span-2"><Input value={form.content} maxLength={500} onChange={(e) => set('content', e.target.value)} /></Field>
            {!schedule && <Field label="Lặp lại hằng tuần (số tuần)"><Input type="number" min={1} max={12} value={form.weeks} onChange={(e) => set('weeks', e.target.value)} /></Field>}
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <input type="checkbox" checked={form.force} onChange={(e) => set('force', e.target.checked)} />
              Vẫn lưu khi trùng lịch
            </label>
          </fieldset>
          {conflict && <p role="alert" className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{conflict}</p>}
          <div className="mt-4 flex flex-wrap justify-between gap-2">
            {schedule ? <Button variant="destructive" disabled={pending} onClick={() => setConfirming(true)}>Xoá buổi học</Button> : <span />}
            <div className="flex gap-2">
              <Button variant="outline" disabled={pending} onClick={onClose}>Huỷ</Button>
              <Button type="submit" loading={pending}>Lưu</Button>
            </div>
          </div>
        </form>
      </FormDialog>
      {confirming && schedule?.id && (
        <ConfirmDialog
          open
          onOpenChange={setConfirming}
          tone="destructive"
          title="Xoá buổi học này?"
          description={`${SCHEDULE_TYPE_LABELS[form.type]} · ${vnTime(schedule.start_at)}–${vnTime(schedule.end_at)}`}
          confirmLabel="Xoá buổi học"
          pending={pending}
          onConfirm={() => {
            const id = schedule.id!;
            setConfirming(false);
            void run(() => deleteSchedule(id, headers), 'Đã xoá buổi học');
          }}
        />
      )}
    </>
  );
}
