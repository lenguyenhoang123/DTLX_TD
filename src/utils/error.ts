import { toApiError, validationDetails } from '@/lib/api-error';

const BACKEND_MESSAGE_VI: Record<string, string> = {
  'Report 1 already filed — enrollment dossier is locked':
    'Khóa học này đã chốt Báo cáo 1 — danh sách học viên của khóa học đã khóa, không thể thêm mới hoặc xóa học viên khỏi khóa.',
  'Student has C08 violation records — cannot register for official exam':
    'Học viên đang có cảnh báo vi phạm C08 — cần xử lý trước khi đăng ký kỳ sát hạch chính thức.',
  'Health check has expired — renew health check before exam registration':
    'Giấy khám sức khỏe của học viên đã hết hạn — cần cập nhật ngày khám sức khỏe mới trước khi đăng ký sát hạch.',
  'Session is not open for registration': 'Kỳ thi hiện không mở đăng ký thí sinh.',
  'Enrollment has not passed graduation': 'Học viên chưa đạt xét tốt nghiệp nên chưa thể đăng ký sát hạch.',
  'Report 2 not sent for this enrollment': 'Học viên chưa được lập Báo cáo 2 gửi Sở nên chưa thể đăng ký sát hạch.',
  'License class does not match this session': 'Hạng đào tạo của học viên không khớp với hạng của kỳ sát hạch.',
  'Enrollment is not in the exam-registration phase':
    'Học viên chưa ở bước Chờ đăng ký thi hoặc Thi lại.',
  'Enrollment already registered in this session': 'Học viên đã có trong danh sách thí sinh của kỳ thi này.',
  'Enrollment already has an active exam registration':
    'Học viên đang có đăng ký dự thi ở một kỳ sát hạch khác chưa hoàn tất.',
  'No parts require retake': 'Học viên không có phần thi nào cần đăng ký thi lại.',
  'Exam fee is not configured for this part combination':
    'Chưa cấu hình biểu phí sát hạch cho tổ hợp phần thi này trong Cài đặt.',
  'Report 1 already submitted': 'Báo cáo 1 của khóa học này đã được gửi duyệt.',
  'Report 1 blocked: incomplete student dossiers':
    'Chưa thể gửi Báo cáo 1 do còn học viên chưa đủ hồ sơ bắt buộc.',
  'Report 1 is not in SUBMITTED state': 'Báo cáo 1 chưa ở trạng thái chờ phê duyệt.',
  'Report 1 is not in APPROVED state': 'Báo cáo 1 chưa được phê duyệt nên chưa thể ghi nhận nộp Sở.',
  'Course is not OPEN for enrollment': 'Khóa học hiện không mở ghi danh.',
  'Course code already exists': 'Mã khóa học đã tồn tại.',
  'Course has live references — cannot delete':
    'Khóa học đã có dữ liệu liên kết nên không thể xóa.',
  'Quota already locked for this course': 'Lưu lượng của khóa học này đã được chốt khóa.',
  'Quota already allocated for this course': 'Khóa học này đã được phân bổ lưu lượng.',
  'Quota already locked — license_class cannot change':
    'Đã khóa lưu lượng — không thể đổi hạng giấy phép lái xe.',
  'Quota already locked — target_students cannot change':
    'Đã khóa lưu lượng — không thể thay đổi chỉ tiêu học viên.',
  'Quota already locked — training_plan cannot change':
    'Đã khóa lưu lượng — không thể thay đổi kế hoạch đào tạo.',
  'Quota inputs changed since preview — regenerate':
    'Dữ liệu đầu vào đã thay đổi sau khi xem trước — vui lòng tính lại phân bổ lưu lượng.',
  'Investor has no quota allocation for this course':
    'Nhà đầu tư chưa được phân bổ lưu lượng trong khóa học này.',
  'Quota slots exhausted for this investor':
    'Nhà đầu tư đã hết chỉ tiêu lưu lượng được phân bổ trong khóa học này.',
  'Student code already exists': 'Mã học viên đã tồn tại.',
  'CCCD number already registered': 'Số CCCD này đã được đăng ký trong hệ thống.',
  'Student code or CCCD already exists': 'Mã học viên hoặc số CCCD đã tồn tại.',
  'Student already enrolled in this course': 'Học viên đã được ghi danh vào khóa học này.',
  'Student has active enrollments — cannot delete':
    'Học viên đang có hồ sơ ghi danh nên không thể xóa.',
  'Enrollment has live references — cannot delete':
    'Hồ sơ ghi danh đã phát sinh lịch học hoặc danh sách thi nên không thể xóa.',
  'Transition not allowed from current step':
    'Không thể chuyển sang bước này từ trạng thái hiện tại.',
  'Username already exists': 'Tên đăng nhập đã tồn tại.',
  'Cannot remove the last active SYSTEM_ADMIN':
    'Không thể xóa hoặc khóa tài khoản Quản trị hệ thống đang hoạt động cuối cùng.',
  'Operation would remove the last account able to manage accounts and permissions — keep at least one active SYSTEM_ADMIN holding user:manage + rbac:manage':
    'Không thể thực hiện vì cần giữ ít nhất một tài khoản Quản trị hệ thống đang hoạt động và có đủ quyền Quản lý tài khoản và Phân quyền.',
  'Cannot deactivate own account': 'Không thể tự khóa tài khoản của chính bạn.',
  'Cannot change own role or permissions': 'Không thể tự thay đổi vai trò hoặc quyền của chính bạn.',
  'Cannot delete own account': 'Không thể tự xóa tài khoản của chính bạn.',
  'Cannot reset password of inactive user':
    'Không thể đặt lại mật khẩu cho tài khoản đang ngừng hoạt động.',
  'Empty file': 'Tệp tải lên đang rỗng.',
  'File type is not allowed': 'Định dạng tệp không được hỗ trợ.',
  'File content does not match its extension': 'Nội dung tệp không khớp với phần mở rộng.',
  'Missing file': 'Vui lòng chọn tệp tải lên.',
  'Cannot read file': 'Không thể đọc tệp tải lên.',
  'Cannot upload file': 'Không thể tải tệp lên kho lưu trữ. Vui lòng thử lại.',
  'Cannot read image': 'Không đọc được ảnh tải lên.',
  'Unsupported image format': 'Định dạng ảnh không được hỗ trợ.',
  'Image dimensions too large': 'Kích thước điểm ảnh quá lớn.',
  'No QR code found in image': 'Không tìm thấy mã QR trên ảnh đã chọn.',
  'QR payload does not match the CCCD format': 'Nội dung mã QR không đúng định dạng thẻ CCCD.',
};

