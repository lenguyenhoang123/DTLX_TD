import { EmptyState, Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { useGetCourseProgressStats, useListCourseProgress } from '@/api/endpoints/courses/courses';
import type { Course } from '@/api/models';
import { StatusBadge } from '@/components/features/admin/common';
import { DomainCell } from '@/components/features/admin/ProgressDomains';
import { DOMAIN_ORDER, domainLabel } from '@/components/features/admin/format';

export function ProgressTab({ course }: { course: Course }) {
  const courseId = course.id ?? '';
  const rows = useListCourseProgress(courseId);
  const stats = useGetCourseProgressStats(courseId);
  if (rows.isPending) return <Loading label="Đang tải tiến độ..." />;
  if (rows.isError)
    return (
      <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm text-destructive">
        {getErrorMessage(rows.error)}
      </p>
    );
  const views = rows.data?.data ?? [];
  const statDomains = stats.data?.data?.domains ?? {};
  const notReady = views.filter((v) => !v.ready_for_exam);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 text-sm">
        <StatusBadge label={`${views.length} ghi danh`} tone="muted" />
        <StatusBadge
          label={`${stats.data?.data?.ready_for_exam ?? views.filter((v) => v.ready_for_exam).length} đủ điều kiện (view)`}
          tone="good"
        />
        {notReady.length > 0 && (
          <StatusBadge label={`${notReady.length} chưa đủ điều kiện`} tone="warn" />
        )}
      </div>
      {Object.keys(statDomains).length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {DOMAIN_ORDER.filter((k) => statDomains[k]).map((k) => (
            <div key={k} className="rounded-md border p-2 text-center text-sm">
              <p className="text-xs text-muted-foreground">{domainLabel(k)}</p>
              <p className="font-semibold">
                {statDomains[k]?.completed ?? 0}
                <span className="font-normal text-muted-foreground">
                  /{(statDomains[k]?.completed ?? 0) + (statDomains[k]?.uncompleted ?? 0)}
                </span>
              </p>
            </div>
          ))}
        </div>
      )}
      {!views.length ? (
        <EmptyState title="Chưa có ghi danh nào trong khoá" />
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="p-2 text-left">Học viên</th>
                {DOMAIN_ORDER.filter((k) => views.some((v) => v.domains?.[k])).map((k) => (
                  <th key={k} className="p-2 text-left">
                    {domainLabel(k)}
                  </th>
                ))}
                <th className="p-2 text-left">Đánh giá</th>
              </tr>
            </thead>
            <tbody>
              {views.map((v) => (
                <tr key={v.enrollment_id} className="border-t">
                  <td className="p-2">
                    <p className="font-medium">{v.student_code}</p>
                    <p className="text-xs text-muted-foreground">{v.full_name}</p>
                  </td>
                  {DOMAIN_ORDER.filter((k) => views.some((x) => x.domains?.[k])).map((k) => (
                    <td key={k} className="p-2">
                      <DomainCell status={v.domains?.[k]} />
                    </td>
                  ))}
                  <td className="p-2">
                    {v.ready_for_exam ? (
                      <StatusBadge label="Đủ điều kiện" tone="good" />
                    ) : (
                      <div className="space-y-0.5">
                        <StatusBadge label="Chưa đủ" tone="warn" />
                        <p className="text-xs text-muted-foreground">
                          {[...(v.missing ?? []), ...(v.config_missing ?? []).map((k) => `${k} (chưa cấu hình)`)]
                            .map(domainLabel)
                            .join(', ')}
                        </p>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        “Đủ điều kiện” là kết quả đối chiếu tiến độ theo định mức khi tạo khoá. Kết quả tốt nghiệp được xác nhận riêng.
      </p>
    </div>
  );
}

// ---------- Tab Import — theory / DAT / C08 (preview → confirm) ----------
