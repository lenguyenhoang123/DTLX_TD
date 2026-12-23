import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { useAuthStore } from '@/stores/auth';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useCreateSchedule, useUpdateSchedule } from '@/api/endpoints/schedules/schedules';
import { useListCourses } from '@/api/endpoints/courses/courses';
import { useListInstructors } from '@/api/endpoints/instructors/instructors';
import { useListVehicles } from '@/api/endpoints/vehicles/vehicles';
import type { Schedule, ScheduleScheduleType } from '@/api/models';
import { useScheduleManagement } from '@/components/features/admin/scheduling/useScheduleManagement';
import { localDateTime, SCHEDULE_TYPES, SCHEDULE_TYPE_LABELS } from '@/components/features/admin/scheduling/schedule-meta';

export function ScheduleEditorDialog({ type, schedule, onClose, selectType = false }: {
  type: ScheduleScheduleType;
  schedule: Schedule | 'new';
  onClose: () => void;
  /** Cho chọn loại buổi khi tạo mới (thời khoá biểu chung). */
  selectType?: boolean;
}) {
  const editing = schedule === 'new' ? undefined : schedule;
  const canSave = useScheduleManagement(editing ? 'edit' : 'manage');
  const permissions = useAuthStore((s) => s.permissions);
  const canCourse = permissions.has('course:read');
  const canInstructor = permissions.has('instructor:read');
  const canVehicle = permissions.has('vehicle:read');
  const courses = useListCourses({ per_page: 100 }, { query: { enabled: !editing && canCourse } });
  const instructors = useListInstructors({ per_page: 100 }, { query: { enabled: canInstructor } });
  const vehicles = useListVehicles({ per_page: 100 }, { query: { enabled: canVehicle } });
  const create = useCreateSchedule();
  const update = useUpdateSchedule();
  const lock = useRef(false);
  const pending = create.isPending || update.isPending;
  const [scheduleType, setScheduleType] = useState<ScheduleScheduleType>(type);
  const [form, setForm] = useState({
    course_id: editing?.course_id ?? '',
    instructor_id: editing?.instructor_id ?? '',
    vehicle_id: editing?.vehicle_id ?? '',
    start_at: localDateTime(editing?.start_at),
    end_at: localDateTime(editing?.end_at),
  });
  const set = (key: keyof typeof form, value: string) => setForm((old) => ({ ...old, [key]: value }));
  const invalid = !form.course_id || !form.start_at ||
    (form.end_at !== '' && new Date(form.end_at) <= new Date(form.start_at));
  async function submit() {
    if (invalid || !canSave || pending || lock.current) return;
    lock.current = true;
    try {
      const start_at = new Date(form.start_at).toISOString();
      const end_at = form.end_at ? new Date(form.end_at).toISOString() : undefined;
      if (editing?.id) {
        await update.mutateAsync({ id: editing.id, data: {
          start_at,
          ...(end_at ? { end_at } : { clear_end_at: true }),
          ...(canInstructor ? form.instructor_id ? { instructor_id: form.instructor_id } : { clear_instructor: true } : {}),
          ...(canVehicle ? form.vehicle_id ? { vehicle_id: form.vehicle_id } : { clear_vehicle: true } : {}),
        } });
      } else {
        await create.mutateAsync({ data: { schedule_type: scheduleType, course_id: form.course_id, start_at,
          ...(end_at ? { end_at } : {}),
          ...(canInstructor && form.instructor_id ? { instructor_id: form.instructor_id } : {}),
          ...(canVehicle && form.vehicle_id ? { vehicle_id: form.vehicle_id } : {}),
        } });
      }
      await queryClient.invalidateQueries({ queryKey: ['/api/v1/schedules'] });
      if (editing?.id) await queryClient.invalidateQueries({ queryKey: [`/api/v1/schedules/${editing.id}`] });
      toast.success(editing ? 'Đã cập nhật ca học' : 'Đã tạo ca học. Mở danh sách học viên để phân công.');
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      lock.current = false;
    }
  }
  return <FormDialog open onOpenChange={(o) => !o && onClose()} pending={pending}
    title={editing ? 'Chỉnh sửa ca học' : 'Tạo ca học thủ công'}
    description="Lịch chỉ là kế hoạch; không tự động ghi nhận giờ học hoặc kết quả chính thức."
    footer={<><Button variant="outline" onClick={onClose} disabled={pending}>Quay lại</Button>
      <Button loading={pending} disabled={invalid || !canSave} onClick={() => void submit()}>Lưu ca học</Button></>}>
    <fieldset disabled={pending} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {!editing && selectType && <Field label="Loại buổi" required><Select value={scheduleType} onChange={(e) => setScheduleType(e.target.value as ScheduleScheduleType)}>
        {SCHEDULE_TYPES.map((t) => <option key={t} value={t}>{SCHEDULE_TYPE_LABELS[t]}</option>)}
      </Select></Field>}
      {!editing && <Field label="Khoá học" required><Select value={form.course_id} onChange={(e) => set('course_id', e.target.value)}>
        <option value="">— Chọn khoá —</option>
        {(courses.data?.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
      </Select></Field>}
      {canInstructor && <Field label="Giáo viên"><Select value={form.instructor_id} onChange={(e) => set('instructor_id', e.target.value)}>
        <option value="">— Chưa phân công —</option>
        {editing?.instructor_id && !instructors.data?.data?.some((i) => i.id === editing.instructor_id) &&
          <option value={editing.instructor_id}>Giáo viên hiện tại</option>}
        {(instructors.data?.data ?? []).map((i) => <option key={i.id} value={i.id}>{i.code} · {i.full_name}</option>)}
      </Select></Field>}
      {canVehicle && <Field label="Xe"><Select value={form.vehicle_id} onChange={(e) => set('vehicle_id', e.target.value)}>
        <option value="">— Chưa phân công —</option>
        {editing?.vehicle_id && !vehicles.data?.data?.some((v) => v.id === editing.vehicle_id) &&
          <option value={editing.vehicle_id}>Xe hiện tại</option>}
        {(vehicles.data?.data ?? []).map((v) => <option key={v.id} value={v.id}>{v.plate_number}</option>)}
      </Select></Field>}
      <Field label="Bắt đầu" required><Input type="datetime-local" value={form.start_at} onChange={(e) => set('start_at', e.target.value)} /></Field>
      <Field label="Kết thúc" error={form.end_at && form.start_at && new Date(form.end_at) <= new Date(form.start_at) ? 'Phải sau giờ bắt đầu' : undefined}>
        <Input type="datetime-local" value={form.end_at} onChange={(e) => set('end_at', e.target.value)} />
      </Field>
    </fieldset>
    {(courses.isError || instructors.isError || vehicles.isError) && <p role="alert" className="mt-2 text-sm text-destructive">{getErrorMessage(courses.error ?? instructors.error ?? vehicles.error)}</p>}
  </FormDialog>;
}

// ---------- Participants dialog ----------
