import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { queryClient } from '@/lib/query-client';
import { getErrorMessage } from '@/utils/error';
import { createCabinPlan, createDatPlan, getListSchedulePlansQueryKey } from '@/api/endpoints/schedules/schedules';
import type { Course, DatPlanRequestSortBy, ScheduleOptions } from '@/api/models';
import { courseStage } from '@/components/features/admin/courses/course-progress';
import { addDays, vnDay } from './schedule-meta';

const DEFAULT_SHIFTS = '07:30–09:30, 09:30–11:30, 13:30–15:30, 15:30–17:30';
const SORTS: Array<[DatPlanRequestSortBy, string]> = [
  ['LEAD', 'Theo đầu mối nộp hồ sơ'],
  ['INVESTOR', 'Theo nhà đầu tư, giáo viên'],
  ['INSTRUCTOR', 'Theo giáo viên'],
  ['COURSE', 'Theo khoá'],
];
const clamp = (value: string, min: number, max: number, fallback: number) =>
  Math.max(min, Math.min(max, Math.trunc(Number(value)) || fallback));

const running = (options: ScheduleOptions) =>
  options.courses.filter((c) =>
    courseStage({ status: c.status as Course['status'], start_date: c.start_date, end_date: c.end_date }).label === 'Đang học');

/** Phần chung của hai biểu mẫu: chọn khoá, gửi, báo kết quả. */
function PlanForm({ title, options, showClass, note, empty, create, onClose, children }: {
  title: string;
  options: ScheduleOptions;
  showClass?: boolean;
  note?: string;
  empty: string;
  create: (courseIds: string[]) => Promise<{ data?: { code: string; items: unknown[] } }>;
  onClose: () => void;
  children: ReactNode;
}) {
  const courses = running(options);
  const [picked, setPicked] = useState(() => new Set(courses.map((c) => c.id)));
  const [pending, setPending] = useState(false);
  const lock = useRef(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    if (!picked.size) {
      toast.error(empty);
      return;
    }
    lock.current = true;
    setPending(true);
    try {
      const { data } = await create([...picked]);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getListSchedulePlansQueryKey() }),
        queryClient.invalidateQueries({ queryKey: ['/api/v1/schedules'] }),
      ]);
      toast.success(data ? `Đã lập lịch ${data.code}: ${data.items.length} học viên` : 'Đã lập lịch');
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()} pending={pending} title={title}>
      <form onSubmit={(e) => void submit(e)}>
        <fieldset disabled={pending} className="space-y-3">
          {children}
          <div className="rounded-lg border p-3">
            <b className="text-sm">Khoá</b>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
              {courses.map((c) => (
                <label key={c.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={picked.has(c.id)}
                    onChange={(e) => setPicked((old) => {
                      const next = new Set(old);
                      if (e.target.checked) next.add(c.id);
                      else next.delete(c.id);
                      return next;
                    })}
                  />
                  {showClass ? `${c.name} · ${c.license_class}` : c.name}
                </label>
              ))}
              {!courses.length && <span className="text-sm text-muted-foreground">Không có khoá đang học.</span>}
            </div>
            {note && <p className="mt-2 text-xs text-muted-foreground">{note}</p>}
          </div>
        </fieldset>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" disabled={pending} onClick={onClose}>Huỷ</Button>
          <Button type="submit" loading={pending}>Lập lịch</Button>
        </div>
      </form>
    </FormDialog>
  );
}

const tomorrow = () => addDays(vnDay(new Date()), 1);

