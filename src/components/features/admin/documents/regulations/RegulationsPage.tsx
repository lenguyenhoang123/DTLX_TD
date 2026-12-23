import { useState } from 'react';
import { Download, Pencil, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/premium-controls';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { useServerList } from '@/hooks/use-server-list';
import { hasPermission } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { useQueryClient } from '@tanstack/react-query';
import { useListDocuments } from '@/api/endpoints/documents/documents';
import type { Document } from '@/api/models';
import { DocumentUploadRequestCategory as UploadCat } from '@/api/models';
import { fmtDate } from '@/components/features/admin/format';
import { EffectivenessBadge, LegalStatusBadge } from '@/components/features/admin/common';
import { useCourseOptions } from '@/components/features/admin/documents/useCourseOptions';
import { openDownload } from '@/components/features/admin/documents/document-helpers';
import { EditDialog } from '@/components/features/admin/documents/EditDialog';
import { DetailDialog } from '@/components/features/admin/documents/DetailDialog';
import { UploadDialog } from '@/components/features/admin/documents/UploadDialog';
import { EkycRoadmapPanel } from '@/components/features/admin/documents/regulations/EkycRoadmapPanel';
import { LegalFaqPanel, LegalTimelinePanel } from '@/components/features/admin/documents/regulations/LegalPanels';

export function RegulationsPage({ school = false }: { school?: boolean }) {
  const list = useServerList<Record<string, never>>({
    perPage: 10,
    sort: 'updated_at',
    order: 'desc',
    filters: {},
  });
  const params = { ...list.params, category: 'REGULATION' as const };
  const query = useListDocuments(params);
  const permissions = useAuthStore((s) => s.permissions);
  // CN-I05: mở dialog sửa khi có bất kỳ quyền legal nào — từng
  // field trong form disable theo effective permissions và BE
  // enforce lại per-field trên PATCH.
  const canManage = hasPermission(permissions, 'legal:manage');
  const canWrite =
    canManage ||
    hasPermission(permissions, 'legal:verify') ||
    hasPermission(permissions, 'legal:milestone') ||
    hasPermission(permissions, 'legal:ready');
  const courseOptions = useCourseOptions(hasPermission(permissions, 'course:read'));
  const qc = useQueryClient();
  const [viewing, setViewing] = useState<Document | null>(null);
  const [editing, setEditing] = useState<Document | null>(null);
  const [uploading, setUploading] = useState(false);
  const invalidate = () => qc.invalidateQueries().then(() => query.refetch());

  const columns: ServerColumn<Document>[] = [
    {
      id: 'doc_no',
      header: 'Số hiệu',
      cell: (d) => d.meta?.doc_no ?? '—',
    },
    {
      id: 'title',
      header: 'Tên văn bản',
      sortKey: 'title',
      cell: (d) => (
        <button className="text-left font-medium hover:underline" onClick={() => setViewing(d)}>
          {d.title}
        </button>
      ),
    },
    { id: 'issued', header: 'Ban hành', cell: (d) => fmtDate(d.meta?.issued_date) },
    { id: 'eff', header: 'Hiệu lực', cell: (d) => fmtDate(d.meta?.effective_date) },
    {
      id: 'authority',
      header: 'Cơ quan ban hành',
      cell: (d) => d.meta?.issuing_authority ?? '—',
    },
    {
      id: 'eff_status',
      header: 'Tình trạng hiệu lực',
      cell: (d) => <EffectivenessBadge status={d.meta?.effectiveness_status} />,
    },
    {
      id: 'src',
      header: 'Nguồn',
      cell: (d) => (
        <span className="text-sm">
          {d.meta?.source ?? '—'}
          {d.meta?.source_url && (
            <>
              {' · '}
              <a
                href={d.meta.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-primary hover:underline"
              >
                Nguồn chính thức
              </a>
            </>
          )}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Trạng thái',
      cell: (d) => <LegalStatusBadge status={d.meta?.legal_status} />,
    },
    {
      id: 'ms',
      header: 'Mốc lộ trình',
      cell: (d) => d.meta?.milestones?.length ?? 0,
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
            <Button variant="ghost" size="icon" className="ops-row-action" title={`Sửa ${d.title}`} aria-label={`Sửa ${d.title}`} onClick={() => setEditing(d)}>
              <Pencil size={15} />
            </Button>
          )}
        </span>
      ),
    },
  ];

  const [regTab, setRegTab] = useState<'legal' | 'ekyc'>('legal');
  return (
    <div className="space-y-4">
      {school && (
        <>
          <header className="ops-page-heading">
            <div>
              <h1>Văn bản &amp; giải đáp</h1>
              <p>Văn bản đang áp dụng, các mốc cần chuẩn bị và giải đáp nghiệp vụ.</p>
            </div>
          </header>
          <LegalTimelinePanel />
        </>
      )}
      {!school && (
        <Tabs
          label="Văn bản & Định danh"
          value={regTab}
          onChange={setRegTab}
          items={[
            { value: 'legal', label: 'Văn bản & giải đáp' },
            { value: 'ekyc', label: 'Lộ trình định danh điện tử (eKYC)' },
          ]}
        />
      )}
      {(school || regTab === 'legal') && (
        <>
          {/* index.html khách hàng: ba nhóm cùng một trang — Mốc
              phải chuẩn bị / Văn bản đang áp dụng / Vướng mắc
              thường gặp và cách xử lý. */}
          {!school && <LegalTimelinePanel />}
          <section className="space-y-3">
            <header className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Văn bản đang áp dụng</h2>
              {canManage && (
                <Button size="sm" onClick={() => setUploading(true)}>
                  <Upload size={15} /> Tải lên văn bản
                </Button>
              )}
            </header>
            <p className="rounded-md border border-warning/30 bg-warning-soft p-3 text-sm text-warning">
              Văn bản chưa xác nhận chỉ mang tính tham khảo — trạng thái pháp lý do người quản trị
              đánh dấu, hệ thống không tự suy diễn quy định hiện hành.
            </p>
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
              searchPlaceholder="Tìm theo tên/số hiệu..."
              sort={list.sort}
              order={list.order}
              onToggleSort={list.toggleSort}
              page={list.page}
              onPage={list.setPage}
              perPage={list.perPage}
              onPerPage={list.setPageSize}
            />
          </section>
          <LegalFaqPanel school={school} />
        </>
      )}
      {(school || regTab === 'ekyc') && <EkycRoadmapPanel permissions={permissions} />}
      <DetailDialog doc={viewing} onOpenChange={() => setViewing(null)} />
      <EditDialog
        key={editing?.id}
        doc={editing}
        courseOptions={courseOptions}
        onOpenChange={() => setEditing(null)}
        onDone={invalidate}
      />
      <UploadDialog
        open={uploading}
        onOpenChange={setUploading}
        courseOptions={courseOptions}
        onDone={invalidate}
        defaultCategory={UploadCat.REGULATION}
      />
    </div>
  );
}

/* [Alignment-02 §10/HDSD §18.2 tr.40-41] Lộ trình định danh điện
   tử: countdown đọc từ settings.ekyc.roadmap (không hardcode — mốc
   01/01/2027 trong tài liệu chỉ là tham chiếu nghiệp vụ), số + danh
   sách học viên chưa xác thực, cập nhật trạng thái, xuất CSV theo
   phạm vi dữ liệu của tài khoản. */
