import { describe, expect, it } from 'vitest';
import { ifMatchHeader, initialVersionGuard, versionGuardReducer } from './if-match';

describe('if-match', () => {
  it('tạo header từ (bảng, id, version)', () => {
    expect(ifMatchHeader('students', 'abc-123', 7)).toEqual({
      'If-Match': '"students:abc-123:7"',
    });
  });

  it('không có version thì không gửi header', () => {
    expect(ifMatchHeader('students', 'abc-123', undefined)).toBeUndefined();
    expect(ifMatchHeader('students', 'abc-123', null)).toBeUndefined();
    expect(ifMatchHeader('students', 'abc-123', Number.NaN)).toBeUndefined();
  });

  it('không có id cũng không gửi header', () => {
    expect(ifMatchHeader('students', undefined, 3)).toBeUndefined();
    expect(ifMatchHeader('students', '', 3)).toBeUndefined();
  });

  it('lưu hai lần liên tiếp: lần sau dùng version mới từ phản hồi', () => {
    let state = initialVersionGuard('e1', 7);
    // Danh sách tải ngầm đổi version 7 → 8: không được đổi khoá của lần lưu này.
    state = versionGuardReducer(state, { type: 'props', id: 'e1', version: 8 });
    expect(ifMatchHeader('enrollments', 'e1', state.version)).toEqual({
      'If-Match': '"enrollments:e1:7"',
    });
    // Lưu thành công, phản hồi trả version 8 → nhận.
    state = versionGuardReducer(state, { type: 'adopt', version: 8 });
    expect(ifMatchHeader('enrollments', 'e1', state.version)).toEqual({
      'If-Match': '"enrollments:e1:8"',
    });
  });

  it('xung đột → Tải lại → nhận version tươi rồi lưu được', () => {
    let state = initialVersionGuard('e1', 7);
    state = versionGuardReducer(state, { type: 'reload' });
    expect(state.waitingReload).toBe(true);
    // Dữ liệu tải lại về với version mới.
    state = versionGuardReducer(state, { type: 'props', id: 'e1', version: 9 });
    expect(state.version).toBe(9);
    expect(state.waitingReload).toBe(false);
    expect(ifMatchHeader('enrollments', 'e1', state.version)).toEqual({
      'If-Match': '"enrollments:e1:9"',
    });
  });

  it('giữ version vừa lưu khi props lần đầu nhận ID của bản tự tạo', () => {
    let state = initialVersionGuard();
    state = versionGuardReducer(state, { type: 'adopt', id: 'created', version: 3 });
    state = versionGuardReducer(state, { type: 'props', id: 'created', version: 2 });
    expect(state).toEqual({ id: 'created', version: 3, waitingReload: false });
    state = versionGuardReducer(state, { type: 'props' });
    expect(state).toEqual(initialVersionGuard());
  });

  it('dữ liệu tươi về TRƯỚC lúc báo Tải lại vẫn nhận được version mới', () => {
    let state = initialVersionGuard('e1', 7);
    state = versionGuardReducer(state, { type: 'props', id: 'e1', version: 9 });
    expect(state.version).toBe(7);
    state = versionGuardReducer(state, { type: 'reload', version: 9 });
    expect(state).toEqual({ id: 'e1', version: 9, waitingReload: false });
  });

  it('mở hồ sơ khác thì chụp lại version của hồ sơ đó', () => {
    let state = initialVersionGuard('e1', 7);
    state = versionGuardReducer(state, { type: 'props', id: 'e2', version: 3 });
    expect(state).toEqual({ id: 'e2', version: 3, waitingReload: false });
  });
});
