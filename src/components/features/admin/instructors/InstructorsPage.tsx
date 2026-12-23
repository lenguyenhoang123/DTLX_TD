import { INSTRUCTOR_DOC_SLOTS } from '@/components/features/admin/DocumentsPanel';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, FileSpreadsheet, History, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Select } from '@/components/shared/Field';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { Can } from '@/auth/PermissionGuard';
import { hasPermission } from '@/auth/permissions';
import { useServerList } from '@/hooks/use-server-list';
import { useDeepLinkParam } from '@/hooks/use-deep-link';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { getListInstructorsQueryKey, useDeleteInstructor, useListInstructors } from '@/api/endpoints/instructors/instructors';
import { useListVehicles } from '@/api/endpoints/vehicles/vehicles';
import type { Instructor } from '@/api/models';
import { fmtDate } from '@/components/features/admin/format';

import { EMPLOYMENT_LABELS, INSTRUCTOR_TYPE_LABELS, INSTRUCTOR_STATUS_LABELS, LICENSE_CLASSES } from './instructor-meta';

import { InstructorFormDialog } from './InstructorFormDialog';
import { InstructorDetailDialog } from './InstructorDetailDialog';
import { InstructorHistoryDialog } from './InstructorHistoryDialog';
import { instructorStatusBadge } from './instructor-status';

import { useQuery } from '@tanstack/react-query';
import { downloadInstructorDocument } from '@/api/endpoints/instructors/instructors';
import type { DocEntry } from '@/api/models';
import { cn } from '@/lib/utils';

