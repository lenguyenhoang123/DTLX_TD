import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/shared/Field';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { canEditManualTrainingProgress } from '@/lib/business-workflow';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useIfMatchHeader } from '@/lib/if-match';
import { useVersionConflictReloadEpoch } from '@/lib/version-conflict';
import { useAuthStore } from '@/stores/auth';
import { useGetEnrollmentProgress, useUpdateEnrollmentProgress, useGetEnrollment } from '@/api/endpoints/enrollments/enrollments';
import type { ProgressDomain } from '@/api/models/progressDomain';
import type { Enrollment } from '@/api/models';
import { StatusBadge } from '@/components/features/admin/common';
import { DomainsTable } from '@/components/features/admin/ProgressDomains';
import { domainLabel } from '@/components/features/admin/format';

export function ProgressPanel({ enrollment }: { enrollment: Enrollment }) {
  const q = useGetEnrollmentProgress(enrollment.id ?? '');
  const user = useAuthStore((s) => s.user);
  const permissions = useAuthStore((s) => s.permissions);
  const canWrite = canEditManualTrainingProgress(user, permissions);
  // Version tươi của ghi danh: sau khi lưu/xung đột, hook chờ version mới
  // từ đây thay vì giữ mãi version lúc mở màn.
  const detail = useGetEnrollment(enrollment.id ?? '', {
    query: { enabled: !!enrollment.id },
  });
  const currentVersion = detail.data?.data?.version ?? enrollment.version;
  const ifMatch = useIfMatchHeader('enrollments', enrollment.id, currentVersion);
  const save = useUpdateEnrollmentProgress({ request: { headers: ifMatch.header } });
  const reloadEpoch = useVersionConflictReloadEpoch();
  const seenReloadEpoch = useRef(reloadEpoch);
  const [pendingReload, setPendingReload] = useState(false);
  const [manual, setManual] = useState<{
    theory?: string; cabin?: string; km?: string; night?: string; auto?: string;
  } | null>(null);
  const enrollmentId = enrollment.id ?? '';
  // Sau VERSION_CONFLICT → Tải lại: nạp lại tiến độ và version mới, giữ
  // biểu mẫu đang mở thay vì bắt người dùng tải lại cả trang.
  useEffect(() => {
    if (reloadEpoch === seenReloadEpoch.current) return;
    seenReloadEpoch.current = reloadEpoch;
    setPendingReload(true);
    void q.refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadEpoch]);
  useEffect(() => {
    if (!pendingReload || !q.data) return;
    setPendingReload(false);
    const fresh = q.data.data;
    const rec = (d?: ProgressDomain) => d?.records?.find((r) => r.key === 'manual');
    setManual((current) =>
      current === null
        ? null
        : {
            theory: String(rec(fresh?.progress?.theory)?.hours ?? ''),
            cabin: String(rec(fresh?.progress?.cabin)?.hours ?? ''),
            km: String(rec(fresh?.progress?.dat)?.km ?? ''),
            night: String(rec(fresh?.progress?.dat)?.night_hours ?? ''),
            auto: String(rec(fresh?.progress?.dat)?.auto_hours ?? ''),
          },
    );
  }, [q.data, pendingReload]);
  if (q.isPending) return <Loading label="Đang tải tiến độ..." />;
  if (q.isError)
    return (
      <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm text-destructive">
        {getErrorMessage(q.error)}
      </p>
    );
  const view = q.data?.data;
  if (!view) return <EmptyState title="Chưa có dữ liệu tiến độ" />;
  // Record nguồn MANUAL (key "manual") — giá trị nhập tay hiện có;
  // totals = records import/lịch + record này (ORM-056).
  const manualRec = (d?: ProgressDomain) =>
    d?.records?.find((r) => r.key === 'manual');
  const startEdit = () =>
    setManual({
      theory: String(manualRec(view.progress?.theory)?.hours ?? ''),
      cabin: String(manualRec(view.progress?.cabin)?.hours ?? ''),
      km: String(manualRec(view.progress?.dat)?.km ?? ''),
      night: String(manualRec(view.progress?.dat)?.night_hours ?? ''),
      auto: String(manualRec(view.progress?.dat)?.auto_hours ?? ''),
    });
  const num = (s?: string) =>
    s === undefined || s.trim() === '' ? undefined : Number(s);
  const onSave = async () => {
    if (!manual || !canWrite) return;
    const body = {
      theory_hours: num(manual.theory),
      cabin_hours: num(manual.cabin),
      dat_km: num(manual.km),
      dat_night_hours: num(manual.night),
      dat_auto_hours: num(manual.auto),
    };
    for (const v of Object.values(body)) {
      if (v !== undefined && (!Number.isFinite(v) || v < 0)) {
        toast.error('Giá trị phải là số không âm.');
        return;
      }
    }
    try {
      const result = await save.mutateAsync({ id: enrollmentId, data: body });
      // Dùng version mới từ phản hồi; không có thì chờ dữ liệu ghi danh
      // đã làm mới để lần lưu sau không báo trùng oan.
      const nextVersion = (result as { data?: { version?: number } } | undefined)?.data?.version;
      if (nextVersion !== undefined) ifMatch.adopt(nextVersion);
      else ifMatch.reload();
      toast.success('Đã lưu tiến độ nhập tay');
      setManual(null);
      void queryClient.invalidateQueries({
        queryKey: [`/api/v1/enrollments/${enrollmentId}/progress`],
      });
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/enrollments'] });
      void queryClient.invalidateQueries({ queryKey: [`/api/v1/enrollments/${enrollmentId}`] });
      if (enrollment.student_id)
        void queryClient.invalidateQueries({
          queryKey: [`/api/v1/students/${enrollment.student_id}/enrollments`],
        });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };
  const fields: ['theory' | 'cabin' | 'km' | 'night' | 'auto', string][] = [
    ['theory', 'Giờ lý thuyết'],
    ['cabin', 'Giờ cabin'],
    ['km', 'Km DAT'],
    ['night', 'Giờ DAT ban đêm'],
    ['auto', 'Giờ DAT số tự động'],
  ];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge
          label={view.ready_for_exam && !view.config_missing?.length ? 'Đủ định mức đào tạo' : 'Chưa đủ điều kiện'}
          tone={view.ready_for_exam && !view.config_missing?.length ? 'good' : 'warn'}
        />
        {!!view.config_missing?.length && (
          <StatusBadge
            label={`Chưa cấu hình: ${view.config_missing.map(domainLabel).join(', ')}`}
            tone="muted"
          />
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Đối chiếu với định mức chương trình cố định của khoá học — “đủ định mức” ở đây là đánh giá
        giờ học/km tích lũy, chưa thay thế bước xét tốt nghiệp chính thức.
      </p>
      <DomainsTable domains={view.domains} />
      {canWrite && (
        <div className="rounded-md border p-3">
          <p className="mb-2 text-xs font-medium">Nhập tay tiến độ</p>
          {manual === null ? (
            <Button variant="outline" onClick={startEdit}>
              Nhập tay giờ/km
            </Button>
          ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {fields.map(([k, label]) => (
                  <Field key={k} label={label}>
                    <Input
                      type="number"
                      min={0}
                      step="0.5"
                      value={manual[k] ?? ''}
                      onChange={(e) =>
                        setManual((m) => m && { ...m, [k]: e.target.value })
                      }
                    />
                  </Field>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Giờ/km nhập tay cộng vào dữ liệu import — lưu lại thay thế lần nhập trước.
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setManual(null)}>
                  Huỷ
                </Button>
                <Button onClick={() => void onSave()} disabled={save.isPending}>
                  {save.isPending ? 'Đang lưu...' : 'Lưu tiến độ'}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------- Enrollment documents (hồ sơ giấy tờ) ----------

// ---------- Student detail ----------

// ---------- Enrollment exam history (ORM-057/058/062 — [D] §11.3
// thẻ Tốt nghiệp + thẻ Sát hạch + tiền thi lại) ----------
