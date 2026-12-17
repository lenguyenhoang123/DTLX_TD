import {useMemo}from 'react';
import { useListInstructors } from "@/api/endpoints/instructors/instructors";
import type { Course } from '@/api/models';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { fmtDate } from '@/components/features/admin/format';
import { INSTRUCTOR_TYPE_LABELS } from './instructors/instructor-meta';
import { instructorStatusBadge } from './instructors/instructor-status';

export function AllocationInstructors({course}:{course: Course}) {
    const query = useListInstructors({
        per_page: 100,
        sort: 'code',
        status: 'ACTIVE',
        license_class: course.license_class,
    });

    const rows = useMemo(
    () =>
        (query.data?.data ?? []).filter((t) => t.instructor_type === 'PRACTICE' || t.instructor_type === 'BOTH',
    ),
        [query.data],
    );

 return (
    <div className="rounded-lg border bg-card p-4 sm:p-5">
      <h2 className="mb-3 text-base font-semibold">
        Giáo viên thực hành đang hoạt động ({rows.length})
      </h2>

      {query.isPending ? (
        <Loading label="Đang tải giáo viên..." />
      ) : query.isError ? (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-destructive">
          {getErrorMessage(query.error)}
        </p>
      ) : rows.length === 0 ? (
        <EmptyState title="Chưa có giáo viên phù hợp với hạng khoá này" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="py-2 pr-3">Mã GV</th>
                <th className="py-2 pr-3">Họ tên</th>
                <th className="py-2 pr-3">Loại</th>
                <th className="py-2 pr-3">Hạng</th>
                <th className="py-2 pr-3">Xe</th>
                <th className="py-2 pr-3">Nhà đầu tư</th>
                <th className="py-2 pr-3">Hạn chứng chỉ</th>
                <th className="py-2">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id ?? t.code} className="border-t">
                  <td className="py-2 pr-3 font-semibold">{t.code}</td>
                  <td className="py-2 pr-3">{t.full_name || '—'}</td>
                  <td className="py-2 pr-3">
                    {t.instructor_type ? INSTRUCTOR_TYPE_LABELS[t.instructor_type] : '—'}
                  </td>
                  <td className="py-2 pr-3">{t.license_class || '—'}</td>
                  <td className="py-2 pr-3">{t.vehicle_plate || '—'}</td>
                  <td className="py-2 pr-3">
                    {[t.investor_code, t.investor_name].filter(Boolean).join(' · ') || '—'}
                  </td>
                  <td className="py-2 pr-3">{fmtDate(t.cert_expires_at)}</td>
                  <td className="py-2">{instructorStatusBadge(t.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}