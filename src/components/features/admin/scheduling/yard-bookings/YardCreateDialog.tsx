import { useState } from 'react';
import { toast } from 'sonner';
import { useCreateYardBooking, useYardFeeSummary } from '@/api/endpoints/finance/finance';
import type { YardOptions } from '@/api/models';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { Button } from '@/components/ui/button';
import { fmtMoney } from '@/components/features/admin/format';
import { YARD_SLOTS, tomorrow } from '@/components/features/admin/scheduling/yard-bookings/yard-meta';
import { getErrorMessage } from '@/utils/error';

/** Đăng ký giờ tập cho học viên của một giáo viên trong kỳ sát hạch sắp tới. */
export function YardCreateDialog({ options, onClose, onDone }: {
  options: YardOptions;
  onClose: () => void;
  onDone: () => void;
}) {
  const { session, candidates } = options;
  const teachers = [...new Map(candidates.map((c) => [c.instructor_id, c.instructor_name]))];
  const [teacher, setTeacher] = useState(teachers[0]?.[0] ?? '');
  const [date, setDate] = useState(tomorrow);
  const [shift, setShift] = useState<(typeof YARD_SLOTS)[number]['start']>('07:00');
  const [hours, setHours] = useState('1');
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const create = useCreateYardBooking();
  const unitPrice = useYardFeeSummary().data?.data?.unit_price;
  const students = candidates.filter((c) => c.instructor_id === teacher);
  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!picked.size) {
      toast.error('Chọn học viên');
      return;
    }
    try {
      await create.mutateAsync({
        data: {
          instructor_id: teacher,
          date,
          shift,
          hours: Number(hours),
          enrollment_ids: [...picked],
          exam_session_id: session?.id,
        },
      });
      toast.success('Đã đăng ký giờ tập sân');
      onDone();
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      pending={create.isPending}
      title={`Đăng ký giờ tập sân sát hạch – kỳ ${session?.code ?? ''}`}
      className="max-w-2xl"
    >
      <form onSubmit={(event) => void submit(event)}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Giáo viên">
            <Select
              value={teacher}
              onChange={(e) => {
                setTeacher(e.target.value);
                setPicked(new Set());
              }}
            >
              {teachers.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </Select>
          </Field>
          <Field label="Ngày">
            <Input type="date" required max={session?.exam_date?.slice(0, 10)} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Ca">
            <Select value={shift} onChange={(e) => setShift(e.target.value as typeof shift)}>
              {YARD_SLOTS.map((slot) => <option key={slot.start} value={slot.start}>{slot.start}–{slot.end}</option>)}
            </Select>
          </Field>
          <Field label="Số giờ">
            <Input type="number" required min={1} max={4} value={hours} onChange={(e) => setHours(e.target.value)} />
          </Field>
        </div>
        <div className="mt-3 rounded-md border p-3">
          <p className="text-sm font-semibold">Học viên của giáo viên trong kỳ này</p>
          <div className="mt-2 flex max-h-56 flex-wrap gap-x-4 gap-y-2 overflow-y-auto">
            {students.map((s) => (
              <label key={s.enrollment_id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={picked.has(s.enrollment_id)} onChange={() => toggle(s.enrollment_id)} />
                {s.full_name}
              </label>
            ))}
            {!students.length && <p className="text-sm text-muted-foreground">Kỳ này chưa có học viên nào có giáo viên phụ trách.</p>}
          </div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          {unitPrice == null ? 'Chưa cấu hình đơn giá' : `Đơn giá ${fmtMoney(unitPrice)}/giờ`} (Cài đặt → Lệ phí). Giáo viên thu của
          học viên rồi nộp cho trung tâm.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={create.isPending}>Huỷ</Button>
          <Button type="submit" loading={create.isPending}>Đăng ký</Button>
        </div>
      </form>
    </FormDialog>
  );
}
