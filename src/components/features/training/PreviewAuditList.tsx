import { Button } from '@/components/ui/button';
import { AuditTimeline } from '@/components/features/admin/operations/audit/AuditTimeline';
import type { AuditLogEntry } from '@/api/models';
import type { Audit } from './preview-store';

/** Dòng nhật ký xem thử → đúng cấu trúc dòng nhật ký thật để dùng chung khung hiển thị. */
export function toAuditLogEntry(entry: Audit): AuditLogEntry {
  return {
    id: entry.id,
    at: entry.at,
    action: entry.action,
    entity_type: entry.entity,
    entity_id: entry.entityId,
    entity_label: entry.entityLabel,
    user_name: entry.user,
    role: entry.role,
    changes: entry.changes.map((change) => ({
      field: change.field,
      label: change.label,
      old: change.old,
      new: change.new,
    })),
    reason: entry.reason ?? null,
    source: entry.source,
    important: entry.important,
    batch_id: entry.batchId,
    reviewed_at: entry.reviewedAt ?? null,
    can_restore: entry.canRestore,
  };
}

/**
 * Nhật ký của bản xem thử: cùng cấu trúc dòng nhật ký thật (ô cũ → mới,
 * người, vai trò, giờ Việt Nam, lý do, nguồn, dấu quan trọng) và khôi phục
 * được bản ghi đã xoá.
 */
export function PreviewAuditList({
  entries,
  onRestore,
}: {
  entries: Audit[];
  onRestore?: (auditId: string) => void;
}) {
  return (
    <AuditTimeline
      entries={entries.map(toAuditLogEntry)}
      emptyTitle="Chưa có thay đổi nào được ghi nhận."
      renderEntryActions={
        onRestore
          ? (entry) =>
              entry.can_restore ? (
                <Button variant="outline" size="sm" onClick={() => onRestore(entry.id!)}>
                  Khôi phục
                </Button>
              ) : null
          : undefined
      }
    />
  );
}