export function CabinPlanDialog({ options, onClose }: { options: ScheduleOptions; onClose: () => void }) {
  const [form, setForm] = useState({ start: tomorrow(), cabins: '2', skipSunday: '1', shifts: DEFAULT_SHIFTS });
  const set = (key: keyof typeof form, value: string) => setForm((old) => ({ ...old, [key]: value }));
  return (
    <PlanForm
      title="Lập lịch học cabin"
      options={options}
      empty="Không có học viên cần xếp cabin"
      onClose={onClose}
      create={(course_ids) => createCabinPlan({
        start_date: form.start,
        cabin_count: clamp(form.cabins, 1, 20, 1),
        skip_sunday: form.skipSunday === '1',
        shifts: form.shifts.split(',').map((x) => x.trim()).filter(Boolean),
        course_ids,
      })}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Field label="Ngày bắt đầu"><Input type="date" required value={form.start} onChange={(e) => set('start', e.target.value)} /></Field>
        <Field label="Số cabin"><Input type="number" min={1} max={20} value={form.cabins} onChange={(e) => set('cabins', e.target.value)} /></Field>
        <Field label="Bỏ ngày Chủ nhật">
          <Select value={form.skipSunday} onChange={(e) => set('skipSunday', e.target.value)}>
            <option value="1">Có</option>
            <option value="0">Không</option>
          </Select>
        </Field>
        <Field label="Các ca trong ngày (cách nhau dấu phẩy, mỗi ca đủ số giờ cabin)" className="sm:col-span-3">
          <Input required value={form.shifts} onChange={(e) => set('shifts', e.target.value)} />
        </Field>
      </div>
    </PlanForm>
  );
}

export function DatPlanDialog({ options, onClose }: { options: ScheduleOptions; onClose: () => void }) {
  const classes = [...new Set(options.courses.map((c) => c.license_class).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
  const equipped = options.vehicles.filter((v) => v.dat_active);
  const [form, setForm] = useState({
    license: running(options)[0]?.license_class ?? classes[0] ?? '',
    start: tomorrow(),
    vehicle: equipped[0]?.id ?? '',
    auto: '',
    days: '3',
    sort: 'LEAD' as DatPlanRequestSortBy,
  });
  const set = (key: keyof typeof form, value: string) => setForm((old) => ({ ...old, [key]: value }));
  return (
    <PlanForm
      title="Lập lịch chạy DAT"
      options={options}
      showClass
      note="Chỉ xếp học viên đúng hạng đã chọn, đã đủ giờ lý thuyết, chưa đủ DAT và chưa có trong lịch khác."
      empty="Không có học viên phù hợp để xếp"
      onClose={onClose}
      create={(course_ids) => createDatPlan({
        license_class: form.license,
        start_date: form.start,
        vehicle_id: form.vehicle,
        auto_vehicle_id: form.auto || undefined,
        days_per_student: clamp(form.days, 1, 7, 3),
        sort_by: form.sort,
        course_ids,
      })}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Hạng">
          <Select required value={form.license} onChange={(e) => set('license', e.target.value)}>
            {classes.map((c) => <option key={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label="Ngày bắt đầu"><Input type="date" required value={form.start} onChange={(e) => set('start', e.target.value)} /></Field>
        <Field label="Xe có thiết bị DAT" hint={equipped.length ? undefined : 'Chưa có xe nào có thiết bị DAT đang hoạt động'}>
          <Select required value={form.vehicle} onChange={(e) => set('vehicle', e.target.value)}>
            {equipped.map((v) => <option key={v.id} value={v.id}>{v.plate_number}</option>)}
          </Select>
        </Field>
        <Field label="Xe số tự động (hạng B số sàn)">
          <Select value={form.auto} onChange={(e) => set('auto', e.target.value)}>
            <option value="">Không</option>
            {options.vehicles.filter((v) => v.license_class === 'B tự động').map((v) => <option key={v.id} value={v.id}>{v.plate_number}</option>)}
          </Select>
        </Field>
        <Field label="Số ngày mỗi học viên"><Input type="number" min={1} max={7} value={form.days} onChange={(e) => set('days', e.target.value)} /></Field>
        <Field label="Sắp xếp">
          <Select value={form.sort} onChange={(e) => set('sort', e.target.value)}>
            {SORTS.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </Select>
        </Field>
      </div>
    </PlanForm>
  );
}
