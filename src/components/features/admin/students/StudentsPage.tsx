import ImportDataButton from '@/components/features/admin/ImportDataDialog';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Eye, Pencil, Plus, QrCode, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { PersonCell, Tabs, SearchSelect, Dropdown } from '@/components/ui/premium-controls';
import { FormDialog } from '@/components/shared/FormDialog';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Input } from '@/components/shared/Field';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { Can } from '@/auth/PermissionGuard';
import { hasPermission } from '@/auth/permissions';
import { useServerList } from '@/hooks/use-server-list';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { useDeleteStudent, useListStudents } from '@/api/endpoints/students/students';
import {
  downloadEnrollmentsExcel,
  downloadOnlineAdmissionsExcel,
  downloadStudentsExcel,
  type ExportBundleMode,
} from '@/api/student-exports';
import { StudentExportMenu } from '@/components/shared/StudentExportMenu';
import type { Student } from '@/api/models';
import { ListStudentsAlert } from '@/api/models';
import { StatusBadge } from '@/components/features/admin/common';
import { ALERT_GROUPS } from '@/components/features/admin/students/student-shared';
import { StudentFormDialog } from '@/components/features/admin/students/StudentFormDialog';
import { IntakeDialog } from '@/components/features/admin/students/intake/IntakeDialog';
import { StudentDetail } from '@/components/features/admin/students/StudentDetail';
import { OnlineAdmissionsTab } from '@/components/features/admin/students/admissions/OnlineAdmissionsTab';
import { EnrollmentsTab } from '@/components/features/admin/enrollments/EnrollmentsTab';

