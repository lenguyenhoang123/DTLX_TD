import { FileText, FolderOpen, Pencil } from 'lucide-react';
import { useAuthStore } from '@/stores/auth';
import { hasPermission } from '@/auth/permissions';
import { EnrollmentDocumentsPanel } from '../EnrollmentDocumentsPanel';
import { EnrollmentEditDialog } from './EnrollmentEditDialog';
import { Fragment, useState } from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { useListStudentEnrollments } from '@/api/endpoints/students/students';
import { useListCourses } from '@/api/endpoints/courses/courses';
import type { DocEntry } from '@/api/models';
import { fmtDate } from '@/components/features/admin/format';
import { stepLabel } from '@/components/features/admin/students/student-shared';
import { EnrollmentExamHistory } from '@/components/features/admin/enrollments/EnrollmentExamHistory';
import { EnrollmentRecordDrawer } from '@/components/features/admin/enrollments/EnrollmentRecordDrawer';

export function EnrollmentRows({ studentId }: { studentId: string }) {
  const perms = useAuthStore((s) => s.permissions);
  const q = useListStudentEnrollments(studentId, { per_page: 50 });
  const courses = useListCourses(
    { per_page: 100 },
    { query: { enabled: hasPermission(perms, 'course:read') } },
  );
  const [expanded, setExpanded] = useState<string | null>(null);
  const [docsOpenId, setDocsOpenId] = useState<string | null>(null);
  const [editingMetaId, setEditingMetaId] = useState<string>('');
  const [recordOpenId, setRecordOpenId] = useState<string | null>(null);
  const courseName = (id?: string) =>
    (courses.data?.data ?? []).find((c) => c.id === id)?.code ?? id ?? '—';
  if (q.isPending) return <Loading label="Đang tải ghi danh..." />;
  if (q.isError)
    return (
      <p role="alert" className="p-3 text-sm text-destructive">
        {getErrorMessage(q.error)}
      </p>
    );
  const rows = q.data?.data ?? [];
  if (!rows.length) return <EmptyState title="Chưa ghi danh khoá nào" />;
  return (
    <div className="ops-table-scroll">
      <table>
        <thead>
          <tr>
            <th>Khoá</th>
            <th>Bước</th>
            <th>Khám SK</th>
            <th>Giấy tờ</th>
            <th>Thao tác</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => {
            const docs = (e.documents ?? {}) as Record<string, DocEntry | undefined>;
            const present = Object.values(docs).filter((d) => d?.file_key || d?.has_paper).length;
            const open = expanded === e.id;
            const docsOpen = docsOpenId === e.id;
            return (
              <Fragment key={e.id}>
                <tr>
                  <td className="font-medium">{courseName(e.course_id)}</td>
                  <td>{stepLabel(e.workflow_step)}</td>
                  <td>{fmtDate(e.health_check_date)}</td>
                  <td>{present} mục</td>
                  <td>
                    {e.id && (
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          variant={docsOpen ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => {
                            setDocsOpenId(docsOpen ? null : e.id!);
                            setExpanded(null);
                          }}
                        >
                          <FileText className="h-3.5 w-3.5" />
                          {docsOpen ? 'Đóng giấy tờ' : 'Ảnh & giấy tờ'}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEditingMetaId(e.id!)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          GV &amp; Khám SK
                        </Button>
                        <Button
                          variant="soft"
                          size="sm"
                          onClick={() => {
                            setExpanded(open ? null : e.id!);
                            setDocsOpenId(null);
                          }}
                        >
                          {open ? 'Thu gọn' : 'Kết quả thi'}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setRecordOpenId(e.id!)}
                        >
                          <FolderOpen className="h-3.5 w-3.5" />
                          Hồ sơ
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
                {docsOpen && e.id && (
                  <tr>
                    <td colSpan={5} className="bg-muted/30 p-3">
                      <EnrollmentDocumentsPanel enrollment={e} />
                    </td>
                  </tr>
                )}
                {open && e.id && (
                  <tr>
                    <td colSpan={5} className="bg-muted/40 px-4">
                      <EnrollmentExamHistory enrollmentId={e.id} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      {editingMetaId && (
        <EnrollmentEditDialog id={editingMetaId} onClose={() => setEditingMetaId('')} />
      )}
      <EnrollmentRecordDrawer
        enrollmentId={recordOpenId}
        studentId={studentId}
        onClose={() => setRecordOpenId(null)}
      />
    </div>
  );
}