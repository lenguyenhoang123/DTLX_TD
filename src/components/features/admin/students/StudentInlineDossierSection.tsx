import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { useAuthStore } from '@/stores/auth';
import { hasPermission } from '@/auth/permissions';
import { useListStudentEnrollments } from '@/api/endpoints/students/students';
import { useListCourses } from '@/api/endpoints/courses/courses';
import { Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { Select } from '@/components/shared/Field';
import { Button } from '@/components/ui/button';
import { EnrollmentDocumentsPanel } from '../EnrollmentDocumentsPanel';
import { EnrollmentEditDialog } from '../enrollments/EnrollmentEditDialog';

export function StudentInlineDossierSection({ studentId }: { studentId: string }) {
  const perms = useAuthStore((s) => s.permissions);
  const canReadEnrollments = hasPermission(perms, 'enrollment:read');
  const canReadCourses = hasPermission(perms, 'course:read');
  const q = useListStudentEnrollments(
    studentId,
    { per_page: 50 },
    { query: { enabled: canReadEnrollments } },
  );
  const courses = useListCourses(
    { per_page: 100 },
    { query: { enabled: canReadCourses } },
  );
  const [selectedId, setSelectedId] = useState<string>('');
  const [editingMetaId, setEditingMetaId] = useState<string>('');

  if (!canReadEnrollments) return null;
  if (q.isPending) return <Loading label="Đang tải hồ sơ giấy tờ theo khóa học..." />;
  if (q.isError) return <p role="alert" className="text-sm text-destructive">{getErrorMessage(q.error)}</p>;
  const rows = q.data?.data ?? [];
  if (!rows.length) {
    return (
      <div className="rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
        <p className="font-semibold text-foreground">Ảnh chân dung, tệp CCCD &amp; giấy tờ đính kèm</p>
        <p className="mt-1">
          Chưa có dữ liệu giấy tờ theo khóa học. Hãy bấm menu <b>⋯ → Ghi danh vào khoá</b>{' '}
          trên dòng học viên để gắn khóa học, sau đó tải lên Ảnh chân dung, CCCD, Giấy khám sức khỏe và
          các biểu mẫu hồ sơ ngay tại đây.
        </p>
      </div>
    );
  }
  const active = rows.find((r) => r.id === selectedId) ?? rows[0];
  const courseName = (cid?: string) =>
    (courses.data?.data ?? []).find((c) => c.id === cid)?.code ?? 'Khóa đang học';

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold text-foreground">
            Ảnh chân dung, CCCD &amp; giấy tờ hồ sơ
          </h3>
          {rows.length === 1 && (
            <span className="rounded-full border border-success/30 bg-success-soft px-2.5 py-0.5 text-xs font-medium text-success">
              {active.course_code ?? active.course_name ?? courseName(active.course_id)}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {rows.length > 1 && (
            <Select
              value={active.id ?? ''}
              onChange={(e) => setSelectedId(e.target.value)}
              aria-label="Chọn khóa ghi danh"
              className="w-44"
            >
              {rows.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.course_code ?? r.course_name ?? courseName(r.course_id)}
                </option>
              ))}
            </Select>
          )}
          {active.id && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditingMetaId(active.id ?? '')}
            >
              <Pencil className="h-3.5 w-3.5" />
              Giáo viên &amp; Ngày khám SK
            </Button>
          )}
        </div>
      </div>
      <EnrollmentDocumentsPanel key={active.id} enrollment={active} />
      {editingMetaId && (
        <EnrollmentEditDialog id={editingMetaId} onClose={() => setEditingMetaId('')} />
      )}
    </div>
  );
}
