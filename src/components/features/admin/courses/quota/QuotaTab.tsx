import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { CopyTableButton } from '@/components/shared/CopyTableButton';
import { Input } from '@/components/shared/Field';
import { Loading } from '@/components/shared/Feedback';
import { hasPermission } from '@/auth/permissions';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { useUpdateCourse } from '@/api/endpoints/courses/courses';
import { useConfirmQuotaAllocation, useListQuotaAllocations, usePreviewQuotaAllocation } from '@/api/endpoints/quota/quota';
import type { Course, FacilityComparison } from '@/api/models';
import { StatusBadge } from '@/components/features/admin/common';

function FacilityComparePanel({
  facility,
}: {
  facility?: FacilityComparison | null;
}) {
  if (!facility) return null;
  return (
    <div className="rounded-md border p-3 space-y-1.5">
      <h4 className="text-sm font-semibold">
        Đối chiếu lưu lượng với cơ sở vật chất
      </h4>
      <p className="text-xs text-muted-foreground">
        Năng lực = min(phòng lý thuyết × 500, phòng kỹ thuật ô tô ×
        500, sân tập lái ô tô × 1.000) — theo công thức nêu trong tài
        liệu (đ.c k.1 Đ.9 / đ.b k.3 Đ.9).
      </p>
      {facility.configured ? (
        <div className="flex flex-wrap gap-4 text-sm">
          <span>
            Phòng LT: <b>{facility.theory_rooms}</b>
          </span>
          <span>
            Phòng kỹ thuật: <b>{facility.tech_rooms}</b>
          </span>
          <span>
            Sân tập: <b>{facility.yards}</b>
          </span>
          <span>
            Được phép: <b>{facility.capacity}</b>
          </span>
          <span>
            Đang đào tạo: <b>{facility.in_training ?? 0}</b>
          </span>
          {facility.capacity != null &&
            (facility.in_training ?? 0) > facility.capacity && (
              <StatusBadge
                label="Vượt năng lực CSVC đã khai báo"
                tone="warn"
              />
            )}
        </div>
      ) : (
        <p className="rounded-md bg-amber-50 p-2 text-sm text-amber-800">
          Chưa khai báo đủ 3 chỉ số CSVC tại Cài đặt → Hệ số lưu lượng — hệ thống
          không tự suy diễn năng lực.
        </p>
      )}
    </div>
  );
}