export default function StudentsPage() {
  const list = useServerList<{ cccd_last4?: string; alert?: string }>({
    perPage: 10,
    sort: 'code',
  });
  const query = useListStudents(list.params);
  const currentUser = useAuthStore((s) => s.user);
  const canViewOnlineAdmissions =
    !currentUser?.linked_entity_id &&
    currentUser?.role !== 'INVESTOR' &&
    currentUser?.role !== 'TEACHER' &&
    currentUser?.role !== 'STUDENT';
  // ORM-073 — ?tab=enrollments | ?tab=admissions từ deep-link.
  const [tab, setTab] = useState<'students' | 'enrollments' | 'admissions'>(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (t === 'enrollments') return 'enrollments';
    if (t === 'admissions') return 'admissions';
    return 'students';
  });
  const [form, setForm] = useState<Student | 'new' | null>(null);
  const [intakeOpen, setIntakeOpen] = useState(false);
  const [enrolling, setEnrolling] = useState<Student | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Student | null>(null);

  const handleHeaderExport = async (bundle: ExportBundleMode) => {
    if (tab === 'admissions' && canViewOnlineAdmissions) {
      await downloadOnlineAdmissionsExcel(undefined, bundle);
    } else if (tab === 'enrollments') {
      await downloadEnrollmentsExcel(undefined, undefined, bundle);
    } else {
      await downloadStudentsExcel(
        {
          search: list.searchInput.trim() || undefined,
          cccd_last4: list.filters.cccd_last4,
          alert: list.filters.alert,
        },
        bundle,
      );
    }
  };
  // ORM-070: deep-link ?student=<id> — trang Cảnh báo mở đúng hồ sơ
  // học viên cần xử lý thay vì trang danh sách chung.
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    const sid = searchParams.get('student');
    if (sid) {
      setViewingId(sid);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete('student');
        return next;
      }, { replace: true });
    }
  }, [searchParams, setSearchParams]);
  const del = useDeleteStudent();
  const canManage = hasPermission(
    useAuthStore((s) => s.permissions),
    'student:manage',
  );
  const canEnroll = useAuthStore(
    (s) => s.permissions.has('enrollment:write') && s.permissions.has('course:read'),
  );

  const columns: ServerColumn<Student>[] = useMemo(
    () => [
      {
        id: 'code',
        header: 'Mã HV',
        sortKey: 'code',
        cell: (s) => <span className="font-semibold text-slate-800">{s.code}</span>,
      },
      {
        id: 'name',
        header: 'Họ tên',
        sortKey: 'full_name',
        cell: (s) => <PersonCell name={s.full_name} />,
      },
      {
        id: 'cccd',
        header: 'CCCD',
        cell: (s) => (s.cccd_number ? `…${s.cccd_number.slice(-4)}` : '—'),
      },
      { id: 'birth', header: 'Năm sinh', cell: (s) => s.birth_year ?? '—' },
      { id: 'phone', header: 'Điện thoại', cell: (s) => s.phone || '—' },
      {
        id: 'ekyc',
        header: 'Định danh',
        cell: (s) =>
          Object.keys((s.ekyc_info ?? {}) as object).length ? (
            <StatusBadge label="Đã định danh" tone="good" />
          ) : (
            <span className="text-muted-foreground">Chưa</span>
          ),
      },
      {
        id: 'actions',
        header: 'Thao tác',
        cell: (s) => (
          <div className="ui-row-actions">
            <Button
              variant="ghost"
              className="ops-row-action"
              size="icon"
              disabled={!s.id}
              title="Xem hồ sơ"
              aria-label={`Xem hồ sơ ${s.full_name ?? s.code ?? ''}`}
              onClick={() => s.id && setViewingId(s.id)}
            >
              <Eye className="h-4 w-4" />
            </Button>
            {canManage && s.id && (
              <Button
                variant="ghost"
                size="icon"
                className="ops-row-action"
                aria-label={`Sửa hồ sơ ${s.full_name ?? s.code ?? ''}`}
                title="Sửa hồ sơ"
                onClick={() => setForm(s)}
              >
                <Pencil size={16} />
              </Button>
            )}
            {s.id && (canEnroll || canManage) && (
              <Dropdown
                compact
                label={`Thao tác hồ sơ ${s.full_name ?? s.code ?? ''}`}
                items={[
                  ...(canEnroll && s.id
                    ? [
                        {
                          label: 'Ghi danh vào khoá',
                          icon: <Plus size={16} />,
                          onSelect: () => setEnrolling(s),
                        },
                      ]
                    : []),
                  ...(canManage
                    ? [
                        {
                          label: 'Xoá',
                          icon: <Trash2 size={16} />,
                          danger: true,
                          onSelect: () => setDeleting(s),
                        },
                      ]
                    : []),
                ]}
              />
            )}
          </div>
        ),
      },
    ],
    [canManage, canEnroll],
  );

  return (
    <section>
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">Học viên</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tiếp nhận & ghi danh vào khóa học, hoặc tạo hồ sơ riêng để bổ sung ghi danh sau.
          </p>
        </div>
        <div className="ui-page-actions">
          <StudentExportMenu onExport={handleHeaderExport} />
          <ImportDataButton kind="theory" label="Nhập tệp tổng hợp học trực tuyến" />
          {canManage && canEnroll && (
            <Button onClick={() => setIntakeOpen(true)}>
              <QrCode className="h-4 w-4" />
              Tiếp nhận & ghi danh
            </Button>
          )}
          <Can permission="student:manage">
            <Button variant={canEnroll ? 'outline' : 'default'} onClick={() => setForm('new')}>
              <Plus className="h-4 w-4" />
              Tạo hồ sơ riêng
            </Button>
          </Can>
        </div>
      </header>

      <Tabs
        label="Phân hệ học viên"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'students', label: 'Hồ sơ học viên' },
          { value: 'enrollments', label: 'Ghi danh khóa học' },
          ...(canViewOnlineAdmissions
            ? [{ value: 'admissions' as const, label: 'Tuyển sinh trực tuyến' }]
            : []),
        ]}
      />

      {tab === 'students' ? (
        <ServerTable
          data={query.data?.data}
          meta={query.data?.meta}
          columns={columns}
          preferenceKey="students-master"
          onResetFilters={list.resetFilters}
          filterKey={JSON.stringify(list.filters)}
          contextActions={(s) => (
            <>
              <Button variant="outline" onClick={() => s.id && setViewingId(s.id)} disabled={!s.id}>
                <Eye size={16} />
                Xem hồ sơ
              </Button>
              {canManage && s.id && (
                <Button variant="outline" onClick={() => setForm(s)}>
                  <Pencil size={16} />
                  Chỉnh sửa
                </Button>
              )}
              {canEnroll && s.id && (
                <Button onClick={() => setEnrolling(s)}>
                  <Plus size={16} />
                  Ghi danh
                </Button>
              )}
            </>
          )}
          rowKey={(s) => s.id ?? s.code ?? ''}
          isPending={query.isPending}
          isError={query.isError}
          error={query.error}
          onRetry={() => query.refetch()}
          searchInput={list.searchInput}
          onSearchInput={list.setSearchInput}
          searchPlaceholder="Tìm mã, tên, SĐT, CCCD..."
          sort={list.sort}
          order={list.order}
          onToggleSort={list.toggleSort}
          page={list.page}
          onPage={list.setPage}
          perPage={list.perPage}
          onPerPage={list.setPageSize}
          toolbar={
            <div className="flex flex-wrap gap-2">
              <Input
                className="w-36"
                placeholder="4 số cuối CCCD"
                maxLength={4}
                value={list.filters.cccd_last4 ?? ''}
                onChange={(e) =>
                  list.setFilter(
                    'cccd_last4',
                    e.target.value.replace(/\D/g, '') || undefined,
                  )
                }
                aria-label="4 số cuối CCCD"
              />
              <div className="w-52 max-w-full">
                <SearchSelect
                  label="Lọc cảnh báo"
                  value={list.filters.alert ?? ''}
                  onChange={(value) =>
                    list.setFilter('alert', (value || undefined) as ListStudentsAlert | undefined)
                  }
                  choices={[
                    { value: '', label: 'Cảnh báo: tất cả' },
                    ...ALERT_GROUPS.map(([value, label]) => ({ value, label })),
                  ]}
                />
              </div>
            </div>
          }
        />
      ) : tab === 'admissions' && canViewOnlineAdmissions ? (
        <OnlineAdmissionsTab />
      ) : (
        <EnrollmentsTab />
      )}

      {intakeOpen && <IntakeDialog onClose={() => setIntakeOpen(false)} />}
      {enrolling && <IntakeDialog existing={enrolling} onClose={() => setEnrolling(null)} />}
      {form !== null && <StudentFormDialog student={form} onClose={() => setForm(null)} />}

      <FormDialog
        open={!!viewingId}
        onOpenChange={(open) => !open && setViewingId(null)}
        title="Chi tiết học viên"
        className="max-w-4xl"
      >
        {viewingId && <StudentDetail studentId={viewingId} />}
      </FormDialog>

      <ConfirmDialog
        confirmLabel="Xóa hồ sơ"
        tone="destructive"
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Xoá hồ sơ ${deleting?.code ?? ''}?`}
        description="Xoá mềm — bị chặn khi học viên còn ghi danh hiệu lực. NĐT chỉ sửa/xoá được hồ sơ dùng chung khi không còn ghi danh ở nhà đầu tư khác."
        pending={del.isPending}
        onConfirm={async () => {
          if (!deleting?.id) return;
          try {
            await del.mutateAsync({ id: deleting.id });
            void queryClient.invalidateQueries({ queryKey: ['/api/v1/students'] });
            setDeleting(null);
            toast.success('Đã xoá hồ sơ');
          } catch (err) {
            setDeleting(null);
            toast.error(getErrorMessage(err));
          }
        }}
      />
    </section>
  );
}