import { maskStudentIdentity } from '@/lib/mask-student-identity';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useOrgModel } from '@/auth/org-meta';
import { EnrollmentRecordDrawer } from '@/components/features/admin/enrollments/EnrollmentRecordDrawer';
import { parseWorkflowFilter } from '@/lib/business-workflow';
import { BarChart3, FileText, Pencil, Printer, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import {
  hasPermission,
  isAggregateOnlyRole,
  isEntityScopedRole,
} from '@/auth/permissions';
import { useServerList } from '@/hooks/use-server-list';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { useGetStudent, useListStudents } from '@/api/endpoints/students/students';
import { useQueries } from '@tanstack/react-query';
import { getGetStudentQueryOptions } from '@/api/endpoints/students/students';
import { useDeleteEnrollment, useListEnrollments } from '@/api/endpoints/enrollments/enrollments';
import { downloadEnrollmentsExcel } from '@/api/student-exports';
import { StudentExportMenu } from '@/components/shared/StudentExportMenu';
import { useListCourses } from '@/api/endpoints/courses/courses';
import { useListInvestors } from '@/api/endpoints/investors/investors';
import { useGetSetting } from '@/api/endpoints/settings/settings';
import { applicationFormHtml, commitmentFormHtml, printPages, trainingContractHtml, type IntakePrintData } from '@/lib/print';
import { useListInstructors } from '@/api/endpoints/instructors/instructors';
import type { DocEntry, Enrollment, Progress } from '@/api/models';
import { fmtDate } from '@/components/features/admin/format';
import { WORKFLOW_STEP_LABELS as WORKFLOW_STEPS } from '@/lib/workflow-steps';
import { EnrollmentDocumentsPanel } from '@/components/features/admin/EnrollmentDocumentsPanel';
import { stepLabel } from '@/components/features/admin/students/student-shared';
import { ProgressPanel } from '@/components/features/admin/enrollments/ProgressPanel';
import { EnrollmentEditDialog } from '@/components/features/admin/enrollments/EnrollmentEditDialog';

export function EnrollmentsTab() {
  const school = useOrgModel() === 'SCHOOL_ATTACHED';
  const [record, setRecord] = useState<Enrollment | null>(null);
  // ORM-073 — deep-link từ Quy trình khóa học: ?course_id&workflow_step
  // pre-fill bộ lọc (bấm số HV từng bước → danh sách tương ứng).
  const [searchParams] = useSearchParams();
  const list = useServerList<{
    course_id?: string;
    investor_id?: string;
    instructor_id?: string;
    workflow_step?: string;
  }>({
    perPage: 10,
    sort: 'created_at',
    order: 'desc',
    filters: {
      course_id: searchParams.get('course_id') ?? undefined,
      workflow_step: parseWorkflowFilter(searchParams.get('workflow_step')),
    },
  });
  const params = {
    ...list.params,
    ...(list.filters.workflow_step ? { workflow_step: Number(list.filters.workflow_step) } : {}),
  };
  const perms = useAuthStore((s) => s.permissions);
  const canReadStudents = hasPermission(perms, 'student:read');
  const query = useListEnrollments(params);
  const visibleIds = school && canReadStudents ? [...new Set((query.data?.data ?? []).flatMap(e=>e.student_id ? [e.student_id] : []))] : [];
  const visibleStudents = useQueries({queries:visibleIds.map(id=>getGetStudentQueryOptions(id,{query:{staleTime:60_000,retry:false}}))});
  const visibleById = new Map(visibleIds.map((id,i)=>[id,visibleStudents[i].data?.data]));
  const students = useListStudents(
    { per_page: 100 },
    { query: { enabled: !school && canReadStudents } },
  );
  const courses = useListCourses(
    { per_page: 100 },
    { query: { enabled: hasPermission(perms, 'course:read') } },
  );
  const investors = useListInvestors(
    { per_page: 100 },
    { query: { enabled: hasPermission(perms, 'investor:read') } },
  );
  const instructors = useListInstructors(
    { per_page: 100 },
    { query: { enabled: hasPermission(perms, 'instructor:read') } },
  );
  const [deleting, setDeleting] = useState<Enrollment | null>(null);
  const [docsFor, setDocsFor] = useState<Enrollment | null>(null);
  const [editingEnrollmentId, setEditingEnrollmentId] = useState('');
  const [progressFor, setProgressFor] = useState<Enrollment | null>(null);
  const [printFor, setPrintFor] = useState<Enrollment | null>(null);
  const canReadSetting = hasPermission(
    useAuthStore((s) => s.permissions),
    'setting:read',
  );
  const centerSetting = useGetSetting('center.info', {
    query: { enabled: canReadSetting && !!printFor },
  });
  const printStudentQ = useGetStudent(printFor?.student_id ?? '', {
    query: { enabled: canReadStudents && !!printFor?.student_id },
  });
  const del = useDeleteEnrollment();
  const permissions = useAuthStore((s) => s.permissions);
  const role = useAuthStore((s) => s.user?.role);
  const canWrite = hasPermission(permissions, 'enrollment:write') &&
    !isEntityScopedRole(role) && !isAggregateOnlyRole(role);

  const studentName = (id?: string) => canReadStudents ? (school ? visibleById.get(id ?? '')?.full_name : (students.data?.data ?? []).find((s) => s.id === id)?.full_name) ?? '—' : '—';
  const courseLabel = useMemo(
    () => (id?: string) =>
      (courses.data?.data ?? []).find((c) => c.id === id)?.code ?? '—',
    [courses.data],
  );
  const investorLabel = useMemo(
    () => (id?: string | null) =>
      id ? ((investors.data?.data ?? []).find((i) => i.id === id)?.code ?? '—') : '—',
    [investors.data],
  );

  const columns: ServerColumn<Enrollment>[] = [
      {
        id: 'student',
        header: 'Học viên',
        cell: (e) => school && e.id ? <button type="button" className="font-medium text-left hover:underline" onClick={()=>setRecord(e)}>{studentName(e.student_id)}{visibleById.get(e.student_id ?? '')?.code && <small className="block text-muted-foreground">{visibleById.get(e.student_id ?? '')?.code}</small>}</button> : <span className="font-medium">{studentName(e.student_id)}</span>,
      },
      { id: 'course', header: 'Khoá', cell: (e) => e.course_code || courseLabel(e.course_id) },
      { id: 'investor', header: school ? 'Nhà đầu tư' : 'NĐT', cell: (e) => investorLabel(e.investor_id) },
      {
        id: 'step',
        header: 'Bước',
        sortKey: 'workflow_step',
        cell: (e) => stepLabel(e.workflow_step),
      },
      { id: 'health', header: 'Khám SK', cell: (e) => fmtDate(e.health_check_date) },
      {
        // ORM-052 — cột tiến độ LT/DAT ngay trên danh sách (HDSD
        // §11.2); đọc từ enrollment.progress JSONB.
        id: 'progress',
        header: 'Tiến độ',
        cell: (e) => {
          const p = e.progress as Progress | undefined;
          const th = p?.theory?.hours ?? 0;
          const km = p?.dat?.km ?? 0;
          if (!th && !km)
            return <span className="text-xs text-muted-foreground">—</span>;
          return (
            <span className="text-xs">
              LT {th}h · DAT {km}km
            </span>
          );
        },
      },
      {
        id: 'docs',
        header: 'Giấy tờ',
        cell: (e) => {
          const docs = (e.documents ?? {}) as Record<string, DocEntry | undefined>;
          const present = Object.values(docs).filter((d) => d?.file_key || d?.has_paper).length;
          return `${present} mục`;
        },
      },
      {
        id: 'actions',
        header: 'Thao tác',
        cell: (e) => (
          <div className="flex gap-1">
            <Button
              variant="ghost"
              className="ops-row-action"
              title="Ảnh chân dung, CCCD & hồ sơ giấy tờ"
              aria-label="Hồ sơ giấy tờ"
              onClick={() => setDocsFor(e)}
            >
              <FileText className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              className="ops-row-action"
              title="Tiến độ"
              aria-label="Tiến độ"
              onClick={() => setProgressFor(e)}
            >
              <BarChart3 className="h-4 w-4" />
            </Button>
            {canWrite && e.id && <Button variant="ghost" className="ops-row-action" title="Chỉnh sửa ghi danh"
              aria-label="Chỉnh sửa ghi danh" onClick={() => setEditingEnrollmentId(e.id ?? '')}><Pencil className="h-4 w-4" /></Button>}
            {canReadStudents && <Button
              variant="ghost"
              className="ops-row-action"
              title="In biểu mẫu tiếp nhận (Đơn / Cam kết / Hợp đồng)"
              aria-label="In biểu mẫu"
              onClick={() => setPrintFor(e)}
            >
              <Printer className="h-4 w-4" />
            </Button>}
            {canWrite && (
              <Button
                variant="ghost"
                className="ops-row-action"
                title="Xoá ghi danh"
                aria-label="Xoá ghi danh"
                onClick={() => setDeleting(e)}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            )}
          </div>
        ),
      },
    ];

  return (
    <div className="space-y-4">
      <ServerTable
        data={query.data?.data}
        meta={query.data?.meta}
        columns={school ? columns.flatMap(c=>c.id==='progress' ? [{id:'theory',header:'LT trực tuyến',cell:(e:Enrollment)=>{const h=(e.progress as Progress|undefined)?.theory?.hours;return h==null?'—':h+' giờ';}},{id:'dat',header:'DAT',cell:(e:Enrollment)=>{const km=(e.progress as Progress|undefined)?.dat?.km;return km==null?'—':km+' km';}}] : [c]) : columns}
        rowKey={(e) => e.id ?? ''}
        isPending={query.isPending}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        hideSearch={!school || !canReadStudents}
        searchPlaceholder={school ? 'Tìm tên, mã, 4 số cuối CCCD' : 'Tìm tên, mã học viên'}
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        onPage={list.setPage}
        perPage={list.perPage}
        onPerPage={list.setPageSize}
        toolbar={
          <div className="flex flex-wrap gap-2">
            <Select
              value={list.filters.course_id ?? ''}
              onChange={(e) => list.setFilter('course_id', e.target.value || undefined)}
              aria-label="Lọc khoá"
              className="w-44"
            >
              <option value="">Mọi khoá</option>
              {(courses.data?.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.investor_id ?? ''}
              onChange={(e) => list.setFilter('investor_id', e.target.value || undefined)}
              aria-label="Lọc nhà đầu tư"
              className="w-44"
            >
              <option value="">Mọi NĐT</option>
              {(investors.data?.data ?? []).map((i) => (
                <option key={i.id} value={i.id}>
                  {i.code}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.instructor_id ?? ''}
              onChange={(e) => list.setFilter('instructor_id', e.target.value || undefined)}
              aria-label="Lọc giáo viên"
              className="w-44"
            >
              <option value="">Mọi giáo viên</option>
              {(instructors.data?.data ?? []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.workflow_step ?? ''}
              onChange={(e) => list.setFilter('workflow_step', e.target.value || undefined)}
              aria-label="Lọc bước quy trình"
              className="w-48"
            >
              <option value="">Mọi bước</option>
              {WORKFLOW_STEPS.map((s, i) => (
                <option key={i + 1} value={String(i + 1)}>
                  {i + 1} · {s}
                </option>
              ))}
            </Select>
            {permissions.has('data:export') && <StudentExportMenu
              onExport={async (bundle) => {
                const selectedCourseCode = list.filters.course_id
                  ? courseLabel(list.filters.course_id)
                  : undefined;
                await downloadEnrollmentsExcel(
                  {
                    search: list.search || undefined,
                    course_id: list.filters.course_id,
                    investor_id: list.filters.investor_id,
                    instructor_id: list.filters.instructor_id,
                    workflow_step: list.filters.workflow_step,
                  },
                  selectedCourseCode !== '—' ? selectedCourseCode : undefined,
                  bundle,
                );
              }}
            />}
          </div>
        }
      />
      <p className="text-xs text-muted-foreground">
        Bước quy trình được cập nhật tự động theo tiến trình nghiệp vụ (Báo cáo 1, xét tốt nghiệp và sát hạch).
      </p>

      {record && <EnrollmentRecordDrawer key={record.id} enrollmentId={record.id??null} studentId={record.student_id} onClose={()=>setRecord(null)} />}
      {editingEnrollmentId && canWrite && <EnrollmentEditDialog key={editingEnrollmentId} id={editingEnrollmentId} onClose={() => setEditingEnrollmentId('')} />}
      <FormDialog
        open={!!docsFor}
        onOpenChange={(open) => !open && setDocsFor(null)}
        title="Hồ sơ giấy tờ của ghi danh"
        className="max-w-4xl"
      >
        {docsFor && (
          <EnrollmentDocumentsPanel
            enrollment={(query.data?.data ?? []).find((e) => e.id === docsFor.id) ?? docsFor}
          />
        )}
      </FormDialog>

      <FormDialog
        open={!!progressFor}
        onOpenChange={(open) => !open && setProgressFor(null)}
        title="Tiến độ học viên"
        className="max-w-3xl"
      >
        {progressFor && <ProgressPanel enrollment={progressFor} />}
      </FormDialog>

      <FormDialog
        open={!!printFor}
        onOpenChange={(open) => !open && setPrintFor(null)}
        title="In biểu mẫu hồ sơ tiếp nhận"
        description="Bản in tự động điền thông tin học viên và khóa học để học viên ký trực tiếp khi nộp hồ sơ."
      >
        {printFor && (() => {
          const st =
            printStudentQ.data?.data ??
            (school ? visibleById.get(printFor.student_id ?? '') : (students.data?.data ?? []).find((x) => x.id === printFor.student_id));
          const co = (courses.data?.data ?? []).find((c) => c.id === printFor.course_id);
          const centerVal = (centerSetting.data?.data?.value ?? {}) as Record<string, string>;
          const pData: IntakePrintData = {
            student_code: st?.code,
            full_name: st?.full_name,
            cccd_number: st?.cccd_number,
            birth_year: st?.birth_year,
            phone: st?.phone,
            address: st?.address,
            course_code: co?.code,
            course_name: co?.name,
            license_class: co?.license_class,
            health_check_date: printFor.health_check_date,
            center_name: centerVal.name,
            center_address: centerVal.address,
            center_phone: centerVal.phone,
          };
          return (
            <div className="space-y-3 text-sm">
              <div className="rounded-md border bg-muted/30 p-3">
                <p className="font-medium">
                  {st?.code ?? '—'} — {st?.full_name ?? 'Đang tải...'}
                </p>
                <p className="text-xs text-muted-foreground">
                  Khóa: {co?.code ?? '—'} ({co?.license_class ?? '—'}) · CCCD:{' '}
                  {maskStudentIdentity(st?.cccd_number)}
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button
                  variant="outline"
                  onClick={() => void printPages(applicationFormHtml(pData))}
                >
                  <Printer className="h-4 w-4" />
                  1. Đơn đề nghị học & sát hạch
                </Button>
                <Button
                  variant="outline"
                  onClick={() => void printPages(commitmentFormHtml(pData))}
                >
                  <Printer className="h-4 w-4" />
                  2. Bản cam kết học viên
                </Button>
                <Button
                  variant="outline"
                  onClick={() => void printPages(trainingContractHtml(pData))}
                >
                  <Printer className="h-4 w-4" />
                  3. Hợp đồng đào tạo lái xe
                </Button>
                <Button
                  onClick={() =>
                    void printPages(
                      [
                        applicationFormHtml(pData),
                        commitmentFormHtml(pData),
                        trainingContractHtml(pData),
                      ].join('\n'),
                    )
                  }
                >
                  <Printer className="h-4 w-4" />
                  In trọn bộ 3 biểu mẫu
                </Button>
              </div>
            </div>
          );
        })()}
      </FormDialog>

      <ConfirmDialog
        confirmLabel="Xóa ghi danh"
        tone="destructive"
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Xoá ghi danh?"
        description="Xoá hồ sơ ghi danh này và hoàn trả lại suất lưu lượng cho nhà đầu tư."
        pending={del.isPending}
        onConfirm={async () => {
          if (!deleting?.id) return;
          try {
            await del.mutateAsync({ id: deleting.id });
            void queryClient.invalidateQueries({ queryKey: ['/api/v1/enrollments'] });
            setDeleting(null);
            toast.success('Đã xoá ghi danh');
          } catch (err) {
            setDeleting(null);
            toast.error(getErrorMessage(err));
          }
        }}
      />
    </div>
  );
}

// ---------- Main page ----------