export function InstructorAvatar({
  instructorId,
  name,
  photo,
  status,
}: {
  instructorId: string;
  name?: string;
  photo?: Partial<DocEntry>;
  status?: string;
}) {
  const { data: url, isPending } = useQuery({
    queryKey: ['instructor-photo-url', instructorId, photo?.file_key],
    queryFn: async () => {
      const res = await downloadInstructorDocument(instructorId, 'photo', { view: 'inline' });
      return res.data?.url ?? null;
    },
    enabled: !!photo,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const base = 'h-9 w-9 rounded-full ring-1 ring-slate-200';
  const active = status === 'ACTIVE'; // adjust to your real status value

  return (
    <span className="relative inline-block flex-none">
      {photo && isPending ? (
        <span className={cn(base, 'block animate-pulse bg-slate-200')} />
      ) : url ? (
        <img
          src={url}
          alt={name ?? 'Ảnh giáo viên'}
          loading="lazy"
          className={cn(base, 'block bg-white object-cover')}
        />
      ) : (
        <span
          className={cn(
            base,
            'grid place-items-center bg-gradient-to-br from-slate-100 to-slate-200 text-sm font-semibold text-slate-500',
          )}
          aria-hidden
        >
          {(name ?? '?').trim().charAt(0).toUpperCase()}
        </span>
      )}
      <span
        aria-hidden
        className={cn(
          'absolute -bottom-px -right-px h-2.5 w-2.5 rounded-full border-2 border-white',
          active ? 'bg-success' : 'bg-slate-400',
        )}
      />
    </span>
  );
}

export default function InstructorsPage() {
  const list = useServerList<{
    status?: string;
    instructor_type?: string;
    license_class?: string;
  }>({ perPage: 10, sort: 'full_name', filters: { status: 'ACTIVE' } });
  const query = useListInstructors(list.params);
  const [form, setForm] = useState<Instructor | 'new' | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [documentsId, setDocumentsId] = useState<string | null>(null);
  useDeepLinkParam('instructor', setViewingId);
  const [historyFor, setHistoryFor] = useState<Instructor | null>(null);
  const [deleting, setDeleting] = useState<Instructor | null>(null);
  const del = useDeleteInstructor();
  const permissions = useAuthStore((s) => s.permissions);
  const canVehicleRead = hasPermission(permissions, 'vehicle:read');
  const vehicles = useListVehicles(
    { per_page: 100, sort: 'plate_number' },
    { query: { enabled: canVehicleRead } },
  );
  const vehiclePlate = useMemo(() => {
    const m = new Map<string, string>();
    for (const v of vehicles.data?.data ?? []) if (v.id) m.set(v.id, v.plate_number ?? '');
    return m;
  }, [vehicles.data]);

  const columns: ServerColumn<Instructor>[] = useMemo(
    () => [
      {
        id: 'instructor',
        header: 'Giáo viên',
        sortKey: 'full_name',
        cell: (t) => (
          <div className="flex items-center gap-3">
            {t.id && (
              <InstructorAvatar
                instructorId={t.id}
                name={t.full_name}
                photo={t.documents?.photo}
                status={t.status}
              />
            )}
            <div className="min-w-0">
              <div className="truncate font-medium text-slate-800">{t.full_name || '—'}</div>
              <div className="text-xs text-slate-500">{[t.code, t.employment_type && EMPLOYMENT_LABELS[t.employment_type]].filter(Boolean).join(' · ')}</div>
            </div>
          </div>
        ),
      },
      {
        id: 'type',
        header: 'Loại',
        sortKey: 'instructor_type',
        cell: (t) => <div>{t.instructor_type ? INSTRUCTOR_TYPE_LABELS[t.instructor_type] : '—'}<div className="whitespace-nowrap text-xs text-muted-foreground">{t.phone || '—'}{t.has_zalo && ' · Zalo'}</div></div>,
      },
      { id: 'class', header: 'Hạng', cell: (t) => t.license_class || '—' },
      {
        id: 'students',
        header: 'Học viên phụ trách',
        cell: (t) => String(t.student_count ?? 0),
      },
      {
        id: 'vehicle',
        header: 'Xe phân công',
        cell: (t) =>
          t.vehicle_id
            ? <span className="whitespace-nowrap">{vehiclePlate.get(t.vehicle_id) || t.vehicle_plate || `${t.vehicle_id.slice(0, 8)}…`}</span>
            : '—',
      },
      // ORM-031 ([D] §8) — cột NĐT giải qua xe phân công từ BE.
      {
        id: 'investor',
        header: 'Nhà đầu tư',
        cell: (t) => [t.investor_code, t.investor_name].filter(Boolean).join(' · ') || '—',
      },
      {
        id: 'latest-event',
        header: 'Sự kiện gần nhất',
        cell: (t) => {
          const latest = (t.history ?? []).reduce<NonNullable<Instructor['history']>[number] | undefined>(
            (current, event) => !current || Date.parse(event.at ?? '') >= Date.parse(current.at ?? '') ? event : current,
            undefined,
          );
          if (!latest) return t.hired_at ? `Vào làm · ${fmtDate(t.hired_at)}` : '—';
          const label = latest.to === 'ACTIVE' ? 'Vào dạy' : latest.to === 'PAUSED' ? 'Tạm nghỉ' : latest.to === 'INACTIVE' ? 'Nghỉ dạy' : 'Cập nhật phân công';
          return `${label} · ${fmtDate(latest.at)}`;
        },
      },
      {
        id: 'documents',
        header: 'Hồ sơ',
        cell: (t) => {
          const count = INSTRUCTOR_DOC_SLOTS.filter(({ type }) => {
            const document = t.documents?.[type];
            return document?.file_key || document?.files?.some((file) => file.file_key);
          }).length;
          return <Button variant="ghost" disabled={!t.id} onClick={() => t.id && setDocumentsId(t.id)}>{count}/{INSTRUCTOR_DOC_SLOTS.length}</Button>;
        },
      },
      {
        id: 'cert',
        header: 'Hạn chứng chỉ',
        sortKey: 'cert_expires_at',
        cell: (t) => fmtDate(t.cert_expires_at),
      },
      {
        id: 'status',
        header: 'Trạng thái',
        sortKey: 'status',
        cell: (t) => instructorStatusBadge(t.status),
      },
      {
        id: 'actions',
        header: 'Thao tác',
        cell: (t) => (
          <div className="flex gap-1">
            <Button
              variant="ghost"
              className="ops-row-action"
              title="Chi tiết"
              aria-label="Chi tiết"
              onClick={() => t.id && setViewingId(t.id)}
            >
              <Eye className="h-4 w-4" />
            </Button>
            <Can permission="instructor:manage">
              <Button
                variant="ghost"
                className="ops-row-action"
                title="Ghi nhận vào/ra"
                aria-label="Ghi nhận vào/ra"
                onClick={() => setHistoryFor(t)}
              >
                <History className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                className="ops-row-action"
                title="Chỉnh sửa"
                aria-label="Chỉnh sửa"
                onClick={() => setForm(t)}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                className="ops-row-action"
                title="Xoá"
                aria-label="Xoá"
                onClick={() => setDeleting(t)}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </Can>
          </div>
        ),
      },
    ],
    [vehiclePlate],
  );

  return (
    <section>
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">Giáo viên</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Giáo viên lý thuyết/thực hành, xe phân công, chứng chỉ và lịch sử vào/ra.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Can permission="data:import">
            <Button variant="outline" asChild>
              <Link to="/data-hub?kind=instructors">
                <FileSpreadsheet className="h-4 w-4" />
                Nhập từ Excel
              </Link>
            </Button>
          </Can>
          <Can permission="instructor:manage">
            <Button onClick={() => setForm('new')}>
              <Plus className="h-4 w-4" />
              Thêm giáo viên
            </Button>
          </Can>
        </div>
      </header>
      <div className="[&_td]:!px-2.5 [&_th]:!px-2.5">
      <ServerTable
        data={query.data?.data}
        meta={query.data?.meta}
        columns={columns}
        rowKey={(t) => t.id ?? t.code ?? ''}
        isPending={query.isPending}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        searchPlaceholder="Tìm theo mã, tên, điện thoại..."
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        onPage={list.setPage}
        perPage={list.perPage}
        onPerPage={list.setPageSize}
        toolbar={
          <>
            <Select
              value={list.filters.instructor_type ?? ''}
              onChange={(e) => list.setFilter('instructor_type', e.target.value || undefined)}
              aria-label="Lọc loại giáo viên"
              className="w-40"
            >
              <option value="">Mọi loại</option>
              {Object.entries(INSTRUCTOR_TYPE_LABELS).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.license_class ?? ''}
              onChange={(e) => list.setFilter('license_class', e.target.value || undefined)}
              aria-label="Lọc hạng"
              className="w-32"
            >
              <option value="">Mọi hạng</option>
              {LICENSE_CLASSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.status ?? ''}
              onChange={(e) => list.setFilter('status', e.target.value || undefined)}
              aria-label="Lọc trạng thái"
              className="w-40"
            >
              <option value="">Mọi trạng thái</option>
              {Object.entries(INSTRUCTOR_STATUS_LABELS).map(([v, m]) => (
                <option key={v} value={v}>
                  {m.label}
                </option>
              ))}
            </Select>
          </>
        }
      />
      </div>

      {form !== null && <InstructorFormDialog instructor={form} onClose={() => setForm(null)} />}
      {documentsId && (
        <InstructorDetailDialog instructorId={documentsId} initialTab="documents" onClose={() => setDocumentsId(null)} />
      )}
      {viewingId && (
        <InstructorDetailDialog instructorId={viewingId} onClose={() => setViewingId(null)} />
      )}
      {historyFor && (
        <InstructorHistoryDialog instructor={historyFor} onClose={() => setHistoryFor(null)} />
      )}

      <ConfirmDialog
        confirmLabel="Xóa giáo viên"
        tone="destructive"
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Xoá giáo viên ${deleting?.code ?? ''}?`}
        description="Xoá mềm — không xoá được khi giáo viên đang phụ trách lớp hoặc có dữ liệu liên quan (409)."
        pending={del.isPending}
        onConfirm={() => {
          if (!deleting?.id || del.isPending) return;
          del.mutate(
            { id: deleting.id },
            {
              onSuccess: () => {
                void queryClient.invalidateQueries({ queryKey: getListInstructorsQueryKey() });
                toast.success('Đã xoá giáo viên');
                setDeleting(null);
              },
              onError: (err) => toast.error(getErrorMessage(err)),
            },
          );
        }}
      />
    </section>
  );
}
