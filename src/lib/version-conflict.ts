import { useSyncExternalStore } from 'react';
import type { SettingKey } from '@/api/models/settingKey';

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
  settingKey?: SettingKey;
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
    settingKey: details?.settingKey,
  });
  if (!current) showNext();
}

/** Đóng thông báo đang hiện; thông báo kế tiếp (nếu có) hiện tiếp. */
export function dismissVersionConflict(id?: number): void {
  if (!current || (id !== undefined && current.id !== id)) return;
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

let lastReloadEpoch = 0;
let broadcastReloadEpoch = 0;
const targetedReloadEpochs = new Map<string, number>();
const reloadListeners = new Set<() => void>();

/**
 * Báo cho biểu mẫu sau khi Tải lại thành công. Key cũng nhận diện mục Cài đặt
 * đang mở ở chế độ tạo mới, khi biểu mẫu chưa biết ID của bản ghi.
 */
export function notifyVersionConflictReload(
  entityType?: string,
  entityId?: string,
  settingKey?: SettingKey,
): void {
  const epoch = ++lastReloadEpoch;
  if (entityType && entityId) {
    targetedReloadEpochs.set(`${entityType}:${entityId}`, epoch);
  }
  if (settingKey) targetedReloadEpochs.set(`setting:${settingKey}`, epoch);
  if (!settingKey && (!entityType || !entityId)) {
    broadcastReloadEpoch = epoch;
  }
  reloadListeners.forEach((listener) => listener());
}

export function subscribeVersionConflictReload(listener: () => void): () => void {
  reloadListeners.add(listener);
  return () => {
    reloadListeners.delete(listener);
  };
}

export function versionConflictReloadEpoch(
  entityType?: string,
  entityId?: string,
  settingKey?: SettingKey,
): number {
  if (!entityType && !entityId && !settingKey) return lastReloadEpoch;
  return Math.max(
    broadcastReloadEpoch,
    targetedReloadEpochs.get(`${entityType}:${entityId}`) ?? 0,
    settingKey ? targetedReloadEpochs.get(`setting:${settingKey}`) ?? 0 : 0,
  );
}

export function useVersionConflictReloadEpoch(
  entityType?: string,
  entityId?: string,
  settingKey?: SettingKey,
): number {
  return useSyncExternalStore(
    subscribeVersionConflictReload,
    () => versionConflictReloadEpoch(entityType, entityId, settingKey),
    () => 0,
  );
}
