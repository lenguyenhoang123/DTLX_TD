import { FormDialog } from '@/components/shared/FormDialog';
import { getErrorMessage } from '@/utils/error';
import { useGetDocument } from '@/api/endpoints/documents/documents';
import type { Document } from '@/api/models';
import { fmtDate, fmtDateTime, CATEGORY_LABELS } from '@/components/features/admin/format';
import { EffectivenessBadge, LegalStatusBadge, StatusBadge } from '@/components/features/admin/common';
import { fmtSize } from '@/components/features/admin/documents/document-helpers';

export function DetailDialog({
  doc: selected,
  onOpenChange,
}: {
  doc: Document | null;
  onOpenChange: (o: boolean) => void;
}) {
  const detail = useGetDocument(selected?.id ?? '', { query: { enabled: !!selected?.id } });
  const doc = detail.data?.data;
  const m = doc?.meta;
  return (
    <FormDialog open={!!selected} onOpenChange={onOpenChange} title={doc?.title ?? 'Chi tiết'}>
      {detail.isPending ? <p role="status">Đang tải tài liệu...</p> : detail.isError || !doc ?
        <p role="alert" className="text-sm text-destructive">{getErrorMessage(detail.error ?? new Error('Không có dữ liệu tài liệu.'))}</p> :
      <dl className="grid gap-x-6 gap-y-2 p-1 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Loại</dt>
          <dd>{CATEGORY_LABELS[doc?.category ?? ''] ?? doc?.category}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Khóa học</dt>
          <dd>{doc?.course_code ?? 'Dùng chung'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Dung lượng</dt>
          <dd>{fmtSize(doc?.file_size)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Cập nhật</dt>
          <dd>{fmtDateTime(doc?.updated_at)}</dd>
        </div>
        {m?.subject && (
          <div>
            <dt className="text-muted-foreground">Môn/nội dung</dt>
            <dd>{m.subject}</dd>
          </div>
        )}
        {m?.license_class && (
          <div>
            <dt className="text-muted-foreground">Hạng</dt>
            <dd>{m.license_class}</dd>
          </div>
        )}
        {m?.doc_no && (
          <div>
            <dt className="text-muted-foreground">Số hiệu</dt>
            <dd>{m.doc_no}</dd>
          </div>
        )}
        {m?.issuing_authority && (
          <div>
            <dt className="text-muted-foreground">Cơ quan ban hành</dt>
            <dd>{m.issuing_authority}</dd>
          </div>
        )}
        {m?.issued_date && (
          <div>
            <dt className="text-muted-foreground">Ban hành</dt>
            <dd>{fmtDate(m.issued_date)}</dd>
          </div>
        )}
        {m?.effective_date && (
          <div>
            <dt className="text-muted-foreground">Hiệu lực</dt>
            <dd>{fmtDate(m.effective_date)}</dd>
          </div>
        )}
        {m?.source && (
          <div>
            <dt className="text-muted-foreground">Nguồn</dt>
            <dd>{m.source}</dd>
          </div>
        )}
        {doc?.category === 'REGULATION' && (
          <div>
            <dt className="text-muted-foreground">Trạng thái</dt>
            <dd>
              <LegalStatusBadge status={m?.legal_status} />
            </dd>
          </div>
        )}
        {doc?.category === 'REGULATION' && (
          <div>
            <dt className="text-muted-foreground">Hiệu lực văn bản</dt>
            <dd>
              <EffectivenessBadge status={m?.effectiveness_status} />
            </dd>
          </div>
        )}
        {(m?.summary || m?.description) && (
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground">{m?.summary ? 'Tóm tắt' : 'Mô tả'}</dt>
            <dd>{m.summary ?? m.description}</dd>
          </div>
        )}
        {!!m?.milestones?.length && (
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground">Mốc lộ trình</dt>
            <dd>
              <ul className="space-y-1.5">
                {m.milestones.map((ms, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{fmtDate(ms.date)}</span>
                    <span>{ms.label}</span>
                    {ms.basis && (
                      <span className="text-xs text-muted-foreground">— căn cứ: {ms.basis}</span>
                    )}
                    {ms.owner && (
                      <span className="text-xs text-muted-foreground">({ms.owner})</span>
                    )}
                    <StatusBadge
                      label={ms.ready ? 'Sẵn sàng' : 'Chưa sẵn sàng'}
                      tone={ms.ready ? 'good' : 'muted'}
                    />
                    {ms.updated_at && (
                      <span className="text-xs text-muted-foreground">
                        cập nhật {fmtDateTime(ms.updated_at)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        )}
      </dl>}
    </FormDialog>
  );
}
