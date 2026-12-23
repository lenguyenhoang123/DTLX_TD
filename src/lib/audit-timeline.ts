import type { AuditLogEntry } from '@/api/models/auditLogEntry';
import type { AuditLogChange } from '@/api/models/auditLogChange';
import { ACCOUNT_ACTIONS } from './audit-names';
import {
  actionLabel,
  auditChangeLine,
  fieldLabel,
  flattenAuditChanges,
  formatAuditValue,
  formatVietnamDateTime,
  MASKED_VALUE,
  roleLabel,
  settingLabel,
  sourceLabel,
  tableLabel,
  type AuditChangeRow,
} from './audit-labels';

/**
 * Dựng câu cho dòng thời gian Lịch sử / Nhật ký từ dòng audit của BE:
 * "Ngày khám sức khoẻ: 24/08/2026 → 10/12/2026 · Nguyễn Văn A, Bộ phận hồ sơ
 * · 14:20 22/12/2026 · Lý do: nộp giấy khám mới".
 */

export interface TimelineGroup {
  key: string;
  entries: AuditLogEntry[];
}

/** Thời điểm của dòng: ưu tiên `at` mới, rơi về `created_at` cũ. */
export function entryTime(entry?: AuditLogEntry | null): string | undefined {
  return entry?.at ?? entry?.created_at ?? undefined;
}

/** Tên người thao tác: ưu tiên trường mới, rơi về trường cũ. */
export function entryActor(entry?: AuditLogEntry | null): string {
  return (entry?.user_name ?? entry?.actor_name ?? '').trim();
}

/** Đăng nhập, đăng xuất…: chỉ liên quan tài khoản của chính người làm. */
export function isAccountEntry(entry?: AuditLogEntry | null): boolean {
  return !entry?.entity_type && ACCOUNT_ACTIONS.has((entry?.action ?? '').toUpperCase());
}

const NAME_KEYS = ['plate_number', 'full_name', 'name', 'title', 'label', 'username', 'code', 'number'];

/** Loại và tên bản ghi bị tác động; không biết tên thì để trống. */
export function entryTarget(entry?: AuditLogEntry | null): { type: string; name: string } {
  if (isAccountEntry(entry)) return { type: 'Tài khoản', name: entryActor(entry) };
  const type = tableLabel(entry?.entity_type);
  const label = (entry?.entity_label ?? '').trim();
  const payload = (entry?.payload ?? {}) as Record<string, unknown>;
  const text = (key: string) => {
    const value = payload[key];
    return typeof value === 'string' ? value.trim() : '';
  };
  if (entry?.entity_type === 'settings') return { type, name: settingLabel(label || text('key')) };
  if (label) return { type, name: label };
  const named = NAME_KEYS.map(text).find(Boolean);
  return { type, name: named || roleLabel(text('role_code')) };
}

/** Nhãn bản ghi bị tác động: "Học viên: Nguyễn Văn A". */
export function entryRecord(entry?: AuditLogEntry | null): string {
  const { type, name } = entryTarget(entry);
  return name ? `${type}: ${name}` : type;
}

/** Ô kỹ thuật, người xem không cần thấy. */
const HIDDEN_FIELDS = new Set(['id', 'version']);

/**
 * Từng ô thay đổi thành câu "Nhãn: cũ → mới". Ưu tiên old_label/new_label do
 * BE trả (đã là tiếng Việt), thiếu thì tự định dạng từ field/old/new. Ô chứa
 * nhiều mục con (cài đặt, tiến độ) chỉ nêu các mục thật sự đổi.
 */
export function entryChanges(entry?: AuditLogEntry | null, reveal = false): AuditChangeRow[] {
  // Bản xem thử kèm sẵn nhãn của phân hệ; API thật chỉ trả mã ô.
  return (entry?.changes ?? []).flatMap((change: AuditLogChange & { label?: string }) => {
    const field = change.field ?? '';
    if (HIDDEN_FIELDS.has(field)) return [];
    const label = change.label?.trim();
    if (!label && !change.old_label && !change.new_label) return flattenAuditChanges([change], reveal);
    return [
      {
        field,
        label: label || fieldLabel(field),
        old: change.old_label ?? formatAuditValue(field, change.old, reveal),
        new: change.new_label ?? formatAuditValue(field, change.new, reveal),
      },
    ];
  });
}

