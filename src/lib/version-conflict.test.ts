import { afterEach, describe, expect, it } from 'vitest';
import { ifMatchHeader, parseIfMatch } from './if-match';
import {
  dismissVersionConflict,
  getVersionConflict,
  notifyVersionConflict,
  notifyVersionConflictReload,
  pendingVersionConflictCount,
  VERSION_CONFLICT_MESSAGE,
  versionConflictReloadEpoch,
} from './version-conflict';

afterEach(() => {
  while (pendingVersionConflictCount() > 0) dismissVersionConflict();
});

describe('version-conflict', () => {
  it('hiện thông báo xung đột kèm tên bản ghi', () => {
    notifyVersionConflict({ entityLabel: 'Học viên Nguyễn Văn A' });
    expect(getVersionConflict()?.message).toBe(VERSION_CONFLICT_MESSAGE);
    expect(getVersionConflict()?.entityLabel).toBe('Học viên Nguyễn Văn A');
  });

  it('nhiều xung đột cùng lúc: hiện lần lượt, không mất cái nào', () => {
    notifyVersionConflict({ entityLabel: 'A' });
    notifyVersionConflict({ entityLabel: 'B' });
    expect(getVersionConflict()?.entityLabel).toBe('A');
    dismissVersionConflict();
    expect(getVersionConflict()?.entityLabel).toBe('B');
    dismissVersionConflict();
    expect(getVersionConflict()).toBeNull();
  });

  it('đọc được bản ghi bị trùng từ header If-Match đã gửi', () => {
    const id = '0b8f1c1e-3d1a-4c59-9d2b-5a1f0c7e9a11';
    expect(parseIfMatch(ifMatchHeader('governance_tasks', id, 7)?.['If-Match']))
      .toEqual({ entity: 'governance_tasks', id });
    expect(parseIfMatch(undefined)).toBeNull();
    expect(parseIfMatch('"*"')).toBeNull();
  });

  it('chỉ đánh dấu tải lại cho đúng mục Cài đặt, còn xung đột không rõ bản ghi đánh dấu tất cả', () => {
    const previous = versionConflictReloadEpoch();
    const second = versionConflictReloadEpoch('settings', 'record-b', 'center.info');

    notifyVersionConflictReload('settings', 'record-a');
    expect(versionConflictReloadEpoch('settings', 'record-a', 'fees.schedule')).toBe(previous + 1);
    expect(versionConflictReloadEpoch('settings', 'record-b', 'center.info')).toBe(second);

    notifyVersionConflictReload('settings', undefined, 'fees.schedule');
    expect(versionConflictReloadEpoch('settings', 'record-a', 'fees.schedule')).toBe(previous + 2);
    expect(versionConflictReloadEpoch('settings', 'record-b', 'center.info')).toBe(second);

    notifyVersionConflictReload();
    expect(versionConflictReloadEpoch('settings', 'record-a', 'fees.schedule')).toBe(previous + 3);
    expect(versionConflictReloadEpoch('settings', 'record-b', 'center.info')).toBe(previous + 3);
  });
});
