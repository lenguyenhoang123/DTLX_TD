import { afterEach, describe, expect, it } from 'vitest';
import {
  dismissVersionConflict,
  getVersionConflict,
  notifyVersionConflict,
  pendingVersionConflictCount,
  VERSION_CONFLICT_MESSAGE,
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
});
