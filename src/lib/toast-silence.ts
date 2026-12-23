import { toast } from 'sonner';

const showError = toast.error.bind(toast);

/**
 * Hộp lý do và hộp xung đột dùng chung đã giải thích kết quả 428/409.
 * Các lỗi đó có getErrorMessage() = '' (huỷ nhập lý do, xung đột phiên bản)
 * nên biểu mẫu không được hiện thêm toast lỗi đỏ rỗng. Gắn một lần thay vì
 * sửa từng chỗ gọi toast.error.
 */
toast.error = ((message, data) =>
  message ? showError(message, data) : '') as typeof toast.error;
