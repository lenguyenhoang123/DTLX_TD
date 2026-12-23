import { hasPermission } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { getErrorMessage } from '@/utils/error';
import { workflowStepLabel } from '@/lib/workflow-steps';
import { queryClient } from '@/lib/query-client';
import { getListYardBookingsQueryKey, useCreateYardBooking } from '@/api/endpoints/finance/finance';
import { useListCourses } from '@/api/endpoints/courses/courses';
import { useListExamCandidates, useListExamSessions } from '@/api/endpoints/examination/examination';
import { useEnrollmentLookup, useStudentLookup } from '@/hooks/use-paged-lookups';
import { useListInstructors } from '@/api/endpoints/instructors/instructors';
import { useListVehicles } from '@/api/endpoints/vehicles/vehicles';
import { SHIFTS } from '@/components/features/admin/scheduling/yard-bookings/yard-meta';

export function YardCreateDialog({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({
    course_id: '',
    instructor_id: '',
    vehicle_id: '',
    exam_session_id: '',
    date: '',
    shift: 'SANG',
    hours: '1',
    enrollment_ids: new Set<string>(),
    note: '',
  });
  const perms = useAuthStore((s) => s.permissions);
  const courses = useListCourses(
    { per_page: 100 },
    { query: { enabled: hasPermission(perms, 'course:read') } },
  );
  const instructors = useListInstructors(
    { per_page: 100 },
    { query: { enabled: hasPermission(perms, 'instructor:read') } },
  );
  const vehicles = useListVehicles(
    { per_page: 100 },
    { query: { enabled: hasPermission(perms, 'vehicle:read') } },
  );
  // ORM-108 — [D] §16.1: tập sân gắn kỳ sát hạch (tuỳ chọn). Khi
  // chọn kỳ, chỉ hiện HV là thí sinh kỳ đó và HV của GV đã chọn.
  const sessions = useListExamSessions(
    { per_page: 100 },
    { query: { enabled: hasPermission(perms, 'exam:read') } },
  );
  const officialSessions = (sessions.data?.data ?? []).filter(
    (s) => s.session_type === 'OFFICIAL_EXAM',
  );
  const sessionCands = useListExamCandidates(form.exam_session_id, {
    query: { enabled: !!form.exam_session_id },
  });
  const candEnrollIds = useMemo(
    () =>
      new Set(
        (sessionCands.data?.data ?? [])
          .map((c) => c.enrollment_id)
          .filter(Boolean) as string[],
      ),
    [sessionCands.data],
  );
  const enrollments = useEnrollmentLookup(
    form.course_id ? { course_id: form.course_id } : {},
    !!form.course_id,
  );
  const students = useStudentLookup({}, !!form.course_id);
  // Chỉ liệt kê HV của GV đã chọn (GV là trường bắt buộc) — chọn
  // khóa trước chưa đủ, tránh tick nhầm HV thuộc GV khác.
  const enrollmentRows = (enrollments.data?.data ?? []).filter(
    (e) =>
      e.instructor_id === form.instructor_id &&
      (!form.exam_session_id || (!!e.id && candEnrollIds.has(e.id))),
  );
  const create = useCreateYardBooking();
  const studentLabel = (e: { student_id?: string }) =>
    (students.data?.data ?? []).find((s) => s.id === e.student_id)?.full_name ?? '—';
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    const hours = Number(form.hours);
    if (!form.course_id || !form.instructor_id || !form.date || !form.enrollment_ids.size) {
      toast.error('Chọn khóa, giáo viên, ngày và ít nhất 1 học viên');
      return;
    }
    if (!Number.isFinite(hours) || hours < 0.5 || hours > 24) {
      toast.error('Số giờ phải trong 0.5–24');
      return;
    }
    try {
      await create.mutateAsync({
        data: {
          course_id: form.course_id,
          instructor_id: form.instructor_id,
          vehicle_id: form.vehicle_id || undefined,
          date: form.date,
          shift: form.shift as 'SANG',
          hours,
          enrollment_ids: [...form.enrollment_ids],
          exam_session_id: form.exam_session_id || undefined,
          note: form.note || undefined,
        },
      });
      toast.success('Đã đăng ký giờ tập sân');
      void queryClient.invalidateQueries({ queryKey: getListYardBookingsQueryKey() });
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance/practice-yard/summary'] });
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      pending={create.isPending}
      title="Đăng ký giờ tập sân"
      description="Đơn giá lấy từ biểu phí cấu hình — thiếu cấu hình hệ thống sẽ báo lỗi, không tự đặt giá. Đăng ký ≠ đã thanh toán."
      className="max-w-3xl"
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label="Khóa học" required>
          <Select
            value={form.course_id}
            onChange={(e) =>
              setForm((f) => ({ ...f, course_id: e.target.value, enrollment_ids: new Set() }))
            }
          >
            <option value="">— Chọn khóa —</option>
            {(courses.data?.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.code})
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Giáo viên" required>
          <Select
            value={form.instructor_id}
            onChange={(e) =>
              setForm((f) => ({ ...f, instructor_id: e.target.value, enrollment_ids: new Set() }))
            }
          >
            <option value="">— Chọn GV —</option>
            {(instructors.data?.data ?? []).map((i) => (
              <option key={i.id} value={i.id}>
                {i.code} — {i.full_name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Xe (tuỳ chọn)">
          <Select value={form.vehicle_id} onChange={(e) => set('vehicle_id', e.target.value)}>
            <option value="">—</option>
            {(vehicles.data?.data ?? []).map((v) => (
              <option key={v.id} value={v.id}>
                {v.plate_number}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Ngày tập" required>
          <Input type="date" value={form.date} onChange={(e) => set('date', e.target.value)} />
        </Field>
        <Field label="Ca" required>
          <Select value={form.shift} onChange={(e) => set('shift', e.target.value)}>
            {Object.entries(SHIFTS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Số giờ" required>
          <Input
            type="number"
            min={0.5}
            max={24}
            step={0.5}
            value={form.hours}
            onChange={(e) => set('hours', e.target.value)}
          />
        </Field>
        <Field label="Kỳ sát hạch (tuỳ chọn)">
          <Select
            value={form.exam_session_id}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                exam_session_id: e.target.value,
                enrollment_ids: new Set(),
              }))
            }
          >
            <option value="">— Không gắn kỳ —</option>
            {officialSessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} · {s.name ?? ''}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {form.exam_session_id && (
        <p className="mt-2 text-xs text-muted-foreground">
          Khi liên kết kỳ sát hạch, chỉ đăng ký được thí sinh thuộc kỳ thi và do giáo viên đã chọn phụ trách.
        </p>
      )}
      {form.course_id && (
        <div className="mt-4">
          <p className="mb-2 text-sm font-medium">Học viên tham gia</p>
          {!form.instructor_id && (
            <p className="text-sm text-muted-foreground">
              Chọn giáo viên để xem học viên của GV đó.
            </p>
          )}
          {form.instructor_id && (enrollments.isError || students.isError) && (
            <p role="alert" className="text-sm text-destructive">
              {getErrorMessage(enrollments.error ?? students.error)}
            </p>
          )}
          {form.instructor_id && (enrollments.isPending || students.isPending) && (
            <p className="text-sm text-muted-foreground">Đang tải danh sách...</p>
          )}
          {form.instructor_id && (
          <div className="max-h-44 overflow-y-auto rounded-md border p-2">
            {enrollmentRows.map((e) => (
              <label key={e.id} className="flex items-center gap-2 px-1 py-1 text-sm">
                <input
                  type="checkbox"
                  checked={form.enrollment_ids.has(e.id ?? '')}
                  onChange={() =>
                    setForm((f) => {
                      const next = new Set(f.enrollment_ids);
                      if (next.has(e.id ?? '')) next.delete(e.id ?? '');
                      else next.add(e.id ?? '');
                      return { ...f, enrollment_ids: next };
                    })
                  }
                />
                {studentLabel(e)}
                <span className="text-xs text-muted-foreground">{workflowStepLabel(e.workflow_step)}</span>
              </label>
            ))}
            {enrollments.isSuccess && !enrollmentRows.length && (
              <p className="p-2 text-sm text-muted-foreground">
                {form.exam_session_id
                  ? 'Không có thí sinh của kỳ là HV của GV này.'
                  : 'GV chưa có học viên nào trong khóa.'}
              </p>
            )}
          </div>
          )}
        </div>
      )}
      <Field label="Ghi chú" className="mt-3">
        <Input value={form.note} maxLength={300} onChange={(e) => set('note', e.target.value)} />
      </Field>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose} disabled={create.isPending}>
          Đóng
        </Button>
        <Button onClick={() => void submit()} loading={create.isPending}>
          {create.isPending ? 'Đang đăng ký...' : 'Đăng ký'}
        </Button>
      </div>
    </FormDialog>
  );
}