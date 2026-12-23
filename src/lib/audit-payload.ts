import { AUDIT_FIELD_NAMES, AUDIT_SETTING_NAMES } from '@/lib/audit-names';
import { formatAuditValue } from '@/lib/audit-labels';
import { entryChanges } from '@/lib/audit-timeline';
import type { AuditLogEntry } from '@/api/models';

/**
 * Đổi payload kỹ thuật của dòng nhật ký thành danh sách nhãn tiếng Việt và giá
 * trị đã dịch. Chỉ hiện ô có nhãn; không bao giờ in JSON, khoá hay đường dẫn
 * tệp. Sự kiện cài đặt ({key, value}) dùng tên mục cài đặt thay cho mã khoá.
 */

const HIDDEN_PAYLOAD_KEY = /token|secret|password|passphrase|file|path|url|authorization|cookie|hash|credential|(?:^|[._])key(?:$|[._])|key$/i;
const IDENTITY_PAYLOAD_KEY = /cccd|phone|identitynumber|idnumber|dienthoai|passport/i;
/**
 * Chữ tự do cần che. Chỉ bắt đúng loại dữ liệu riêng tư: không được che nhầm
 * ngày (23/12/2026), số tiền (1.500.000.000 đ), số quyết định (12/QĐ-TT).
 */
const PRIVATE_TEXTS = [
  // SĐT và CCCD: bắt đầu bằng 0 hoặc +84/84, đủ 9–12 chữ số, có thể cách nhau.
  /(?<![\d.,/-])(?:\+?84|0)(?:[ .-]?\d){8,11}(?!\d)/,
  /https?:\/\//i,
  // Đường dẫn tệp: ổ đĩa Windows, đường dẫn từ gốc, hoặc thư mục/tệp.đuôi.
  /(?:^|\s)[a-z]:[\\/]/i,
  /(?:^|\s)[\\/][\w.-]+[\\/]?/,
  /[\w-]+[\\/][\w.\\/-]*\.(?:pdf|jpe?g|png|webp|heic|docx?|xlsx?|csv|zip|json)\b/i,
  // Khoá, token, mật khẩu kèm giá trị; chuỗi mã dài liền mạch; JSON.
  /\bbearer\s+\S+|\b(?:token|secret|password|api[_ -]?key)\s*[:=]\s*\S+/i,
  /^[\w-]{24,}(?:\.[\w-]+)*$/,
  /^[[{]/,
];

export function auditDisplayText(value?: string | null): string {
  if (!value) return '';
  const text = value.trim();
  return PRIVATE_TEXTS.some((pattern) => pattern.test(text)) ? '(đã che)' : value;
}

export function isHiddenAuditField(field: string): boolean {
  return field.split('.').some((part) => HIDDEN_PAYLOAD_KEY.test(part));
}

export function isIdentityAuditField(field: string): boolean {
  return IDENTITY_PAYLOAD_KEY.test(field.replace(/[_-]/g, ''));
}
const LICENSE_KEY_RE = /^(?:a|a1|b|b1|b2|c|c1|d|d1|d2|e|f|be|c1e|ce|d1e|d2e|de)$/i;

export interface AuditPayloadRow {
  label: string;
  value: string;
}

function payloadChildLabel(key: string, prefix: string): string | undefined {
  const known = Object.hasOwn(AUDIT_FIELD_NAMES, key) ? AUDIT_FIELD_NAMES[key]
    : Object.hasOwn(AUDIT_SETTING_NAMES, key) ? AUDIT_SETTING_NAMES[key] : undefined;
  if (known) return known;
  // Hệ số lưu lượng lưu theo hạng GPLX: coefficients.b → Hạng B.
  if (prefix.endsWith('coefficients') && LICENSE_KEY_RE.test(key)) {
    return `Hạng ${key.toUpperCase()}`;
  }
  return undefined;
}

export function auditPayloadRows(payload: unknown): AuditPayloadRow[] {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return [];
  const rows: AuditPayloadRow[] = [];
  const push = (label: string | undefined, field: string, value: unknown) => {
    if (!label || value === null || value === undefined || value === '') return;
    if (isIdentityAuditField(field)) {
      rows.push({ label, value: '(đã che)' });
      return;
    }
    // Chỉ định dạng giá trị đơn. Bộ định dạng chung có thể lấy tên tự do từ mảng hoặc đối tượng.
    const formatted = typeof value === 'object'
      ? `${Object.keys(value).length} mục`
      : formatAuditValue(field, typeof value === 'string' ? auditDisplayText(value) : value);
    if (!formatted || formatted === '—') return;
    rows.push({ label, value: auditDisplayText(formatted) });
  };
  const visit = (value: Record<string, unknown>, prefix: string) => {
    for (const [key, next] of Object.entries(value)) {
      if (isHiddenAuditField(key)) continue;
      const field = prefix ? `${prefix}.${key}` : key;
      const label = payloadChildLabel(key, prefix);
      if (!label) continue;
      if (next && typeof next === 'object' && !Array.isArray(next)) {
        const before = rows.length;
        visit(next as Record<string, unknown>, field);
        if (rows.length === before) push(label, field, next);
      } else {
        push(label, field, next);
      }
    }
  };
  const record = payload as Record<string, unknown>;
  const settingKey = typeof record.key === 'string' ? record.key : '';
  if (settingKey && 'value' in record) {
    if (!Object.hasOwn(AUDIT_SETTING_NAMES, settingKey)) return rows;
    const label = AUDIT_SETTING_NAMES[settingKey];
    const before = rows.length;
    if (record.value && typeof record.value === 'object' && !Array.isArray(record.value)) {
      visit(record.value as Record<string, unknown>, settingKey);
    }
    if (rows.length === before) push(label, settingKey, record.value);
    return rows;
  }
  visit(record, '');
  return rows;
}

/** `reveal`: người có quyền đã bấm "Xem đủ", máy chủ trả bản đầy đủ và có ghi nhật ký. */
export function visibleChanges(entry?: AuditLogEntry | null, reveal = false) {
  const rows = entryChanges(entry, reveal).filter((row) => !isHiddenAuditField(row.field));
  if (reveal) return rows;
  return rows.map((row) => {
    const identity = isIdentityAuditField(row.field);
    return {
      ...row,
      label: auditDisplayText(row.label),
      old: identity && row.old !== '—' ? '(đã che)' : auditDisplayText(row.old),
      new: identity && row.new !== '—' ? '(đã che)' : auditDisplayText(row.new),
    };
  });
}
