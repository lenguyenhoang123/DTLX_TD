import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Loading, EmptyState } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import {
  getLegalTimelineQueryKey,
  useLegalFaq,
  useLegalTimeline,
} from '@/api/endpoints/health/health';
import {
  getDocument,
  useUpdateDocument,
} from '@/api/endpoints/documents/documents';
import type { LegalTimeline200DataItemsItem } from '@/api/models';
import { queryClient } from '@/lib/query-client';
import { hasPermission } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { fmtDateTime } from '@/components/features/admin/format';
import { openDownload } from '@/components/features/admin/documents/document-helpers';
import { StatusBadge } from '@/components/features/admin/common';
import { panel } from '@/components/features/admin/settings/settings-meta';

const DAY_MS = 86_400_000;

function ddmmyyyy(date: string): string {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return date;
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

/** Timeline tổng hợp các mốc chuẩn bị trích từ văn bản quy định
 * trong scope (GET /documents/legal-timeline — CN-I05). */
export function LegalTimelinePanel() {
  const q = useLegalTimeline();
  const items = q.data?.data?.items ?? [];
  const update = useUpdateDocument();
  const canReady = hasPermission(useAuthStore((s) => s.permissions), 'legal:ready');
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);

  const toggle = async (it: LegalTimeline200DataItemsItem, key: string) => {
    if (!it.document_id || pendingKey) return;
    setPendingKey(key);
    try {
      const res = await getDocument(it.document_id);
      const milestones = (res.data?.meta?.milestones ?? []).map((m) =>
        m.date === it.date && m.label === it.label ? { ...m, ready: !it.ready } : m,
      );
      await update.mutateAsync({
        id: it.document_id,
        data: { meta: { milestones } },
      });
      void queryClient.invalidateQueries({ queryKey: getLegalTimelineQueryKey() });
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setPendingKey(null);
    }
  };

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
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50 text-left text-xs text-muted-foreground">
                <th className="whitespace-nowrap px-3 py-2 font-medium">Ngày</th>
                <th className="px-3 py-2 font-medium">Nội dung, căn cứ</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {items.map((it, i) => {
                const key = `${it.document_id}-${i}`;
                const past = !it.date || it.date <= today;
                const daysLeft = past
                  ? 0
                  : Math.ceil((new Date(it.date).getTime() - new Date(today).getTime()) / DAY_MS);
                return (
                  <tr key={key} className="border-t align-top odd:bg-muted/30">
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <p className="font-semibold tabular-nums">
                        {it.date ? ddmmyyyy(it.date) : '—'}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {past ? 'đã áp dụng' : `còn ${daysLeft} ngày`}
                      </p>
                    </td>
                    <td className="px-3 py-2.5">
                      <p>{it.label}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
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
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      {past ? (
                        <StatusBadge label="Hiệu lực" tone="good" />
                      ) : (
                        <label
                          className="inline-flex items-center gap-1.5 text-xs font-medium"
                          title={
                            canReady
                              ? undefined
                              : 'Cần quyền cập nhật trạng thái sẵn sàng'
                          }
                        >
                          <input
                            type="checkbox"
                            checked={!!it.ready}
                            disabled={!canReady || pendingKey === key}
                            onChange={() => toggle(it, key)}
                          />
                          Trung tâm đã sẵn sàng
                        </label>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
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
