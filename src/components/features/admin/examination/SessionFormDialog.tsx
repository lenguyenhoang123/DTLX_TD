import { useAuthStore } from '@/stores/auth';
import { hasPermission } from '@/auth/permissions';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useIfMatchHeader } from '@/lib/if-match';
import { useListCourses } from '@/api/endpoints/courses/courses';
import { useCreateExamSession, useUpdateExamSession } from '@/api/endpoints/examination/examination';
import type { ExamSession } from '@/api/models';
import { type SessionType } from '@/components/features/admin/examination/exam-meta';
import { useLicenseClasses } from '@/components/features/admin/examination/useExamLookups';

interface SessionForm {
  code: string;
  name: string;
  exam_date: string;
  exam_date_2: string;
  exam_time: string;
  reg_date: string;
  location: string;
  license_classes: string[];
  course_id: string;
}

const EMPTY_SESSION: SessionForm = {
  code: '',
  name: '',
  exam_date: '',
  exam_date_2: '',
  exam_time: '',
  reg_date: '',
  location: '',
  license_classes: [],
  course_id: '',
};

export function SessionFormDialog({
  type,
  session,
  onClose,
}: {
  type: SessionType;
  session: ExamSession | null | 'new';
  onClose: () => void;
}) {
  const editing = session === 'new' ? null : session;
  const [form, setForm] = useState<SessionForm>(() => ({
    ...EMPTY_SESSION,
    code: editing?.code ?? '',
    name: editing?.name ?? '',
    exam_date: editing?.exam_date ?? '',
    exam_date_2: editing?.exam_date_2 ?? '',
    exam_time: editing?.exam_time ?? '',
    reg_date: editing?.reg_date ?? '',
    location: editing?.location ?? '',
    license_classes: editing?.license_classes ?? [],
    course_id: (editing?.meta as { course_id?: string } | undefined)?.course_id ?? '',
  }));
  const perms = useAuthStore((s) => s.permissions);
  const classes = useLicenseClasses();
  const courses = useListCourses(
    { per_page: 100 },
    { query: { enabled: hasPermission(perms, 'course:read') } },
  );
  const create = useCreateExamSession();
  const ifMatch = useIfMatchHeader('exam_sessions', editing?.id, editing?.version, onClose);
  const update = useUpdateExamSession({ request: { headers: ifMatch.header } });
  const pending = create.isPending || update.isPending;
  const set = <K extends keyof SessionForm>(k: K, v: SessionForm[K]) =>
    setForm((f) => ({ ...f, [k]: v }));
  const title = type === 'GRADUATION' ? 'kỳ xét tốt nghiệp' : 'kỳ sát hạch';

  const submit = async () => {
    if (type === 'GRADUATION' && !form.course_id) {
      toast.error('Chọn khoá học cho kỳ xét tốt nghiệp');
      return;
    }
    try {
      if (editing?.id) {
        await update.mutateAsync({
          id: editing.id,
          data: {
            ...(form.code.trim() ? { code: form.code.trim() } : {}),
            name: form.name || undefined,
            exam_date: form.exam_date || undefined,
            exam_date_2: form.exam_date_2 || undefined,
            exam_time: form.exam_time || undefined,
            reg_date: form.reg_date || undefined,
            location: form.location || undefined,
            license_classes: form.license_classes,
          },
        });
        toast.success('Đã cập nhật ' + title);
      } else {
        await create.mutateAsync({
          data: {
            session_type: type,
            code: form.code.trim(),
            name: form.name || undefined,
            exam_date: form.exam_date || undefined,
            exam_date_2: form.exam_date_2 || undefined,
            exam_time: form.exam_time || undefined,
            reg_date: type === 'OFFICIAL_EXAM' ? form.reg_date || undefined : undefined,
            location: form.location || undefined,
            license_classes: form.license_classes.length ? form.license_classes : undefined,
            course_id: type === 'GRADUATION' ? form.course_id : undefined,
          },
        });
        toast.success('Đã tạo ' + title);
      }
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/exam-sessions'] });
      if (editing?.id)
        void queryClient.invalidateQueries({ queryKey: [`/api/v1/exam-sessions/${editing.id}`] });
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <FormDialog
      open={!!session}
      onOpenChange={(o) => !o && onClose()}
      pending={pending}
      title={editing ? `Sửa ${title}` : `Tạo ${title}`}
      className="max-w-3xl"
    >
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <Field label="Mã kỳ">
          <Input
            value={form.code}
            placeholder={type === 'GRADUATION' ? 'Để trống — tự sinh XTN-<năm>-<STT>' : 'Để trống — tự sinh SH-<năm>-<STT>'}
            onChange={(e) => set('code', e.target.value)}
          />
        </Field>
        <Field label="Tên kỳ" className="sm:col-span-2">
          <Input value={form.name} onChange={(e) => set('name', e.target.value)} />
        </Field>
        <Field label="Ngày thứ nhất" required>
          <Input
            type="date"
            value={form.exam_date}
            onChange={(e) => set('exam_date', e.target.value)}
          />
        </Field>
        <Field label="Ngày thứ hai">
          <Input
            type="date"
            value={form.exam_date_2}
            onChange={(e) => set('exam_date_2', e.target.value)}
          />
        </Field>
        <Field label="Giờ bắt đầu">
          <Input
            type="time"
            value={form.exam_time}
            onChange={(e) => set('exam_time', e.target.value)}
          />
        </Field>
        {type === 'OFFICIAL_EXAM' && (
          <Field
            label="Ngày đăng ký với CSGT"
            hint="Ngày đăng ký hồ sơ với Phòng CSGT — không phải hạn chặn đăng ký."
          >
            <Input
              type="date"
              value={form.reg_date}
              onChange={(e) => set('reg_date', e.target.value)}
            />
          </Field>
        )}
        <Field label="Địa điểm" className="sm:col-span-2">
          <Input value={form.location} onChange={(e) => set('location', e.target.value)} />
        </Field>
        {type === 'GRADUATION' && !editing && (
          <Field label="Khoá học" required className="sm:col-span-2">
            <Select
              value={form.course_id}
              onChange={(e) => set('course_id', e.target.value)}
            >
              <option value="">— Chọn khoá —</option>
              {(courses.data?.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.license_class}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Hạng (rỗng = không ràng buộc)" className="col-span-full">
          <div className="flex flex-wrap gap-3 pt-1">
            {classes.map((c) => (
              <label key={c} className="flex items-center gap-1.5 text-sm">
                <input
                  type="checkbox"
                  checked={form.license_classes.includes(c)}
                  onChange={(e) =>
                    set(
                      'license_classes',
                      e.target.checked
                        ? [...form.license_classes, c]
                        : form.license_classes.filter((x) => x !== c),
                    )
                  }
                />
                {c}
              </label>
            ))}
            {!classes.length && (
              <span className="text-xs text-muted-foreground">
                Chưa cấu hình hạng tại Cài đặt → Định mức chương trình đào tạo — để trống nếu áp dụng mọi hạng.
              </span>
            )}
          </div>
        </Field>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose} disabled={pending}>
          Đóng
        </Button>
        <Button onClick={submit} loading={pending}>
          {pending ? 'Đang lưu...' : editing ? 'Lưu thay đổi' : 'Tạo kỳ'}
        </Button>
      </div>
    </FormDialog>
  );
}

// ============================ Result entry ============================