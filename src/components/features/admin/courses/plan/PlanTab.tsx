import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/shared/Field';
import { EmptyState } from '@/components/shared/Feedback';
import { Can } from '@/auth/PermissionGuard';
import { hasPermission } from '@/auth/permissions';
import { toApiError } from '@/lib/api-error';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { useGenerateTrainingPlan, useSetCourseTrainingPlan } from '@/api/endpoints/courses/courses';
import type { Course, TrainingPlanStage } from '@/api/models';
import { fmtDate } from '@/components/features/admin/format';
import { STAGE_LABELS } from '@/components/features/admin/courses/course-meta';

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

/** Tab Kế hoạch đào tạo — sinh nháp từ snapshot → chỉnh sửa → lưu. */

export function PlanTab({ course }: { course: Course }) {
  const courseId = course.id ?? '';
  const setPlan = useSetCourseTrainingPlan();
  const [wantDraft, setWantDraft] = useState(false);
  const draft = useGenerateTrainingPlan(courseId, {
    query: { enabled: wantDraft, staleTime: 0, retry: false },
  });
  const [edited, setEdited] = useState<TrainingPlanStage[] | null>(null);
  const canManage = hasPermission(useAuthStore((s) => s.permissions), 'course:manage');

  const draftData = draft.data?.data;
  const stages = edited ?? course.training_plan?.stages ?? [];

  const generateError = draft.isError ? toApiError(draft.error) : null;

  const savePlan = () => {
    if (!edited || setPlan.isPending) return;
    setPlan.mutate(
      { id: courseId, data: { stages: edited } },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: ['/api/v1/courses'] });
          setEdited(null);
          setWantDraft(false);
          toast.success('Đã lưu kế hoạch đào tạo');
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Tạo kế hoạch giảng dạy dự kiến dựa trên định mức của khóa học — chỉ ghi nhận chính thức khi bạn bấm Lưu.
        </p>
        <Can permission="course:manage">
          <Button
            variant="outline"
            disabled={draft.isFetching}
            onClick={() => {
              setWantDraft(true);
              if (wantDraft) void draft.refetch();
            }}
          >
            <Sparkles className="h-4 w-4" />
            {draft.isFetching ? 'Đang sinh...' : 'Sinh nháp từ định mức'}
          </Button>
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
              Định mức còn thiếu: {draftData.missing.join(', ')} — bổ sung trong Cài đặt → Định mức
              chương trình (áp dụng cho các khoá tạo mới về sau).
            </p>
          )}
          <p className="mt-1">
            Bế giảng dự kiến: <b>{fmtDate(draftData.expected_end_date)}</b>
            {draftData.expected_end_date ? '' : ' (thiếu duration_months hoặc ngày khai giảng)'}
          </p>
          <Can permission="course:manage">
            <Button
              className="mt-2"
              variant="outline"
              onClick={() => setEdited(draftData.stages ?? [])}
            >
              Nạp nháp để chỉnh sửa
            </Button>
          </Can>
        </div>
      )}

      {edited ? (
        <div className="space-y-3">
          <p className="text-sm font-medium">Chỉnh sửa nháp (chưa lưu)</p>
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
          </div>
          <div className="flex gap-2">
            <Button onClick={savePlan} disabled={setPlan.isPending || !canManage}>
              {setPlan.isPending ? 'Đang lưu...' : 'Lưu kế hoạch'}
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
