import { useSyncExternalStore } from 'react';

/**
 * Thông báo xung đột phiên bản (409 VERSION_CONFLICT): người khác vừa sửa
 * bản ghi. Không dùng chung với 409 CONFLICT cũ (trùng mã, trùng CCCD…).
 */

export const VERSION_CONFLICT_MESSAGE =
  'Dữ liệu vừa được người khác thay đổi. Vui lòng tải lại rồi sửa tiếp.';

export interface VersionConflictInfo {
  id: number;
  message: string;
  entityType?: string;
  entityId?: string;
  entityLabel?: string;
}

let sequence = 0;
const queue: VersionConflictInfo[] = [];
let current: VersionConflictInfo | null = null;
let snapshot: VersionConflictInfo | null = null;
const listeners = new Set<() => void>();

function publish() {
  snapshot = current;
  listeners.forEach((listener) => listener());
}

function showNext() {
  current = queue.shift() ?? null;
  publish();
}

export function notifyVersionConflict(
  details?: Partial<Omit<VersionConflictInfo, 'id' | 'message'>> & { message?: string },
): void {
  queue.push({
    id: ++sequence,
    message: details?.message || VERSION_CONFLICT_MESSAGE,
    entityType: details?.entityType,
    entityId: details?.entityId,
    entityLabel: details?.entityLabel,
  });
  if (!current) showNext();
}

/** Đóng thông báo đang hiện; thông báo kế tiếp (nếu có) hiện tiếp. */
export function dismissVersionConflict(): void {
  if (!current) return;
  showNext();
}

export function pendingVersionConflictCount(): number {
  return queue.length + (current ? 1 : 0);
}

export function subscribeVersionConflict(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getVersionConflict(): VersionConflictInfo | null {
  return snapshot;
}

export function useVersionConflict(): VersionConflictInfo | null {
  return useSyncExternalStore(subscribeVersionConflict, getVersionConflict, () => null);
}

let reloadEpoch = 0;
const reloadListeners = new Set<() => void>();

/**
 * Báo cho các biểu mẫu đang mở rằng người dùng đã bấm Tải lại ở hộp xung
 * đột: dữ liệu sẽ được tải lại, biểu mẫu chờ version mới thay vì giữ bản cũ.
 */
export function notifyVersionConflictReload(): void {
  reloadEpoch += 1;
  reloadListeners.forEach((listener) => listener());
}

export function subscribeVersionConflictReload(listener: () => void): () => void {
  reloadListeners.add(listener);
  return () => {
    reloadListeners.delete(listener);
  };
}

export function versionConflictReloadEpoch(): number {
  return reloadEpoch;
}

export function useVersionConflictReloadEpoch(): number {
  return useSyncExternalStore(
    subscribeVersionConflictReload,
    versionConflictReloadEpoch,
    () => 0,
  );
}