export function translateBackendMessage(message?: string): string | undefined {
  if (!message) return undefined;
  const trimmed = message.trim();
  if (BACKEND_MESSAGE_VI[trimmed]) return BACKEND_MESSAGE_VI[trimmed];
  const sizeMatch = /^File exceeds the ([\d.]+) MB limit$/i.exec(trimmed);
  if (sizeMatch) return `Tệp vượt quá giới hạn dung lượng ${sizeMatch[1]} MB.`;
  return trimmed;
}

/**
 * User-facing message for an API error. Known English backend messages are
 * translated to Vietnamese so end users never see raw technical strings.
 */
export function getErrorMessage(error: unknown): string {
  const err = toApiError(error);
  switch (err.code) {
    case 'UNAUTHORIZED':
      return 'Thông tin xác thực không hợp lệ hoặc phiên đã hết hạn.';
    case 'FORBIDDEN':
      return (
        (err.message && BACKEND_MESSAGE_VI[err.message.trim()]) ||
        'Bạn không có quyền thực hiện thao tác này.'
      );
    case 'PASSWORD_CHANGE_REQUIRED':
      return 'Bạn cần đổi mật khẩu trước khi tiếp tục.';
    case 'NOT_FOUND':
      return 'Không tìm thấy dữ liệu yêu cầu.';
    case 'TOO_MANY_REQUESTS':
      return 'Thao tác quá thường xuyên. Vui lòng thử lại sau ít phút.';
    case 'NETWORK_ERROR':
      return 'Không thể kết nối đến máy chủ.';
    case 'TIMEOUT':
      return 'Yêu cầu quá thời gian chờ. Vui lòng thử lại.';
    case 'VALIDATION_FAILED': {
      const details = validationDetails(err);
      return details.length
        ? details.map((d) => translateBackendMessage(d.message) ?? d.message).join('; ')
        : translateBackendMessage(err.message) || 'Dữ liệu không hợp lệ.';
    }
    case 'INTERNAL_ERROR':
      return err.requestId
        ? `Lỗi hệ thống. Mã hỗ trợ: ${err.requestId}`
        : 'Lỗi hệ thống. Vui lòng thử lại sau.';
    case 'CHANGE_REASON_CANCELLED':
      // Người dùng bấm Huỷ trong hộp lý do: không phải lỗi, không toast đỏ.
      return '';
    case 'VERSION_CONFLICT':
      // Hộp xung đột dùng chung đã hiện thông báo kèm nút Tải lại.
      return '';
    case 'BAD_REQUEST':
    case 'CONFLICT':
      return translateBackendMessage(err.message) || 'Yêu cầu không thành công.';
    default:
      return translateBackendMessage(err.message) || 'Đã xảy ra lỗi không mong muốn.';
  }
}
