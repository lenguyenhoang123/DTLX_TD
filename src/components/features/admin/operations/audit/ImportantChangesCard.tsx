import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { BellRing } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/stores/auth';
import { queryClient } from '@/lib/query-client';
import {
  useListImportantAuditLogs,
  useReviewAuditLogs,
} from '@/api/endpoints/settings/settings';
import { getErrorMessage } from '@/utils/error';
import {
  entryChanges,
  entryHeadline,
  entryMeta,
  changeSentence,
} from '@/lib/audit-timeline';

/**
 * Khối "Thay đổi quan trọng gần đây" cho Hiệu trưởng và Phòng Đào tạo.
 * Không hiện khi người xem không có quyền xem lịch sử thay đổi.
 */
export function ImportantChangesCard({
  path = (page) => `/${page}`,
  className,
}: {
  path?: (page: string) => string;
  className?: string;
}) {
  const permissions = useAuthStore((s) => s.permissions);
  if (!permissions.has('audit:read')) return null;
  return <ImportantChangesBody path={path} className={className} />;
}

function ImportantChangesBody({
  path,
  className,
}: {
  path: (page: string) => string;
  className?: string;
}) {
  const q = useListImportantAuditLogs({ limit: 5 }, { query: { retry: false } });
  const review = useReviewAuditLogs();
  const items = q.data?.data?.items ?? [];
  const total = q.data?.data?.total_unreviewed ?? 0;
  const auditLink = path('audit') + '?important=true&reviewed=false';
  const markRead = async () => {
    const ids = items.flatMap((item) => (item.id ? [item.id] : []));
    if (!ids.length) return;
    try {
      await review.mutateAsync({ data: { ids } });
      toast.success('Đã đánh dấu đã xem');
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/audit-logs'] });
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };
  return (
    <section
      className={
        'space-y-2 rounded-lg border border-border bg-card p-4 ' + (className ?? '')
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BellRing size={16} aria-hidden="true" />
          <h2 className="font-semibold">Thay đổi quan trọng gần đây</h2>
          <span className="ops-status muted">{total} chưa xem</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!items.length || review.isPending}
            loading={review.isPending}
            onClick={() => void markRead()}
          >
            Đã xem
          </Button>
          <Button variant="soft" size="sm" asChild>
            <Link to={auditLink}>Mở Nhật ký</Link>
          </Button>
        </div>
      </div>
      {q.isPending ? (
        <p className="text-sm text-muted-foreground">Đang tải thay đổi quan trọng...</p>
      ) : q.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {getErrorMessage(q.error)}
        </p>
      ) : items.length ? (
        <ul className="space-y-2">
          {items.map((entry) => {
            const changes = entryChanges(entry).slice(0, 2).map(changeSentence);
            return (
              <li key={entry.id ?? entryHeadline(entry)} className="border-b border-border/70 pb-2 text-sm last:border-none last:pb-0">
                <p className="font-medium">{entryHeadline(entry)}</p>
                <p className="text-xs text-muted-foreground">{entryMeta(entry)}</p>
                {changes.length > 0 && (
                  <p className="mt-0.5">{changes.join(' · ')}</p>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Không còn thay đổi quan trọng nào chưa xem.</p>
      )}
    </section>
  );
}
