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

/** Bản ghi nằm trong header If-Match đã gửi: "<bảng>:<uuid>:<version>". */
export function parseIfMatch(header: unknown): { entity: string; id: string } | null {
  const match = typeof header === 'string' ? /^"([a-z_]+):([0-9a-f-]{36}):\d+"$/i.exec(header) : null;
  return match && { entity: match[1], id: match[2] };
}

export interface VersionGuardState {
  id?: string | null;
  /** ID trả về sau khi tạo, trong khi props của biểu mẫu chưa có ID. */
  adoptedId?: string;
  version?: number | null;
  /** Đang chờ dữ liệu tải lại sau xung đột để nhận version mới. */
  waitingReload: boolean;
}

export type VersionGuardEvent =
  | { type: 'props'; id?: string | null; version?: number | null }
  | { type: 'adopt'; id?: string | null; version?: number | null }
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
      if (event.id !== state.id) {
        const version = event.id && event.id === state.adoptedId ? state.version : event.version;
        return initialVersionGuard(event.id, version);
      }
      if (state.waitingReload && event.version !== undefined && event.version !== null)
        return { ...state, version: event.version, waitingReload: false };
      return state;
    case 'adopt':
      if (event.version === undefined || event.version === null) return state;
      return {
        ...state,
        ...(event.id && event.id !== state.id ? { adoptedId: event.id } : {}),
        version: event.version,
        waitingReload: false,
      };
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
  adopt: (version?: number | null, id?: string | null) => void;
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
  const activeId = id === state.id ? state.adoptedId ?? id : id;
  const activeVersion = id === state.id || (id && id === state.adoptedId) ? state.version : version;
  const reloadEpoch = useVersionConflictReloadEpoch(entity, activeId ?? undefined);
  const lastReload = useRef({ entity, id: activeId, epoch: reloadEpoch });

  useEffect(() => {
    dispatch({ type: 'props', id, version });
  }, [id, version]);

  useEffect(() => {
    const previous = lastReload.current;
    lastReload.current = { entity, id: activeId, epoch: reloadEpoch };
    if (previous.entity !== entity || previous.id !== activeId || previous.epoch === reloadEpoch) return;
    if (onConflictReload) {
      if (activeId) onConflictReload();
      return;
    }
    dispatch({ type: 'reload', version });
  }, [entity, activeId, reloadEpoch, version, onConflictReload]);

  const adopt = useCallback((next?: number | null, nextId?: string | null) => {
    dispatch({ type: 'adopt', version: next, id: nextId });
  }, []);
  const reload = useCallback(() => {
    dispatch({ type: 'reload' });
  }, []);

  const header = useMemo(
    () => ifMatchHeader(entity, activeId, activeVersion),
    [entity, activeId, activeVersion],
  );
  return { header, version: activeVersion, adopt, reload };
}