export function QuotaTab({ course }: { course: Course }) {
  const courseId = course.id ?? '';
  const permissions = useAuthStore((s) => s.permissions);
  const canLock = hasPermission(permissions, 'quota:lock');
  const canManage = hasPermission(permissions, 'course:manage');
  const preview = usePreviewQuotaAllocation(courseId, {
    query: { enabled: !course.quota_locked, retry: false },
  });
  const locked = useListQuotaAllocations(courseId, {
    query: { enabled: !!course.quota_locked },
  });
  const confirm = useConfirmQuotaAllocation();
  const updateCourse = useUpdateCourse();
  const [confirmOpen, setConfirmOpen] = useState(false);
  // ORM-040 ([D] §10) — nhập "Số học viên của khoá" ngay trên
  // trang phân bổ (trước khi chốt).
  const [targetInput, setTargetInput] = useState(
    course.target_students != null ? String(course.target_students) : '',
  );
  const p = preview.data?.data;

  if (course.quota_locked) {
    const rows = locked.data?.data ?? [];
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge label="Đã chốt lưu lượng" tone="good" />
          {/* HDSD §10: "Bấm Sao chép bảng để gửi cho các nhà đầu tư." */}
          <CopyTableButton
            label="Sao chép bảng"
            scope="filtered"
            headers={[
              'Nhà đầu tư',
              'Điểm',
              'Phần lẻ khoá trước',
              'Được nộp',
              'Đã nộp',
              'Phần lẻ chuyển khoá sau',
              'Tình trạng',
            ]}
            rows={() =>
              rows.map((r) => [
                r.investor_code || r.investor_id || '',
                r.points ?? '',
                r.prev_remainder ?? '',
                r.allocated_slots ?? '',
                r.submitted_slots ?? '',
                r.next_remainder ?? '',
                (r.submitted_slots ?? 0) >= (r.allocated_slots ?? 0) &&
                (r.allocated_slots ?? 0) > 0
                  ? 'Đã đủ'
                  : 'Còn nhận',
              ])
            }
          />
        </div>
        {locked.isPending ? (
          <Loading label="Đang tải phân bổ..." />
        ) : (
          <div className="ops-table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Nhà đầu tư</th>
                  <th>Điểm</th>
                  <th>Phần lẻ trước</th>
                  <th>Được nộp</th>
                  <th>Đã nộp</th>
                  <th>Phần lẻ sau</th>
                  <th>Tình trạng</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="font-medium">
                      {r.investor_code || r.investor_id}
                    </td>
                    <td>{r.points}</td>
                    <td>{r.prev_remainder}</td>
                    <td>{r.allocated_slots}</td>
                    <td>{r.submitted_slots}</td>
                    <td>{r.next_remainder}</td>
                    <td>
                      {(r.submitted_slots ?? 0) >= (r.allocated_slots ?? 0) &&
                      (r.allocated_slots ?? 0) > 0 ? (
                        <StatusBadge label="Đã đủ" tone="good" />
                      ) : (
                        <StatusBadge label="Còn nhận" tone="warn" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          Phân bổ đã chốt là bất biến — không chỉnh sửa số liệu.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {preview.isPending && <Loading label="Đang tính preview..." />}
      {preview.isError && (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-destructive">
          {getErrorMessage(preview.error)}
        </p>
      )}
      {p && (
        <>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <span className="flex items-center gap-2">
              Số học viên của khoá:
              <Input
                type="number"
                min={1}
                className="h-8 w-24"
                value={targetInput}
                disabled={!canManage || updateCourse.isPending}
                onChange={(e) => setTargetInput(e.target.value)}
                aria-label="Số học viên của khoá"
              />
              {canManage && (
                <Button
                  variant="outline"
                  disabled={
                    updateCourse.isPending ||
                    !Number.isInteger(Number(targetInput)) ||
                    Number(targetInput) < 1
                  }
                  onClick={() =>
                    updateCourse.mutate(
                      {
                        id: courseId,
                        data: { target_students: Number(targetInput) },
                      },
                      {
                        onSuccess: () => {
                          toast.success('Đã cập nhật số học viên của khoá');
                          void queryClient.invalidateQueries({
                            queryKey: [`/api/v1/courses/${courseId}`],
                          });
                          void queryClient.invalidateQueries({
                            queryKey: [
                              `/api/v1/courses/${courseId}/quota-allocation/preview`,
                            ],
                          });
                        },
                        onError: (err) => toast.error(getErrorMessage(err)),
                      },
                    )
                  }
                >
                  Lưu
                </Button>
              )}
            </span>
            <span>
              Tổng điểm đủ điều kiện: <b>{p.total_points ?? 0}</b>
            </span>
            <span>
              Lưu lượng được phép:{' '}
              {p.coefficients_configured ? <b>{p.total_points_value ?? 0}</b> : '—'}
            </span>
            <span>
              Trần Sở cấp:{' '}
              {p.dept_max_quota != null ? <b>{p.dept_max_quota}</b> : 'Chưa cấu hình'}
            </span>
          </div>
          {!p.coefficients_configured && (
            <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
              Chưa cấu hình hệ số lưu lượng cho hạng <b>{course.license_class}</b> tại{' '}
              Cài đặt → Hệ số lưu lượng — hệ thống không tự giả lập hệ số. Phân bổ chỉ tiêu vẫn
              tính theo điểm đủ điều kiện; đối chiếu lưu lượng Sở chờ G1.
            </p>
          )}
          {p.exceeds_dept_quota && (
            <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-amber-800">
              Chỉ tiêu khoá vượt lưu lượng đủ điều kiện ({p.total_points_value}) — kiểm tra lại
              nguồn lực trước khi chốt.
            </p>
          )}
          <div className="ops-table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Nhà đầu tư</th>
                  <th>Điểm</th>
                  <th>Hệ số</th>
                  <th>Số tính ra</th>
                  <th>Phần lẻ trước</th>
                  <th>Được nộp</th>
                  <th>Đã nộp</th>
                  <th>Phần lẻ sau</th>
                  <th>Tình trạng</th>
                </tr>
              </thead>
              <tbody>
                {(p.allocations ?? []).map((a) => (
                  <tr key={a.investor_id}>
                    <td className="font-medium">
                      {a.code || a.investor_id}
                      {a.full_name ? ` — ${a.full_name}` : ''}
                    </td>
                    <td>{a.points}</td>
                    <td>{a.coefficient ?? '—'}</td>
                    <td>{a.share_raw?.toFixed(2)}</td>
                    <td>{a.prev_remainder}</td>
                    <td className="font-semibold">{a.allocated_slots}</td>
                    {/* ORM-041 ([D] §10) — Đã nộp + Tình trạng. */}
                    <td>{a.submitted_slots ?? 0}</td>
                    <td>{a.next_remainder}</td>
                    <td>
                      {(a.submitted_slots ?? 0) >= (a.allocated_slots ?? 0) &&
                      (a.allocated_slots ?? 0) > 0 ? (
                        <StatusBadge label="Đã đủ" tone="good" />
                      ) : (
                        <StatusBadge label="Còn nhận" tone="warn" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <FacilityComparePanel facility={p.facility} />
          <div className="flex items-center gap-2">
            {/* HDSD §10: "Bấm Sao chép bảng để gửi cho các nhà đầu tư." */}
            <CopyTableButton
              label="Sao chép bảng"
              scope="page"
              headers={[
                'Nhà đầu tư',
                'Điểm',
                'Hệ số',
                'Số tính ra',
                'Phần lẻ khoá trước',
                'Được nộp',
                'Đã nộp',
                'Phần lẻ chuyển khoá sau',
                'Tình trạng',
              ]}
              rows={() =>
                (p.allocations ?? []).map((a) => [
                  `${a.code || a.investor_id}${a.full_name ? ` — ${a.full_name}` : ''}`,
                  a.points ?? '',
                  a.coefficient ?? '',
                  a.share_raw?.toFixed(2) ?? '',
                  a.prev_remainder ?? '',
                  a.allocated_slots ?? '',
                  a.submitted_slots ?? 0,
                  a.next_remainder ?? '',
                  (a.submitted_slots ?? 0) >= (a.allocated_slots ?? 0) &&
                    (a.allocated_slots ?? 0) > 0
                    ? 'Đã đủ'
                    : 'Còn nhận',
                ])
              }
            />
            {canLock && (
              <Button
                variant="warning"
                onClick={() => setConfirmOpen(true)}
                loading={confirm.isPending}
              >
                Chốt phân bổ
              </Button>
            )}
            <Button variant="outline" onClick={() => preview.refetch()}>
              Tính lại
            </Button>
          </div>
          <ConfirmDialog
            confirmLabel="Chốt phân bổ"
            tone="warning"
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            title="Chốt phân bổ lưu lượng?"
            description="Hệ thống kiểm tra lại toàn bộ điểm năng lực tại thời điểm chốt — nếu nguồn lực xe/giáo viên đã thay đổi so với bản xem trước thì cần tính lại. Sau khi chốt sẽ không thể hoàn tác."
            pending={confirm.isPending}
            onConfirm={async () => {
              try {
                await confirm.mutateAsync({
                  id: courseId,
                  data: {
                    expected_total_points: p.total_points,
                    preview_hash: p.preview_hash,
                  },
                });
                void queryClient.invalidateQueries({ queryKey: ['/api/v1/courses'] });
                setConfirmOpen(false);
                toast.success('Đã chốt phân bổ');
              } catch (err) {
                setConfirmOpen(false);
                toast.error(getErrorMessage(err));
              }
            }}
          />
        </>
      )}
    </div>
  );
}

/** Tab Báo cáo 1 — preview đầy đủ + submit/approve/file + export CSV. */