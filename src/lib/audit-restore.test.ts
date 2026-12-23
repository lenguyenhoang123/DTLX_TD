import { describe, expect, it } from 'vitest';
import { ApiError } from './api-error';
import { performRestore, restoreErrorMessage } from './audit-restore';

describe('audit-restore', () => {
  it('khôi phục thành công', async () => {
    let called = 0;
    await expect(
      performRestore(async () => {
        called += 1;
      }),
    ).resolves.toEqual({ ok: true });
    expect(called).toBe(1);
  });

  it('409 giữ nguyên câu tiếng Việt của máy chủ', async () => {
    const conflict = new ApiError({
      status: 409,
      code: 'CONFLICT',
      message: 'Bản ghi đang được sử dụng ở hồ sơ khác, không thể khôi phục.',
    });
    await expect(
      performRestore(async () => {
        throw conflict;
      }),
    ).resolves.toEqual({
      ok: false,
      message: 'Bản ghi đang được sử dụng ở hồ sơ khác, không thể khôi phục.',
    });
    expect(restoreErrorMessage(conflict)).toBe(conflict.message);
  });

  it('lỗi khác dùng thông điệp chung', () => {
    expect(restoreErrorMessage(new Error('Mất kết nối'))).toBe('Mất kết nối');
  });
});
