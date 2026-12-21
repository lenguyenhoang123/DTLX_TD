import { useEffect, useState } from 'react';
import { FileSpreadsheet, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import {
  hasPermission,
  isAggregateOnlyRole,
  isEntityScopedRole,
} from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { getErrorMessage } from '@/utils/error';
import { StatusBadge } from '@/components/features/admin/common';
import { usePreviewReport2, useSubmitReport2 } from '@/api/endpoints/report2/report2';
import { printPages, printTableHtml } from '@/lib/print';
import { CopyTableButton } from '@/components/shared/CopyTableButton';
import { panel } from '@/components/features/admin/graduation/graduation-meta';
import { useCoursePicker } from '@/components/features/admin/graduation/useCoursePicker';

export function Report2Page() {
  const { courseId, picker } = useCoursePicker();
  const q = usePreviewReport2(courseId, { query: { enabled: !!courseId } });
  const submit = useSubmitReport2();
  const [confirmOpen, setConfirmOpen] = useState(false);
  // ORM-085/§14: lập BC2 theo HV được chọn — tick từng HV hoặc cả khoá.
  const [selected, setSelected] = useState<Set<string>>(new Set());
  useEffect(() => {
    setSelected(new Set());
  }, [courseId]);
  const d = q.data?.data;
  const eligibleIds = (d?.entries ?? [])
    .filter((e) => e.eligible && e.enrollment_id)
    .map((e) => e.enrollment_id as string);
  const toggle = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  const selectedCount = [...selected].filter((id) =>
    eligibleIds.includes(id),
  ).length;
  const permissions = useAuthStore((s) => s.permissions);
  const user = useAuthStore((s) => s.user);
  // [BUG-06] "Ghi nhận đã lập BC2" = việc nhân sự trung tâm — route
  // chấp enrollment:write hoặc report:approve, BE chặn tài khoản
  // scoped (SubmitReport2). Ẩn với entity-scoped / aggregate-only
  // (catalog-driven — custom role cùng scope cũng bị chặn).
  const canMarkReport2 =
    (hasPermission(permissions, 'enrollment:write') ||
      hasPermission(permissions, 'report:approve')) &&
    !isEntityScopedRole(user?.role) && !isAggregateOnlyRole(user?.role);

  return (
    <div className="space-y-4">
      <header className="ops-page-heading">
        <div>
          <h1>Báo cáo 2 — danh sách tốt nghiệp</h1>
          <p>
            Rà soát điều kiện sức khỏe, định danh và hồ sơ học viên trước khi lập danh sách đề nghị
            sát hạch. Bản xuất dùng cho đối chiếu nội bộ.
          </p>
        </div>
      </header>
      <div className={panel}>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-72">{picker}</div>
          {d && canMarkReport2 && eligibleIds.length > 0 && (
            <Button
              variant="outline"
              onClick={() =>
                setSelected(
                  selectedCount === eligibleIds.length
                    ? new Set()
                    : new Set(eligibleIds),
                )
              }
            >
              {selectedCount === eligibleIds.length
                ? 'Bỏ chọn tất cả'
                : 'Chọn cả khoá'}
            </Button>
          )}
          {d && canMarkReport2 && (
            <Button
              variant="outline"
              onClick={() => setConfirmOpen(true)}
              disabled={submit.isPending || selectedCount === 0}
            >
              <FileSpreadsheet size={15} />
              {`Ghi nhận đã lập BC2 (${selectedCount})`}
            </Button>
          )}
          {d && (
            <>
              {/* HDSD §15.2/§20.2 — In + Sao chép BC2; bản in nội bộ,
              không phải biểu mẫu pháp lý của Sở. */}
              <CopyTableButton
                label="Sao chép bảng BC2"
                scope="filtered"
                headers={[
                  'Học viên',
                  'Số CC',
                  'Đã TN',
                  'Sức khoẻ',
                  'eKYC',
                  'Hồ sơ thiếu',
                  'Đã gửi',
                  'ĐK đưa BC2',
                ]}
                rows={() =>
                  (d.entries ?? []).map((e) => [
                    `${e.student_code ?? ''} ${e.full_name ?? ''}`.trim(),
                    e.cert_no ?? '',
                    e.graduated ? 'Đã TN' : 'Chưa',
                    e.health_expired ? 'Hết hạn' : 'Còn hạn',
                    e.ekyc_missing ? 'Thiếu' : 'Đủ',
                    (e.missing ?? []).join(', '),
                    e.sent ? 'Đã gửi' : 'Chưa gửi',
                    e.eligible ? 'Đưa vào' : 'Không',
                  ])
                }
              />
              <Button
                variant="outline"
                onClick={() =>
                  void printPages(
                    printTableHtml({
                      title: 'Báo cáo 2 — danh sách tốt nghiệp',
                      subtitle: `Khoá ${courseId.slice(0, 8)} · ${d.total ?? 0} học viên · ${d.sent_count ?? 0} đã gửi`,
                      headers: [
                        'Học viên',
                        'Số CC',
                        'Đã TN',
                        'Sức khoẻ',
                        'eKYC',
                        'Hồ sơ thiếu',
                        'Đã gửi',
                      ],
                      rows: (d.entries ?? []).map((e) => [
                        `${e.student_code ?? ''} ${e.full_name ?? ''}`.trim(),
                        e.cert_no ?? '',
                        e.graduated ? 'Đã TN' : 'Chưa',
                        e.health_expired ? 'Hết hạn' : 'Còn hạn',
                        e.ekyc_missing ? 'Thiếu' : 'Đủ',
                        (e.missing ?? []).join(', '),
                        e.sent ? 'Đã gửi' : 'Chưa gửi',
                      ]),
                      draftNote: 'Bản in nội bộ — không phải biểu mẫu pháp lý của Sở.',
                    }),
                  )
                }
              >
                <Printer size={15} />
                In
              </Button>
            </>
          )}
        </div>
        {d && (
          <div className="mt-3 flex flex-wrap gap-2">
            <StatusBadge label={`${d.total ?? 0} học viên`} tone="muted" />
            <StatusBadge label={`${d.eligible_count ?? 0} đưa vào BC2`} tone="good" />
            <StatusBadge label={`${selectedCount} đã chọn`} tone="muted" />
            <StatusBadge label={`${d.sent_count ?? 0} đã gửi`} tone="warn" />
          </div>
        )}
      </div>
      {courseId &&
        (q.isPending ? (
          <Loading label="Đang lập báo cáo..." />
        ) : q.isError ? (
          <div role="alert" className={panel}>
            <p>Không lập được báo cáo.</p>
            <Button className="mt-2" onClick={() => q.refetch()}>
              Thử lại
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted">
                <tr>
                  {[
                    ...(canMarkReport2 ? ['Chọn'] : []),
                    'Học viên',
                    'Số CC',
                    'Đã TN',
                    'Sức khoẻ',
                    'eKYC',
                    'Hồ sơ thiếu',
                    'Đã gửi',
                    'ĐK đưa BC2',
                  ].map((c) => (
                    <th key={c} className="whitespace-nowrap p-3">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(d?.entries ?? []).map((e) => (
                  <tr key={e.enrollment_id} className="border-t">
                    {canMarkReport2 && (
                      <td className="p-3">
                        {e.eligible && e.enrollment_id ? (
                          <input
                            type="checkbox"
                            aria-label={`Chọn ${e.student_code}`}
                            checked={selected.has(e.enrollment_id)}
                            onChange={(ev) =>
                              toggle(e.enrollment_id as string, ev.target.checked)
                            }
                          />
                        ) : (
                          '—'
                        )}
                      </td>
                    )}
                    <td className="p-3">
                      <p className="font-medium">{e.student_code}</p>
                      <p className="text-xs text-muted-foreground">{e.full_name}</p>
                    </td>
                    <td className="p-3 font-mono text-xs">{e.cert_no || '—'}</td>
                    <td className="p-3">
                      <StatusBadge
                        label={e.graduated ? 'Đã TN' : 'Chưa'}
                        tone={e.graduated ? 'good' : 'muted'}
                      />
                    </td>
                    <td className="p-3">
                      {e.health_expired ? (
                        <StatusBadge label="Hết hạn" tone="bad" />
                      ) : (
                        <StatusBadge label="Còn hạn" tone="good" />
                      )}
                    </td>
                    <td className="p-3">
                      {e.ekyc_missing ? (
                        <StatusBadge label="Thiếu eKYC" tone="warn" />
                      ) : (
                        <StatusBadge label="Đã có" tone="muted" />
                      )}
                    </td>
                    <td className="p-3 text-xs">
                      {(e.missing ?? []).length
                        ? (e.missing ?? [])
                            .map(
                              (k) =>
                                ({
                                  health_check_date: 'Ngày khám sức khỏe',
                                  instructor_id: 'Giáo viên phụ trách',
                                  cccd_number: 'Số CCCD',
                                  documents: 'Giấy tờ hồ sơ',
                                })[k] ?? k,
                            )
                            .join(', ')
                        : '—'}
                    </td>
                    <td className="p-3">
                      <StatusBadge
                        label={e.sent ? 'Đã gửi' : 'Chưa gửi'}
                        tone={e.sent ? 'warn' : 'muted'}
                      />
                    </td>
                    <td className="p-3">
                      <StatusBadge
                        label={e.eligible ? 'Đưa vào BC2' : 'Không'}
                        tone={e.eligible ? 'good' : 'muted'}
                      />
                    </td>
                  </tr>
                ))}
                {!d?.entries?.length && (
                  <tr>
                    <td colSpan={9} className="p-6 text-center text-muted-foreground">
                      Khoá chưa có học viên.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ))}
      {!courseId && <EmptyState title="Chọn khoá để xem Báo cáo 2" />}
      <ConfirmDialog
        confirmLabel="Ghi nhận đã lập BC2"
        tone="success"
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Ghi nhận đã lập Báo cáo 2?"
        description={`Đánh dấu ${selectedCount} học viên đã chọn là đã lập BC2 (sent). Không tự gửi Sở — việc nộp hồ sơ theo quy trình riêng.`}
        pending={submit.isPending}
        onConfirm={async () => {
          try {
            await submit.mutateAsync({
              id: courseId,
              data: {
                enrollment_ids: [...selected].filter((id) =>
                  eligibleIds.includes(id),
                ),
              },
            });
            toast.success('Đã ghi nhận Báo cáo 2');
            setConfirmOpen(false);
            setSelected(new Set());
            void q.refetch();
          } catch (err) {
            toast.error(getErrorMessage(err));
          }
        }}
      />
    </div>
  );
}

// ============================ Chứng chỉ & thẻ HV =======================