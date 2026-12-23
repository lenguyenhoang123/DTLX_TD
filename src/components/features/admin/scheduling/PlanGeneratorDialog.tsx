import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { CalendarDatePicker } from '@/components/ui/calendar-date-picker';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { useAuthStore } from '@/stores/auth';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useConfirmPlan, usePreviewCabinPlan, usePreviewDatPlan } from '@/api/endpoints/schedules/schedules';
import { useListCourses } from '@/api/endpoints/courses/courses';
import { useListInstructors } from '@/api/endpoints/instructors/instructors';
import { useListInvestors } from '@/api/endpoints/investors/investors';
import type { DatPlanRequest, PlanDraft, PlanEntry } from '@/api/models';
import { StatusBadge } from '@/components/features/admin/common';
import { fmtDateTime } from '@/components/features/admin/format';

interface PlanForm {
  course_id: string;
  start_date: string;
  session_hours: string;
  capacity: string;
  sessions_per_day: string;
  day_start_hour: string;
  day_end_hour: string;
  instructor_id: string; // cabin fallback
  days_per_student: string; // DAT
  investor_id: string; // DAT
  skip_sunday: boolean;
}

const EMPTY_FORM: PlanForm = {
  course_id: '',
  start_date: '',
  session_hours: '2',
  capacity: '4',
  sessions_per_day: '2',
  day_start_hour: '7',
  day_end_hour: '17',
  instructor_id: '',
  days_per_student: '3',
  investor_id: '',
  skip_sunday: true,
};

