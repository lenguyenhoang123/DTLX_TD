import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { Can } from '@/auth/PermissionGuard';
import { getErrorMessage } from '@/utils/error';
import { useAuthStore } from '@/stores/auth';
import { useListSchedules } from '@/api/endpoints/schedules/schedules';
import { workflowStepLabel } from '@/lib/workflow-steps';
import { useListEnrollments } from '@/api/endpoints/enrollments/enrollments';
import { useCreateYardBooking, useListYardBookings } from '@/api/endpoints/finance/finance';
import { YardDetailDialog } from '@/components/features/admin/scheduling/yard-bookings/YardDetailDialog';
import type { CreateYardBookingRequestShift, YardBookingView } from '@/api/models';
import { fmtDate, fmtMoney } from '@/components/features/admin/format';
import { SHIFT_LABELS } from '@/components/features/admin/portals/portal-format';
import { Section, SimpleTable } from '@/components/features/admin/portals/portal-components';

export function TeacherYardSection({
  studentName,
  courseLabelMap,
}: {
  studentName: Map<string, string>;
  courseLabelMap: Map<string, string>;
}) {
  const user = useAuthStore((s) => s.user);
  const schedules = useListSchedules({ per_page: 100 });
  const bookings = useListYardBookings({ per_page: 10 });
  const create = useCreateYardBooking();
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<YardBookingView | null>(null);
  const [courseId, setCourseId] = useState('');
  const [date, setDate] = useState('');
  const [shift, setShift] = useState<CreateYardBookingRequestShift>('SANG');
  const [hours, setHours] = useState('1');
  const [enrollIds, setEnrollIds] = useState<Set<string>>(new Set());
  const enrollments = useListEnrollments(
    { per_page: 100, ...(courseId ? { course_id: courseId } : {}) },
    { query: { enabled: !!courseId } },
  );
  const courseIds = useMemo(() => {
    const m = new Map<string, string>(courseLabelMap);
    for (const b of bookings.data?.data ?? [])
      // Không ghi đè nhãn đã có (tên khoá từ courseLabelMap) bằng code.
      if (b.course_id && !m.has(b.course_id))
        m.set(b.course_id, b.course_code || b.course_id.slice(0, 8));
    for (const s of schedules.data?.data ?? [])
      if (s.course_id && !m.has(s.course_id)) m.set(s.course_id, s.course_id.slice(0, 8));
    return [...m.entries()];
  }, [schedules.data, bookings.data, courseLabelMap]);
  const toggle = (id: string) =>
    setEnrollIds((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const submit = async () => {
    const h = Number(hours);
    if (!courseId || !date || !enrollIds.size || !user?.linked_entity_id) {
      toast.error('Chọn khóa, ngày và ít nhất 1 học viên');
      return;
    }
    if (!Number.isFinite(h) || h < 0.5 || h > 24 || enrollIds.size > 50) {
      toast.error('Số giờ phải từ 0,5 đến 24 và tối đa 50 học viên.');
      return;
    }
    if (create.isPending || enrollments.isError || enrollments.isPending) return;
    try {
      await create.mutateAsync({
        data: {
          course_id: courseId,
          instructor_id: user.linked_entity_id,
          date,
          shift,
          hours: h,
          enrollment_ids: [...enrollIds],
        },
      });
      toast.success('Đã đăng ký giờ tập sân');
      setOpen(false);
      setEnrollIds(new Set());
      bookings.refetch();
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };
  return (
    <Section title="Giờ tập sân">
      <div className="flex justify-end">
        <Can permission="yard:book">
          <Button onClick={() => setOpen(true)}>Đăng ký giờ tập sân</Button>
        </Can>
      </div>
      {bookings.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {getErrorMessage(bookings.error)}
        </p>
      ) : (
        <SimpleTable
          rowKey={(b: YardBookingView) => b.schedule_id ?? ''}
          rows={bookings.data?.data ?? []}
          cols={
            [
              { h: 'Ngày', c: (b: YardBookingView) => fmtDate(b.start_at) },
              {
                h: 'Khóa',
                c: (b: YardBookingView) =>
                  b.course_code ?? (b.course_id ? courseLabelMap.get(b.course_id) : undefined) ?? '—',
              },
              {
                h: 'Ca',
                c: (b: YardBookingView) => SHIFT_LABELS[b.shift ?? ''] ?? b.shift ?? '—',
              },
              { h: 'Giờ', c: (b: YardBookingView) => b.hours ?? '—' },
              {
                h: 'HV',
                c: (b: YardBookingView) => b.participants?.length ?? 0,
              },
              {
                h: 'Thu phí',
                c: (b: YardBookingView) => {
                  const exp = (b.participants ?? []).reduce((a, p) => a + (p.expected ?? 0), 0);
                  const col = (b.participants ?? []).reduce((a, p) => a + (p.collected ?? 0), 0);
                  return `${fmtMoney(col)} / ${fmtMoney(exp)}`;
                },
              },
              {
                h: 'Thao tác',
                c: (b: YardBookingView) => (
                  <Button variant="outline" size="sm" onClick={() => setDetail(b)}>
                    Thu hộ / Nộp
                  </Button>
                ),
              },
            ] as never
          }
        />
      )}
      <YardDetailDialog booking={detail} onClose={() => setDetail(null)} />
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        pending={create.isPending}
        title="Đăng ký giờ tập sân"
        description="Đăng ký cho chính mình — đơn giá từ biểu phí cấu hình; thiếu cấu hình hệ thống báo lỗi, không tự đặt giá."
      >
        <div className="grid gap-3 p-1 sm:grid-cols-2">
          <Field label="Khóa học" required>
            <Select
              aria-label="Khóa học"
              value={courseId}
              onChange={(e) => {
                setCourseId(e.target.value);
                setEnrollIds(new Set());
              }}
            >
              <option value="">— Chọn khóa —</option>
              {courseIds.map(([id, code]) => (
                <option key={id} value={id}>
                  {code}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Ngày" required>
            <input
              type="date"
              aria-label="Ngày tập"
              className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field label="Ca" required>
            <Select
              aria-label="Ca"
              value={shift}
              onChange={(e) => setShift(e.target.value === 'CHIEU' ? 'CHIEU' : 'SANG')}
            >
              <option value="SANG">Sáng</option>
              <option value="CHIEU">Chiều</option>
            </Select>
          </Field>
          <Field label="Số giờ" required>
            <input
              type="number"
              aria-label="Số giờ"
              min={0.5}
              max={24}
              step={0.5}
              className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
            />
          </Field>
          <div className="sm:col-span-2">
            <p className="mb-1 text-sm font-medium">Học viên tham gia</p>
            <div className="max-h-44 space-y-1 overflow-y-auto rounded border p-2">
              {(enrollments.data?.data ?? []).map((e) => (
                <label key={e.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={enrollIds.has(e.id!)}
                    onChange={() => toggle(e.id!)}
                  />
                  {studentName.get(e.student_id ?? '') ?? e.id?.slice(0, 8)} —{' '}
                  {workflowStepLabel(e.workflow_step)}
                </label>
              ))}
              {courseId && !enrollments.isPending && !enrollments.data?.data?.length && (
                <p className="text-xs text-muted-foreground">
                  Không có học viên trong phạm vi phụ trách.
                </p>
              )}
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" disabled={create.isPending} onClick={() => setOpen(false)}>
            Huỷ
          </Button>
          <Button onClick={submit} loading={create.isPending}>
            {create.isPending ? 'Đang gửi…' : 'Đăng ký'}
          </Button>
        </div>
      </FormDialog>
    </Section>
  );
}

/** Một HV phụ trách — mở rộng để xem tiến độ Cabin/DAT, tải giấy
 * tờ (camera), in thẻ đi đường trường. BE scope theo instructor_id;
 * GV không sửa tiến độ hay kết quả SH. */
