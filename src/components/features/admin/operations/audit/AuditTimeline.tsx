import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { StatusBadge } from '@/components/features/admin/common';
import { getErrorMessage } from '@/utils/error';
import type { AuditLogEntry } from '@/api/models';
import {
  entryHeadline,
  entryLines,
  entryMeta,
  entrySource,
  timelineGroups,
} from '@/lib/audit-timeline';

/**
 * Dòng thời gian dùng chung cho tab Lịch sử của hồ sơ và trang Nhật ký:
 * mỗi mốc một lần lưu, các ô thay đổi nằm dưới mốc đó.
 */
export function AuditTimeline({
  entries,
  isPending = false,
  isError = false,
  error,
  onRetry,
  hasMore = false,
  onLoadMore,
  loadingMore = false,
  emptyTitle = 'Chưa có thay đổi nào được ghi nhận',
  renderEntryActions,
  compact = false,
}: {
  entries?: AuditLogEntry[];
  isPending?: boolean;
  isError?: boolean;
  error?: unknown;
  onRetry?: () => void;
  hasMore?: boolean;
  onLoadMore?: () => void;
  loadingMore?: boolean;
  emptyTitle?: string;
  renderEntryActions?: (entry: AuditLogEntry) => ReactNode;
  compact?: boolean;
}) {
  const rows = entries ?? [];
  if (isPending && !rows.length) return <Loading label="Đang tải lịch sử..." />;
  if (isError && !rows.length)
    return (
      <div role="alert" className="space-y-2 rounded-md border p-4 text-sm">
        <p className="text-destructive">{getErrorMessage(error)}</p>
        {onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry}>
            Thử lại
          </Button>
        )}
      </div>
    );
  if (!rows.length) return <EmptyState title={emptyTitle} />;
  return (
    <div className="space-y-3">
      <ol className="space-y-3">
        {timelineGroups(rows).map((group) => {
          const first = group.entries[0];
          const source = entrySource(first);
          const lines = group.entries.flatMap((entry) => entryLines(entry));
          return (
            <li
              key={group.key}
              className={
                'rounded-md border border-border bg-card ' + (compact ? 'p-2.5' : 'p-3.5')
              }
            >
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold">{entryHeadline(first)}</p>
                {first.important && <StatusBadge label="Quan trọng" tone="warn" />}
                {source && <StatusBadge label={source} tone="muted" />}
                {first.reviewed_at && <StatusBadge label="Đã xem" tone="good" />}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">{entryMeta(first)}</p>
              {lines.length > 0 && (
                <ul className="mt-2 space-y-1 text-sm">
                  {lines.map((line, index) => (
                    <li key={index} className="flex gap-1.5">
                      <span aria-hidden="true" className="text-muted-foreground">
                        •
                      </span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              )}
              {renderEntryActions && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {group.entries.map((entry) =>
                    entry.id ? <span key={entry.id}>{renderEntryActions(entry)}</span> : null,
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {hasMore && onLoadMore && (
        <div className="flex justify-center">
          <Button variant="outline" size="sm" loading={loadingMore} onClick={onLoadMore}>
            Tải thêm
          </Button>
        </div>
      )}
    </div>
  );
}
