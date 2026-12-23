import type { AuditLogEntry } from '@/api/models/auditLogEntry';

/** Giá trị đầy đủ sau khi bấm "Xem đủ" — chỉ giữ trong state của trang. */
export type RevealedMap = Record<string, AuditLogEntry>;

/**
 * Ghi nhớ một dòng đã xem đủ vào state cục bộ. Cố ý KHÔNG ghi vào
 * query cache hay localStorage: số giấy tờ đầy đủ không được lưu lại.
 */
export function rememberRevealed(
  map: RevealedMap,
  id: string,
  entry: AuditLogEntry,
): RevealedMap {
  return { ...map, [id]: entry };
}
