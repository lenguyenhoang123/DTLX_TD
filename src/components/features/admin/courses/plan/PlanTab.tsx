import { useState } from 'react';
import { Pencil, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { EmptyState } from '@/components/shared/Feedback';
import { Can } from '@/auth/PermissionGuard';
import { hasPermission } from '@/auth/permissions';
import { toApiError } from '@/lib/api-error';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { useGenerateTrainingPlan, useSetCourseTrainingPlan, useUpdateCourse } from '@/api/endpoints/courses/courses';
import type { Course, TrainingPlanStage, UpdateCourseRequest } from '@/api/models';
import { fmtDate } from '@/components/features/admin/format';
import { SNAPSHOT_FIELDS, STAGE_LABELS } from '@/components/features/admin/courses/course-meta';
import { courseStage, editableStages, filledStages } from '@/components/features/admin/courses/course-progress';

export function StageTable({ stages }: { stages: TrainingPlanStage[] }) {
  if (!stages.length) return <EmptyState title="Chưa có kế hoạch đào tạo" />;
  return (
    <div className="ops-table-scroll">
      <table>
        <thead>
          <tr>
            <th>Giai đoạn</th>
            <th>Giờ</th>
            <th>Km</th>
            <th>Ban đêm</th>
            <th>Số tự động</th>
            <th>Từ ngày</th>
            <th>Đến ngày</th>
            <th>Ghi chú</th>
          </tr>
        </thead>
        <tbody>
          {stages.map((s, i) => (
            <tr key={i}>
              <td className="font-medium">{STAGE_LABELS[s.type] ?? s.type}</td>
              <td>{s.hours ?? '—'}</td>
              <td>{s.km ?? '—'}</td>
              <td>{s.night_hours ?? '—'}</td>
              <td>{s.auto_hours ?? '—'}</td>
              <td>{fmtDate(s.start_at)}</td>
              <td>{fmtDate(s.end_at)}</td>
              <td className="text-muted-foreground">{s.note || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const SNAPSHOT_LABELS = Object.fromEntries(SNAPSHOT_FIELDS);

interface CourseDates {
  start_date: string;
  end_date: string;
  status: NonNullable<Course['status']>;
}

const courseDates = (course: Course): CourseDates => ({
  start_date: course.start_date?.slice(0, 10) ?? '',
  end_date: course.end_date?.slice(0, 10) ?? '',
  status: course.status ?? 'OPEN',
});

/**
 * Tab Kế hoạch đào tạo — sửa ngày khoá, trạng thái và các mốc cùng một chỗ;
 * kế hoạch lấy từ bản đã lưu hoặc bản nháp sinh theo định mức.
 */

export function PlanTab({ course }: { course: Course }) {
  const courseId = course.id ?? '';
  const setPlan = useSetCourseTrainingPlan();
  const updateCourse = useUpdateCourse();
  const [saving, setSaving] = useState(false);
  const [dates, setDates] = useState<CourseDates>(() => courseDates(course));
  const [wantDraft, setWantDraft] = useState(false);
  const draft = useGenerateTrainingPlan(courseId, {
    query: { enabled: wantDraft, staleTime: 0, retry: false },
  });
  const [edited, setEdited] = useState<TrainingPlanStage[] | null>(null);
  const canManage = hasPermission(useAuthStore((s) => s.permissions), 'course:manage');

  const draftData = draft.data?.data;
  const stages = edited ?? course.training_plan?.stages ?? [];

  const generateError = draft.isError ? toApiError(draft.error) : null;

  const startEdit = (from?: TrainingPlanStage[]) => {
    setDates(courseDates(course));
    setEdited(editableStages(from));
  };

  const savePlan = async () => {
    if (!edited || saving) return;
    if (dates.start_date && dates.end_date && dates.end_date < dates.start_date) {
      toast.error('Ngày bế giảng phải sau ngày khai giảng.');
      return;
    }
    const wrong = edited.find((s) => s.start_at && s.end_at && s.end_at < s.start_at);
    if (wrong) {
      toast.error(`${STAGE_LABELS[wrong.type]}: ngày kết thúc phải sau ngày bắt đầu.`);
      return;
    }
    const before = courseDates(course);
    const changes: UpdateCourseRequest = {};
    // Máy chủ không nhận xoá trắng ngày; ô để trống giữ nguyên ngày cũ.
    if (dates.start_date && dates.start_date !== before.start_date) changes.start_date = dates.start_date;
    if (dates.end_date && dates.end_date !== before.end_date) changes.end_date = dates.end_date;
    if (dates.status !== before.status) changes.status = dates.status;
    const stages = filledStages(edited);
    const planChanged =
      !course.quota_locked && JSON.stringify(stages) !== JSON.stringify(course.training_plan?.stages ?? []);
    setSaving(true);
    try {
      if (planChanged) await setPlan.mutateAsync({ id: courseId, data: { stages } });
      if (Object.keys(changes).length) {
        try {
          await updateCourse.mutateAsync({ id: courseId, data: changes });
        } catch (err) {
          throw planChanged
            ? new Error(`Đã lưu các mốc đào tạo, nhưng chưa lưu được ngày và trạng thái khoá: ${getErrorMessage(err)}`)
            : err;
        }
      }
      setEdited(null);
      setWantDraft(false);
      toast.success('Đã lưu kế hoạch đào tạo');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/courses'] });
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {course.quota_locked
            ? 'Khoá đã chốt lưu lượng: chỉ sửa được khai giảng, bế giảng và trạng thái, không sửa được các mốc đào tạo.'
            : 'Sửa trực tiếp kế hoạch, hoặc sinh bản nháp theo định mức của khoá. Chỉ ghi nhận khi bấm Lưu.'}
        </p>
        <Can permission="course:manage">
          {!edited && (
            <Button onClick={() => startEdit(course.training_plan?.stages)}>
              <Pencil className="h-4 w-4" />
              Sửa kế hoạch
            </Button>
          )}
          {!course.quota_locked && <Button
            variant="outline"
            disabled={draft.isFetching}
            onClick={() => {
              setWantDraft(true);
              if (wantDraft) void draft.refetch();
            }}
          >
            <Sparkles className="h-4 w-4" />
            {draft.isFetching ? 'Đang sinh...' : 'Sinh nháp từ định mức'}
          </Button>}
        </Can>
      </div>

      {generateError && (
        <p role="alert" className="rounded-md bg-warning-soft p-3 text-sm text-warning">
          {generateError.code === 'CONFIGURATION_REQUIRED'
            ? 'Thiếu cấu hình số giờ lý thuyết bắt buộc. Vui lòng bổ sung tại Cài đặt → Định mức chương trình rồi tạo lại.'
            : generateError.message}
        </p>
      )}

      {draftData && (
        <div className="rounded-md border border-warning/30 bg-warning-soft/50 p-3 text-sm">
          <p className="font-medium">
            Bản nháp vừa tạo{draftData.partial ? ' — THIẾU DỮ LIỆU ĐỊNH MỨC' : ''}
          </p>
          {!!draftData.missing?.length && (
            <p className="mt-1 text-warning">
              Định mức còn thiếu: {draftData.missing.map((key) => SNAPSHOT_LABELS[key] ?? (key === 'start_date' ? 'Ngày khai giảng' : 'mục khác')).join(', ')} — bổ sung trong Cài đặt → Định mức
              chương trình (áp dụng cho các khoá tạo mới về sau).
            </p>
          )}
          <p className="mt-1">
            Bế giảng dự kiến: <b>{fmtDate(draftData.expected_end_date)}</b>
            {draftData.expected_end_date ? '' : ' (thiếu thời lượng đào tạo hoặc ngày khai giảng)'}
          </p>
          <Can permission="course:manage">
            <Button
              className="mt-2"
              variant="outline"
              onClick={() => startEdit(draftData.stages)}
            >
              Nạp nháp để chỉnh sửa
            </Button>
          </Can>
        </div>
      )}

      {edited ? (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Khai giảng">
              <Input aria-label="Khai giảng" type="date" value={dates.start_date} onChange={(e) => setDates({ ...dates, start_date: e.target.value })} />
            </Field>
            <Field label="Bế giảng">
              <Input aria-label="Bế giảng" type="date" value={dates.end_date} onChange={(e) => setDates({ ...dates, end_date: e.target.value })} />
            </Field>
            <Field label="Trạng thái" hint={`Hiện là: ${courseStage(dates).label}. Trước khi kết thúc, trạng thái tự tính theo ngày.`}>
              <Select aria-label="Trạng thái" value={dates.status} onChange={(e) => setDates({ ...dates, status: e.target.value as CourseDates['status'] })}>
                <option value="OPEN">Theo ngày học</option>
                <option value="CLOSED">Đã kết thúc</option>
              </Select>
            </Field>
          </div>
          {!course.quota_locked && <div className="ops-table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Giai đoạn</th>
                  <th>Giờ</th>
                  <th>Km</th>
                  <th>Ban đêm</th>
                  <th>Số tự động</th>
                  <th>Từ ngày</th>
                  <th>Đến ngày</th>
                </tr>
              </thead>
              <tbody>
                {edited.map((s, i) => (
                  <tr key={i}>
                    <td className="font-medium">{STAGE_LABELS[s.type] ?? s.type}</td>
                    {(['hours', 'km', 'night_hours', 'auto_hours'] as const).map((k) => (
                      <td key={k}>
                        <Input
                          type="number"
                          min={0}
                          className="w-20"
                          value={s[k] ?? ''}
                          onChange={(e) =>
                            setEdited((cur) =>
                              (cur ?? []).map((x, j) =>
                                j === i
                                  ? {
                                      ...x,
                                      [k]:
                                        e.target.value === ''
                                          ? undefined
                                          : Number(e.target.value),
                                    }
                                  : x,
                              ),
                            )
                          }
                        />
                      </td>
                    ))}
                    {(['start_at', 'end_at'] as const).map((k) => (
                      <td key={k}>
                        <Input
                          aria-label={`${STAGE_LABELS[s.type]} ${k === 'start_at' ? 'từ ngày' : 'đến ngày'}`}
                          type="date"
                          className="w-36"
                          value={s[k] ?? ''}
                          onChange={(e) =>
                            setEdited((cur) =>
                              (cur ?? []).map((x, j) =>
                                j === i ? { ...x, [k]: e.target.value || undefined } : x,
                              ),
                            )
                          }
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>}
          <div className="flex gap-2">
            <Button onClick={() => void savePlan()} disabled={saving || !canManage}>
              {saving ? 'Đang lưu...' : 'Lưu kế hoạch'}
            </Button>
            <Button variant="outline" onClick={() => setEdited(null)}>
              Huỷ chỉnh sửa
            </Button>
          </div>
        </div>
      ) : (
        <StageTable stages={stages} />
      )}
    </div>
  );
}

/** Tab Phân bổ lưu lượng — preview (hệ số quota.config) → confirm. */
/** [Alignment-02 §6/HDSD Hình 18 tr.23] Đối chiếu lưu lượng với CSVC:
 *  capacity = min(phòng LT×500, phòng kỹ thuật×500, sân tập×1.000).
 *  Thiếu khai báo → CONFIGURATION_REQUIRED, không tự suy diễn. */