export function PlanGeneratorDialog({
  type,
  open,
  onOpenChange,
}: {
  type: 'CABIN' | 'DAT';
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [form, setForm] = useState<PlanForm>(EMPTY_FORM);
  const [draft, setDraft] = useState<PlanDraft | null>(null);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const permissions = useAuthStore((s) => s.permissions);
  const courses = useListCourses({ per_page: 100 }, { query: { enabled: open && permissions.has('course:read') } });
  const instructors = useListInstructors({ per_page: 100 }, { query: { enabled: open && type === 'CABIN' && permissions.has('instructor:read') } });
  const investors = useListInvestors({ per_page: 100 }, { query: { enabled: open && type === 'DAT' && permissions.has('investor:read') } });
  const previewCabin = usePreviewCabinPlan();
  const previewDat = usePreviewDatPlan();
  const confirm = useConfirmPlan();
  const set = <K extends keyof PlanForm>(k: K, v: PlanForm[K]) => {
    if (previewCabin.isPending || previewDat.isPending || confirm.isPending) return;
    setForm((f) => ({ ...f, [k]: v }));
    setDraft(null);
    setChecked(new Set());
  };

  const params = () => ({
    start_date: form.start_date,
    session_hours: Number(form.session_hours),
    capacity: Number(form.capacity),
    sessions_per_day: Number(form.sessions_per_day),
    day_start_hour: Number(form.day_start_hour),
    day_end_hour: Number(form.day_end_hour),
    skip_sunday: form.skip_sunday,
    ...(type === 'CABIN' && form.instructor_id ? { instructor_id: form.instructor_id } : {}),
  });

  const onPreview = async () => {
    if (previewCabin.isPending || previewDat.isPending || confirm.isPending) return;
    if (!form.course_id || !form.start_date) {
      toast.error('Chọn khoá học và ngày bắt đầu');
      return;
    }
    setDraft(null);
    setChecked(new Set());
    try {
      const resp =
        type === 'CABIN'
          ? await previewCabin.mutateAsync({ id: form.course_id, data: params() })
          : await previewDat.mutateAsync({
              id: form.course_id,
              data: {
                ...params(),
                days_per_student: Number(form.days_per_student),
                ...(form.investor_id ? { investor_id: form.investor_id } : {}),
              } as DatPlanRequest,
            });
      const d = resp.data;
      setDraft(d ?? null);
      setChecked(new Set((d?.entries ?? []).map((_, i) => i)));
      if (!d?.entries?.length) toast.info('Không sinh được ca nào — xem danh sách loại trừ');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const onConfirm = async () => {
    if (
      !draft?.entries?.length ||
      previewCabin.isPending ||
      previewDat.isPending ||
      confirm.isPending
    )
      return;
    const entries = draft.entries.filter((_, i) => checked.has(i)) as PlanEntry[];
    if (!entries.length) {
      toast.error('Chọn ít nhất một ca để xếp lịch');
      return;
    }
    try {
      const resp = await confirm.mutateAsync({ id: form.course_id, data: { entries } });
      const created = resp.data?.entries?.length ?? entries.length;
      toast.success(`Đã xếp ${created} ca ${type === 'CABIN' ? 'cabin' : 'DAT'}`);
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/schedules'] });
      setDraft(null);
      onOpenChange(false);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const pending = previewCabin.isPending || previewDat.isPending;
  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setDraft(null);
        onOpenChange(o);
      }}
      pending={pending || confirm.isPending}
      title={type === 'CABIN' ? 'Sinh lịch Cabin tự động' : 'Sinh lịch DAT tự động'}
      className="max-w-5xl"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Khoá học" required>
            <Select value={form.course_id} onChange={(e) => set('course_id', e.target.value)}>
              <option value="">— Chọn khoá —</option>
              {(courses.data?.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.license_class}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Ngày bắt đầu" required>
            <CalendarDatePicker
              aria-label="Ngày bắt đầu"
              required
              disabled={pending || confirm.isPending}
              value={form.start_date}
              onValueChange={(v) => set('start_date', v)}
            />
          </Field>
          <Field label="Giờ/ca">
            <Input
              type="number"
              min={1}
              value={form.session_hours}
              onChange={(e) => set('session_hours', e.target.value)}
            />
          </Field>
          <Field label={type === 'CABIN' ? 'Sức chứa/ca' : 'Sức chứa/xe·ca'}>
            <Input
              type="number"
              min={1}
              value={form.capacity}
              onChange={(e) => set('capacity', e.target.value)}
            />
          </Field>
          <Field label="Ca/ngày">
            <Input
              type="number"
              min={1}
              value={form.sessions_per_day}
              onChange={(e) => set('sessions_per_day', e.target.value)}
            />
          </Field>
          <Field label="Giờ mở cửa">
            <Input
              type="number"
              min={0}
              max={23}
              value={form.day_start_hour}
              onChange={(e) => set('day_start_hour', e.target.value)}
            />
          </Field>
          <Field label="Giờ đóng cửa">
            <Input
              type="number"
              min={1}
              max={24}
              value={form.day_end_hour}
              onChange={(e) => set('day_end_hour', e.target.value)}
            />
          </Field>
          {type === 'CABIN' ? (
            <Field label="GV đầu mối mặc định">
              <Select
                value={form.instructor_id}
                onChange={(e) => set('instructor_id', e.target.value)}
              >
                <option value="">— Tự nhóm theo Đầu mối nộp hồ sơ / GV phụ trách —</option>
                {(instructors.data?.data ?? []).map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.code} · {i.full_name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <>
              <Field label="Số ngày DAT/HV" required>
                <Input
                  type="number"
                  min={1}
                  value={form.days_per_student}
                  onChange={(e) => set('days_per_student', e.target.value)}
                />
              </Field>
              {permissions.has('investor:read') && <Field label="Nhà đầu tư">
                <Select
                  value={form.investor_id}
                  onChange={(e) => set('investor_id', e.target.value)}
                >
                  <option value="">— Tất cả —</option>
                  {(investors.data?.data ?? []).map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.code} · {i.full_name}
                    </option>
                  ))}
                </Select>
              </Field>}
            </>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium select-none">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 accent-primary"
              checked={form.skip_sunday}
              disabled={pending || confirm.isPending}
              onChange={(e) => set('skip_sunday', e.target.checked)}
            />
            <span>Bỏ Chủ nhật khi xếp lịch tự động</span>
          </label>
          <p className="text-xs text-muted-foreground">
            Bản nháp là lịch dự kiến để kiểm tra xung đột trước khi xác nhận, chưa cộng tiến độ học viên.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={draft ? 'outline' : 'default'}
            onClick={onPreview}
            loading={pending}
            disabled={confirm.isPending}
          >
            {pending ? 'Đang sinh nháp...' : 'Xem bản nháp'}
          </Button>
          {draft && (
            <Button
              variant="outline"
              disabled={pending || confirm.isPending}
              onClick={() => setDraft(null)}
            >
              Nhập lại tham số
            </Button>
          )}
        </div>

        {draft && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <StatusBadge label={`${draft.eligible ?? 0} HV đủ điều kiện`} tone="good" />
              {draft.config_note && (
                <StatusBadge label={draft.config_note} tone="warn" />
              )}
              <span className="text-xs text-muted-foreground">
                Sinh lúc {fmtDateTime(draft.generated_at)}
              </span>
            </div>
            <div className="max-h-72 overflow-auto rounded-md border">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted">
                  <tr>
                    <th className="p-2 text-left">Chọn</th>
                    <th className="p-2 text-left">Bắt đầu</th>
                    <th className="p-2 text-left">Kết thúc</th>
                    <th className="p-2 text-left">Số HV</th>
                    <th className="p-2 text-left">Xung đột</th>
                  </tr>
                </thead>
                <tbody>
                  {(draft.entries ?? []).map((e, i) => (
                    <tr key={i} className="border-t">
                      <td className="p-2">
                        <input
                          type="checkbox"
                          aria-label={`Chọn ca ${i + 1}`}
                          checked={checked.has(i)}
                          onChange={(ev) =>
                            setChecked((s) => {
                              const n = new Set(s);
                              if (ev.target.checked) n.add(i);
                              else n.delete(i);
                              return n;
                            })
                          }
                        />
                      </td>
                      <td className="p-2">{fmtDateTime(e.start_at)}</td>
                      <td className="p-2">{e.end_at ? fmtDateTime(e.end_at) : '—'}</td>
                      <td className="p-2">{e.enrollment_ids?.length ?? 0}</td>
                      <td className="p-2">
                        {e.conflicts?.length ? (
                          <StatusBadge label={`${e.conflicts.length} xung đột`} tone="bad" />
                        ) : (
                          <StatusBadge label="Không" tone="good" />
                        )}
                      </td>
                    </tr>
                  ))}
                  {!draft.entries?.length && (
                    <tr>
                      <td colSpan={5} className="p-3 text-center text-muted-foreground">
                        Không có ca nào được sinh.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {!!draft.excluded?.length && (
              <details className="rounded-md border p-3 text-sm">
                <summary className="cursor-pointer font-medium">
                  {draft.excluded.length} học viên chưa đủ điều kiện / bị loại
                </summary>
                <ul className="mt-2 space-y-1 text-muted-foreground">
                  {draft.excluded.map((x, i) => (
                    <li key={i}>
                      · {x.student_code ?? x.enrollment_id}: {x.reason}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <Button
              onClick={onConfirm}
              loading={confirm.isPending}
              disabled={pending || !draft.entries?.length || checked.size === 0}
            >
              {confirm.isPending ? 'Đang xếp lịch...' : `Xác nhận xếp ${checked.size} ca`}
            </Button>
          </div>
        )}
      </div>
    </FormDialog>
  );
}

// ---------- Manual schedule editing ----------