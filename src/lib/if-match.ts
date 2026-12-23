import { useState } from 'react';

/**
 * If-Match cho các biểu mẫu SỬA: "<bảng>:<uuid>:<version>" theo hợp đồng với
 * BE. Không có version thì không gửi header (BE bỏ qua kiểm tra).
 */
export function ifMatchHeader(
  entity: string,
  id?: string | null,
  version?: number | null,
): Record<string, string> | undefined {
  if (!entity || !id || version === undefined || version === null) return undefined;
  if (!Number.isFinite(version)) return undefined;
  return { 'If-Match': `"${entity}:${id}:${version}"` };
}

/**
 * Chụp version lúc MỞ biểu mẫu: các lần tải ngầm sau đó (danh sách tự làm
 * mới) không được đổi If-Match của lần lưu này.
 */
export function useIfMatchHeader(
  entity: string,
  id?: string | null,
  version?: number | null,
): Record<string, string> | undefined {
  const [header] = useState(() => ifMatchHeader(entity, id, version));
  return header;
}