/** Có ô bị máy chủ che mà bấm "Xem đủ" sẽ hiện ra (mật khẩu thì không bao giờ). */
export function hasMaskedChange(entry?: AuditLogEntry | null): boolean {
  return (entry?.changes ?? []).some(
    (change) =>
      change.field !== 'password_hash' &&
      JSON.stringify([change.old, change.new, change.old_label, change.new_label]).includes(
        MASKED_VALUE,
      ),
  );
}

/** Câu của một ô: "Ngày khám sức khoẻ: 24/08/2026 → 10/12/2026". */
export const changeSentence = auditChangeLine;

/** Câu tóm tắt hành động khi không có ô thay đổi (thêm/xoá/khôi phục…). */
export function entryActionLine(entry?: AuditLogEntry | null): string | undefined {
  const action = (entry?.action ?? '').toUpperCase();
  if (action === 'DELETE') return `Đã xoá · ${entryRecord(entry)}`;
  if (action === 'RESTORE') return `Đã khôi phục · ${entryRecord(entry)}`;
  if (action === 'CREATE') return `Đã thêm · ${entryRecord(entry)}`;
  return undefined;
}

/** "Nguyễn Văn A, Bộ phận hồ sơ · 14:20 22/12/2026 · Lý do: …" */
export function entryMeta(entry?: AuditLogEntry | null): string {
  const actor = entryActor(entry);
  const role = roleLabel(entry?.role);
  const who = [actor, role].filter(Boolean).join(', ');
  const parts = [who, formatVietnamDateTime(entryTime(entry))].filter(Boolean);
  const reason = (entry?.reason ?? '').trim();
  if (reason) parts.push(`Lý do: ${reason}`);
  return parts.join(' · ');
}

/** Câu đầu của một mốc: "Sửa · Học viên: Nguyễn Văn A". */
export function entryHeadline(entry?: AuditLogEntry | null): string {
  return `${actionLabel(entry?.action)} · ${entryRecord(entry)}`;
}

/** Nguồn thay đổi đã dịch; không có thì bỏ trống. */
export function entrySource(entry?: AuditLogEntry | null): string {
  if (isAccountEntry(entry)) return '';
  return sourceLabel(entry?.source);
}

/** Một lần lưu nhiều ô: gom các dòng cùng batch_id dưới một mốc. */
export function timelineGroups(entries?: AuditLogEntry[] | null): TimelineGroup[] {
  const groups: TimelineGroup[] = [];
  const byKey = new Map<string, TimelineGroup>();
  for (const entry of entries ?? []) {
    const key = entry.batch_id?.trim() || entry.id || `row-${groups.length}`;
    const found = byKey.get(key);
    if (found) {
      found.entries.push(entry);
      continue;
    }
    const group = { key, entries: [entry] };
    byKey.set(key, group);
    groups.push(group);
  }
  return groups;
}

/** Toàn bộ câu thay đổi của một mốc, theo đúng thứ tự BE trả. */
export function groupSentences(group: TimelineGroup): string[] {
  const lines: string[] = [];
  for (const entry of group.entries) {
    const changes = entryChanges(entry);
    if (changes.length) lines.push(...changes.map(changeSentence));
    else {
      const action = entryActionLine(entry);
      if (action) lines.push(action);
    }
  }
  return lines;
}

/** Dòng phụ của mốc: người, vai trò, giờ Việt Nam, lý do của dòng đầu. */
export function groupMeta(group: TimelineGroup): string {
  return entryMeta(group.entries[0]);
}

/**
 * Mỗi ô thay đổi một câu đúng mẫu:
 * "Ngày khám sức khoẻ: 24/08/2026 → 10/12/2026 · Nguyễn Văn A, Bộ phận hồ sơ
 * · 14:20 22/12/2026 · Lý do: nộp giấy khám mới".
 */
export function entryLines(entry: AuditLogEntry): string[] {
  const meta = entryMeta(entry);
  const rows = entryChanges(entry);
  const lines = rows.length
    ? rows.map((row) => changeSentence(row))
    : [entryActionLine(entry) ?? actionLabel(entry.action)];
  return lines.map((line) => (meta ? `${line} · ${meta}` : line));
}
