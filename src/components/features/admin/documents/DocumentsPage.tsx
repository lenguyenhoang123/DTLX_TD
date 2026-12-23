import { useState } from 'react';
import { Download, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Select } from '@/components/shared/Field';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { useServerList } from '@/hooks/use-server-list';
import { hasPermission } from '@/auth/permissions';
import { getErrorMessage } from '@/utils/error';
import { useAuthStore } from '@/stores/auth';
import { useQueryClient } from '@tanstack/react-query';
import { getListDocumentsQueryKey, useDeleteDocument, useListDocuments } from '@/api/endpoints/documents/documents';
import type { Document } from '@/api/models';
import { fmtDateTime, CATEGORY_LABELS } from '@/components/features/admin/format';
import { UPLOAD_CATEGORIES, LICENSE_CLASSES, fmtSize, openDownload } from '@/components/features/admin/documents/document-helpers';
import { useCourseOptions } from '@/components/features/admin/documents/useCourseOptions';
import { UploadDialog } from '@/components/features/admin/documents/UploadDialog';
import { EditDialog } from '@/components/features/admin/documents/EditDialog';
import { DetailDialog } from '@/components/features/admin/documents/DetailDialog';

export function DocumentsPage() {
  const list = useServerList<{
    category?: string;
    course_id?: string;
    license_class?: string;
  }>({ perPage: 10, sort: 'created_at', order: 'desc' });
  const query = useListDocuments(list.params);
  const qc = useQueryClient();
  const permissions = useAuthStore((s) => s.permissions);
  const canWrite = hasPermission(permissions, 'document:write');
  const canCourseRead = hasPermission(permissions, 'course:read');
  const courseOptions = useCourseOptions(canCourseRead);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [viewing, setViewing] = useState<Document | null>(null);
  const [editing, setEditing] = useState<Document | null>(null);
  const [deleting, setDeleting] = useState<Document | null>(null);
  const del = useDeleteDocument();
  const invalidate = () =>
    qc
      .invalidateQueries({ queryKey: getListDocumentsQueryKey(list.params) })
      .then(() => query.refetch());

  const columns: ServerColumn<Document>[] = [
    {
      id: 'title',
      header: 'Tên tài liệu',
      sortKey: 'title',
      cell: (d) => (
        <button className="text-left font-medium hover:underline" onClick={() => setViewing(d)}>
          {d.title}
        </button>
      ),
    },
    {
      id: 'cat',
      header: 'Loại',
      cell: (d) => CATEGORY_LABELS[d.category ?? ''] ?? d.category,
    },
    { id: 'course', header: 'Khóa học', cell: (d) => d.course_code ?? 'Dùng chung' },
    { id: 'cls', header: 'Hạng', cell: (d) => d.meta?.license_class ?? '—' },
    { id: 'size', header: 'Dung lượng', cell: (d) => fmtSize(d.file_size) },
    {
      id: 'upd',
      header: 'Cập nhật',
      sortKey: 'updated_at',
      cell: (d) => fmtDateTime(d.updated_at),
    },
    {
      id: 'act',
      header: 'Thao tác',
      cell: (d) => (
        <span className="flex gap-1">
          {d.has_file !== false && (
            <Button
              variant="ghost"
              size="icon"
              className="ops-row-action"
              title={`Tải ${d.title}`}
              aria-label={`Tải ${d.title}`}
              onClick={() => d.id && openDownload(d.id)}
            >
              <Download size={15} />
            </Button>
          )}
          {canWrite && (
            <>
              <Button variant="ghost" size="icon" className="ops-row-action" title={`Sửa ${d.title}`} aria-label={`Sửa ${d.title}`} onClick={() => setEditing(d)}>
                <Pencil size={15} />
              </Button>
              <Button variant="ghost" size="icon" className="ops-row-action" title={`Xoá ${d.title}`} aria-label={`Xoá ${d.title}`} onClick={() => setDeleting(d)}>
                <Trash2 size={15} />
              </Button>
            </>
          )}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Loại tài liệu" className="w-44">
          <Select
            aria-label="Lọc loại tài liệu"
            value={list.filters.category ?? ''}
            onChange={(e) => list.setFilter('category', e.target.value || undefined)}
          >
            <option value="">Tất cả</option>
            {UPLOAD_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Khóa học" className="w-56">
          <Select
            aria-label="Lọc khóa học"
            value={list.filters.course_id ?? ''}
            onChange={(e) => list.setFilter('course_id', e.target.value || undefined)}
          >
            <option value="">Tất cả</option>
            {courseOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Hạng đào tạo" className="w-32">
          <Select
            aria-label="Lọc hạng đào tạo"
            value={list.filters.license_class ?? ''}
            onChange={(e) => list.setFilter('license_class', e.target.value || undefined)}
          >
            <option value="">Tất cả</option>
            {LICENSE_CLASSES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        {canWrite && (
          <Button onClick={() => setUploadOpen(true)} className="ml-auto">
            <Plus size={15} /> Tải lên tài liệu
          </Button>
        )}
      </div>
      <ServerTable
        data={query.data?.data}
        meta={query.data?.meta}
        columns={columns}
        rowKey={(d) => d.id ?? ''}
        isPending={query.isPending}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        searchPlaceholder="Tìm theo tên tài liệu..."
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        onPage={list.setPage}
        perPage={list.perPage}
        onPerPage={list.setPageSize}
      />
      <UploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        courseOptions={courseOptions}
        onDone={invalidate}
      />
      <EditDialog
        key={editing?.id}
        doc={editing}
        courseOptions={courseOptions}
        onOpenChange={() => setEditing(null)}
        onDone={invalidate}
      />
      <DetailDialog doc={viewing} onOpenChange={() => setViewing(null)} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={() => setDeleting(null)}
        title="Xoá tài liệu?"
        confirmLabel="Xóa tài liệu"
        tone="destructive"
        pending={del.isPending}
        description={`Tài liệu "${deleting?.title}" sẽ bị xoá mềm — file vật lý giữ nguyên theo chính sách lưu trữ.`}
        onConfirm={async () => {
          try {
            if (!deleting?.id || del.isPending || !canWrite) return;
            await del.mutateAsync({ id: deleting.id });
            toast.success('Đã xoá tài liệu');
            setDeleting(null);
            invalidate();
          } catch (e) {
            toast.error(getErrorMessage(e));
          }
        }}
      />
    </div>
  );
}

/** Văn bản & giải đáp — documents category=REGULATION + trạng thái pháp lý. */
