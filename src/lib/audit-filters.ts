import type { ListAuditLogsParams } from '@/api/models/listAuditLogsParams';

/**
 * Bộ lọc trang Nhật ký nằm trên URL: đọc/ghi thuần để test được
 * "lọc ↔ URL ↔ tham số API".
 */
export type AuditFilterValues = {
  entity_type?: string;
  action?: string;
  actor_id?: string;
  role?: string;
  source?: string;
  important?: string;
  reviewed?: string;
  kind?: string;
  from?: string;
  to?: string;
};

export const AUDIT_FILTER_KEYS = [
  'entity_type',
  'action',
  'actor_id',
  'role',
  'source',
  'important',
  'reviewed',
  'kind',
  'from',
  'to',
] as const;

export type AuditFilterKey = (typeof AUDIT_FILTER_KEYS)[number];

/** Đọc bộ lọc từ chuỗi truy vấn; bỏ tham số rỗng. */
export function auditFiltersFromSearch(search: string): AuditFilterValues {
  const params = new URLSearchParams(search);
  const out: AuditFilterValues = {};
  for (const key of AUDIT_FILTER_KEYS) {
    const value = params.get(key)?.trim();
    if (value) out[key] = value;
  }
  return out;
}

/** Ghi bộ lọc (và trang/tìm kiếm) ra chuỗi truy vấn ổn định. */
export function auditSearchString(
  filters: AuditFilterValues,
  options?: { search?: string; page?: number; perPage?: number },
): string {
  const params = new URLSearchParams();
  for (const key of AUDIT_FILTER_KEYS) {
    const value = filters[key];
    if (value) params.set(key, value);
  }
  const search = options?.search?.trim();
  if (search) params.set('search', search);
  if (options?.page && options.page > 1) params.set('page', String(options.page));
  if (options?.perPage && options.perPage !== 20)
    params.set('per_page', String(options.perPage));
  return params.toString();
}

function booleanParam(value?: string): boolean | undefined {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return undefined;
}

/** Bộ lọc trên URL → tham số gửi API danh sách/xuất Excel. */
export function auditApiParams(
  filters: AuditFilterValues,
  options?: { search?: string; page?: number; perPage?: number; sort?: string; order?: 'asc' | 'desc' },
): ListAuditLogsParams {
  return {
    page: options?.page,
    per_page: options?.perPage,
    search: options?.search?.trim() || undefined,
    sort: options?.sort,
    order: options?.order,
    entity_type: filters.entity_type,
    action: filters.action,
    actor_id: filters.actor_id,
    role: filters.role,
    source: filters.source as ListAuditLogsParams['source'],
    important: booleanParam(filters.important),
    reviewed: booleanParam(filters.reviewed),
    kind: filters.kind as ListAuditLogsParams['kind'],
    from: filters.from,
    to: filters.to,
  };
}

/** Số ô lọc đang bật (để hiện nhãn "Bộ lọc (n)"). */
export function auditFilterCount(filters: AuditFilterValues): number {
  return AUDIT_FILTER_KEYS.filter((key) => Boolean(filters[key])).length;
}
