import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { useVersionConflictReloadEpoch } from '@/lib/version-conflict';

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

export interface VersionGuardState {
  id?: string | null;
  version?: number | null;
  /** Đang chờ dữ liệu tải lại sau xung đột để nhận version mới. */
  waitingReload: boolean;
}

export type VersionGuardEvent =
  | { type: 'props'; id?: string | null; version?: number | null }
  | { type: 'adopt'; version?: number | null }
  | { type: 'reload'; version?: number | null };

export const initialVersionGuard = (id?: string | null, version?: number | null): VersionGuardState => ({
  id,
  version,
  waitingReload: false,
});

/**
 * Máy trạng thái giữ version cho If-Match:
 * - đổi hồ sơ → chụp version của hồ sơ mới;
 * - tải ngầm danh sách (props đổi) → KHÔNG đổi version đang khoá;
 * - lưu thành công → `adopt` version từ phản hồi;
 * - xung đột, người dùng bấm Tải lại → `reload`: dữ liệu tươi đã về thì nhận
 *   ngay version đó, chưa về thì chờ lần đổi props kế tiếp.
 */
export function versionGuardReducer(
  state: VersionGuardState,
  event: VersionGuardEvent,
): VersionGuardState {
  switch (event.type) {
    case 'props':
      if (event.id !== state.id) return initialVersionGuard(event.id, event.version);
      if (state.waitingReload && event.version !== undefined && event.version !== null)
        return { id: event.id, version: event.version, waitingReload: false };
      return state;
    case 'adopt':
      if (event.version === undefined || event.version === null) return state;
      return { ...state, version: event.version, waitingReload: false };
    case 'reload':
      if (event.version !== undefined && event.version !== null && event.version !== state.version)
        return { ...state, version: event.version, waitingReload: false };
      return { ...state, waitingReload: true };
    default:
      return state;
  }
}

export interface IfMatchState {
  /** Header gửi kèm request ghi. */
  header: Record<string, string> | undefined;
  /** Phiên bản đang dùng để khoá lạc quan. */
  version: number | null | undefined;
  /** Nhận phiên bản mới từ phản hồi sau khi lưu thành công. */
  adopt: (version?: number | null) => void;
  /** Chờ version mới (sau khi lưu hoặc sau khi bấm Tải lại ở hộp xung đột). */
  reload: () => void;
}

/**
 * Chụp version lúc MỞ biểu mẫu: các lần tải ngầm sau đó (danh sách tự làm
 * mới) không được đổi If-Match của lần lưu này. Chỉ nhận version mới khi
 * biểu mẫu chủ động `adopt()` hoặc sau khi người dùng bấm Tải lại ở hộp
 * báo xung đột (`reload()` chờ version tươi từ dữ liệu đã tải lại).
 *
 * Biểu mẫu giữ ô nhập riêng (react-hook-form, useState) PHẢI truyền
 * `onConflictReload` để đóng lại khi người dùng bấm Tải lại: nhận version mới
 * mà vẫn giữ ô nhập cũ sẽ ghi đè thay đổi của người khác.
 */
export function useIfMatchHeader(
  entity: string,
  id?: string | null,
  version?: number | null,
  onConflictReload?: () => void,
): IfMatchState {
  const [state, dispatch] = useReducer(
    versionGuardReducer,
    initialVersionGuard(id, version),
  );
  const reloadEpoch = useVersionConflictReloadEpoch();
  const lastEpoch = useRef(reloadEpoch);
  const latest = useRef({ id, version, onConflictReload });
  useEffect(() => {
    latest.current = { id, version, onConflictReload };
  });

  useEffect(() => {
    dispatch({ type: 'props', id, version });
  }, [id, version]);

  useEffect(() => {
    if (reloadEpoch === lastEpoch.current) return;
    lastEpoch.current = reloadEpoch;
    const now = latest.current;
    if (now.onConflictReload) {
      if (now.id) now.onConflictReload();
      return;
    }
    dispatch({ type: 'reload', version: now.version });
  }, [reloadEpoch]);

  const adopt = useCallback((next?: number | null) => {
    dispatch({ type: 'adopt', version: next });
  }, []);
  const reload = useCallback(() => {
    dispatch({ type: 'reload' });
  }, []);

  const header = useMemo(
    () => ifMatchHeader(entity, id, state.version),
    [entity, id, state.version],
  );
  return { header, version: state.version, adopt, reload };
}
