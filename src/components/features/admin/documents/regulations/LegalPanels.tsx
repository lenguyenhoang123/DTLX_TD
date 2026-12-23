import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Loading, EmptyState } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { useLegalFaq, useLegalTimeline } from '@/api/endpoints/health/health';
import { fmtDate, fmtDateTime } from '@/components/features/admin/format';
import { StatusBadge } from '@/components/features/admin/common';
import { openDownload } from '@/components/features/admin/documents/document-helpers';
import { panel } from '@/components/features/admin/settings/settings-meta';

/** Timeline tổng hợp các mốc chuẩn bị trích từ văn bản quy định
 * trong scope (GET /documents/legal-timeline — CN-I05). */
export function LegalTimelinePanel() {
  const q = useLegalTimeline();
  const items = q.data?.data?.items ?? [];
  return (
    <section className={panel}>
      <header className="mb-3">
        <h2 className="text-lg font-semibold">Mốc phải chuẩn bị</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Các mốc triển khai trích từ văn bản quy định trong phạm vi dữ liệu của bạn, sắp xếp
          theo ngày. Trạng thái sẵn sàng do người phụ trách cập nhật — hệ thống không tự đánh
          dấu.
        </p>
      </header>
      {q.isPending && <Loading label="Đang tải lộ trình..." />}
      {q.isError && (
        <div role="alert" className="flex items-center justify-between gap-3 text-sm">
          <p className="text-destructive">{getErrorMessage(q.error)}</p>
          <Button variant="outline" onClick={() => q.refetch()}>
            Thử lại
          </Button>
        </div>
      )}
      {q.data && !items.length && (
        <EmptyState title="Chưa có mốc lộ trình nào trong văn bản quy định" />
      )}
      {!!items.length && (
        <ol className="relative space-y-3 border-l border-border pl-5">
          {items.map((it, i) => (
            <li key={`${it.document_id}-${i}`} className="relative">
              <span className="absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-primary" />
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-medium tabular-nums">{fmtDate(it.date)}</span>
                <span>{it.label}</span>
                <StatusBadge
                  label={it.ready ? 'Sẵn sàng' : 'Chưa sẵn sàng'}
                  tone={it.ready ? 'good' : 'warn'}
                />
              </div>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {it.has_file === false ? it.document_title : (
                  <button
                    className="font-medium hover:underline"
                    title="Tải văn bản"
                    onClick={() => openDownload(it.document_id)}
                  >
                    {it.document_title}
                  </button>
                )}
                {it.doc_no ? ` — ${it.doc_no}` : ''}
                {it.basis ? ` · căn cứ: ${it.basis}` : ''}
                {it.owner ? ` · phụ trách: ${it.owner}` : ''}
                {it.updated_at ? ` · cập nhật ${fmtDateTime(it.updated_at)}` : ''}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** FAQ pháp lý tham khảo (GET /documents/faq — CN-I05): 7 nhóm
 * chủ đề cố định; verified badge do người quản trị đánh dấu qua
 * settings legal.faq. */
export function LegalFaqPanel({school = false}: {school?: boolean}) {
  const q = useLegalFaq();
  const topics = q.data?.data?.topics ?? [];
  const [open, setOpen] = useState<Record<string, boolean>>({});
  return (
    <section className={panel}>
      <header className="mb-3">
        <h2 className="text-lg font-semibold">{school ? 'Vướng mắc thường gặp' : 'Vướng mắc thường gặp và cách xử lý'}</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Nội dung tham khảo được quản trị tại Cài đặt → FAQ pháp lý. Mục "Đã xác
          nhận" do quản trị viên đánh dấu — mục chưa xác nhận chỉ mang tính tham khảo.
        </p>
      </header>
      {q.isPending && <Loading label="Đang tải FAQ..." />}
      {q.isError && (
        <div role="alert" className="flex items-center justify-between gap-3 text-sm">
          <p className="text-destructive">{getErrorMessage(q.error)}</p>
          <Button variant="outline" onClick={() => q.refetch()}>
            Thử lại
          </Button>
        </div>
      )}
      {q.data && !topics.length && <EmptyState title="Chưa cấu hình nội dung FAQ" />}
      {topics.map((t) => (
        <div key={t.code} className="mb-2 rounded-md border">
          <button
            className="flex w-full items-center gap-2 px-3 py-2 text-left font-medium"
            aria-expanded={!!open[t.code]}
            onClick={() => setOpen((o) => ({ ...o, [t.code]: !o[t.code] }))}
          >
            {open[t.code] ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
            {t.label}
            <span className="ml-auto text-xs font-normal text-muted-foreground">
              {t.items?.length ?? 0} mục
            </span>
          </button>
          {open[t.code] && (
            <div className="space-y-2 border-t px-3 py-3">
              {(t.items ?? []).map((it, i) => {
                const k = `${t.code}-${i}`;
                const expanded = !!open[k];
                return (
                  <div key={i} className="rounded-md border">
                    <button
                      className="flex w-full flex-wrap items-center gap-2 px-3 py-2 text-left text-sm font-medium"
                      aria-expanded={expanded}
                      onClick={() => setOpen((o) => ({ ...o, [k]: !o[k] }))}
                    >
                      {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      {it.q}
                      {!it.verified && (
                        <StatusBadge label="Chưa xác minh" tone="warn" />
                      )}
                    </button>
                    {expanded && (
                      <div className="space-y-1.5 border-t px-4 py-2.5">
                        <p className="whitespace-pre-line text-sm">{it.a}</p>
                        {it.cc && (
                          <p className="text-xs text-muted-foreground">Căn cứ: {it.cc}</p>
                        )}
                        {it.pm && (
                          <p className="text-xs text-muted-foreground">
                            Trong phần mềm: {it.pm}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              {!t.items?.length && (
                <p className="px-1 text-sm text-muted-foreground">Chủ đề chưa có nội dung.</p>
              )}
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
