import { toApiError } from './api-error';
import { getErrorMessage } from '@/utils/error';

/**
 * Câu báo khi khôi phục thất bại: 409 thì giữ NGUYÊN câu tiếng Việt của
 * máy chủ; lỗi khác dùng thông điệp chung.
 */
export function restoreErrorMessage(error: unknown): string {
  const apiError = toApiError(error);
  if (apiError.status === 409 && apiError.message) return apiError.message;
  return getErrorMessage(error);
}

/** Chạy khôi phục và trả kết quả gọn để nơi gọi báo toast. */
export async function performRestore(
  restore: () => Promise<unknown>,
): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    await restore();
    return { ok: true };
  } catch (error) {
    return { ok: false, message: restoreErrorMessage(error) };
  }
}
