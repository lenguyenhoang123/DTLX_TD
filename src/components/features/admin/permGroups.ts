// Nhãn module dùng chung cho các panel phân quyền (role + user) —
// presentation only, không phải nguồn authorization.
export const MODULE_LABELS: Record<string, string> = {
  user: 'Tài khoản',
  rbac: 'Phân quyền',
  setting: 'Cài đặt',
  audit: 'Nhật ký',
  investor: 'Nhà đầu tư',
  vehicle: 'Xe tập lái',
  instructor: 'Giáo viên',
  course: 'Khoá học',
  quota: 'Phân bổ lưu lượng',
  student: 'Học viên',
  enrollment: 'Ghi danh',
  schedule: 'Lịch đào tạo',
  yard: 'Tập sân sát hạch',
  admission: 'Tuyển sinh trực tuyến',
  exam: 'Sát hạch',
  submission: 'Phiếu nộp hồ sơ',
  finance: 'Tài chính',
  document: 'Tài liệu',
  legal: 'Văn bản & giải đáp',
  report: 'Báo cáo',
  alert: 'Cảnh báo',
  quality: 'Chất lượng',
  dashboard: 'Bảng tổng quan',
  data: 'Nhập / xuất dữ liệu',
  org: 'Cơ cấu tổ chức',
  resolution: 'Nghị quyết',
  task: 'Giao việc',
  owner: 'Chủ sở hữu — quyền mở rộng',
  board: 'Hội đồng — quyền mở rộng',
};

// Quyền quản trị đặc biệt — thay đổi chạm các quyền này hiện cảnh
// báo xác nhận "thay đổi lớn" trước khi lưu (fully-dynamic vẫn giữ
// delegation-admin + coverage guard phía BE).
export const IMPACT_PERMS = new Set([
  'user:manage',
  'rbac:manage',
  'setting:manage',
  'org:manage',
]);
