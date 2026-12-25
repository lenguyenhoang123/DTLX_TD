import { useEffect, useState } from 'react';
import { useListRecordAuditLogs } from '@/api/endpoints/settings/settings';
import type { AuditLogEntry } from '@/api/models';
import { toApiError } from '@/lib/api-error';
import { AuditTimeline } from './AuditTimeline';

export type HistoryEntityType =
  | 'students'
  | 'enrollments'
  | 'instructors'
  | 'vehicles'
  | 'courses'
  | 'investors'
  | 'exam_sessions'
  | 'financial_transactions'
  | 'settings'
  | 'org_units'
  | 'resolutions'
  | 'governance_tasks';

/**
 * Tab Lịch sử của một hồ sơ. Chỉ gọi API khi tab được mở (`enabled`);
 * 403 hiện một dòng nhẹ thay vì làm vỡ hồ sơ.
 */
export function RecordHistoryTab({
  entityType,
  entityId,
  enabled = true,
}: {
  entityType: HistoryEntityType;
  entityId?: string;
  enabled?: boolean;
}) {
  const [page, setPage] = useState(1);
  const q = useListRecordAuditLogs(
    entityType,
    entityId ?? '',
    { page, per_page: 20 },
    { query: { enabled: enabled && !!entityId, retry: false, refetchOnMount: 'always' } },
  );
  const [rows, setRows] = useState<AuditLogEntry[]>(() => q.data?.data ?? []);
  useEffect(() => {
    setPage(1);
    setRows([]);
  }, [entityType, entityId]);
  useEffect(() => {
    const data = q.data?.data;
    if (!data) return;
    // Tải lại cùng trang không được nhân đôi dòng đã có.
    setRows((prev) => {
      if (page === 1) return data;
      const seen = new Set(prev.map((row) => row.id));
      return [...prev, ...data.filter((row) => !seen.has(row.id))];
    });
  }, [q.data, page]);
  const forbidden = q.isError && toApiError(q.error).status === 403;
  if (forbidden)
    return (
      <p className="rounded-md border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
        Bạn chưa được cấp quyền xem lịch sử của hồ sơ này.
      </p>
    );
  if (!entityId) return null;
  const totalPages = q.data?.meta?.total_pages ?? 1;
  return (
    <AuditTimeline
      entries={rows}
      isPending={q.isPending || (q.isFetching && page === 1)}
      isError={q.isError}
      error={q.error}
      onRetry={() => void q.refetch()}
      hasMore={page < totalPages}
      onLoadMore={() => setPage((value) => value + 1)}
      loadingMore={q.isFetching && page > 1}
      emptyTitle="Hồ sơ này chưa có thay đổi nào được ghi nhận"
    />
  );
}
