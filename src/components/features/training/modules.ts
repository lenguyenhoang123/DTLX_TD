import { EXTENDED_MODULES } from './extended-modules';
import { HANG, REQUIRED_DOCS, STAGES, type EntityKey } from './domain';
export type Field = {
  key: string;
  label: string;
  type?: 'date' | 'number' | 'select' | 'text';
  required?: boolean;
  options?: readonly string[];
  relation?: EntityKey;
  min?: number;
};
export type Module = {
  key: EntityKey;
  title: string;
  add: string;
  description: string;
  fields: Field[];
  columns: string[];
  labelKey: string;
};
const hang: Field = { key: 'hang', label: 'Hạng', type: 'select', options: HANG, required: true };
const rel = (key: string, label: string, relation: EntityKey, required = true): Field => ({
  key,
  label,
  relation,
  type: 'select',
  required,
});
const date = (key: string, label: string, required = false): Field => ({
  key,
  label,
  type: 'date',
  required,
});
const num = (key: string, label: string, min = 0): Field => ({ key, label, type: 'number', min });
const pick = (key: string, label: string, options: readonly string[]): Field => ({
  key,
  label,
  type: 'select',
  options,
});
export const RESOLUTIONS_MODULE: Module = {
  key: 'resolutions',
  title: 'Nghị quyết',
  add: 'Ghi nghị quyết',
  description: 'Theo dõi nghị quyết và đơn vị thực hiện.',
  labelKey: 'title',
  columns: ['code', 'date', 'title', 'content', 'unit', 'due'],
  fields: [
    { key: 'code', label: 'Số nghị quyết', required: true },
    date('date', 'Ngày ban hành', true),
    { key: 'title', label: 'Tiêu đề', required: true },
    { key: 'content', label: 'Nội dung', required: true },
    { key: 'unit', label: 'Đơn vị thực hiện' },
    date('due', 'Hạn thực hiện'),
  ],
};

export const MODULES: Module[] = [
  {
    key: 'investors',
    title: 'Nhà đầu tư',
    add: 'Thêm nhà đầu tư',
    description: 'Nhà đầu tư góp xe và đưa giáo viên vào; theo dõi lưu lượng theo xe còn hạn.',
    labelKey: 'name',
    columns: ['code', 'name', 'phone', 'carry'],
    fields: [
      { key: 'code', label: 'Mã nhà đầu tư', required: true },
      { key: 'name', label: 'Họ tên', required: true },
      { key: 'phone', label: 'Điện thoại' },
      num('carry', 'Phần lẻ chuyển khoá sau', -1),
    ],
  },
  {
    key: 'vehicles',
    title: 'Xe tập lái',
    add: 'Thêm xe tập lái',
    description: 'Theo dõi giấy phép, đăng kiểm, bảo hiểm, hợp đồng thuê xe và thiết bị DAT.',
    labelKey: 'plate',
    columns: ['plate', 'brand', 'hang', 'investor', 'permitExpiry', 'datStatus'],
    fields: [
      { key: 'plate', label: 'Biển số', required: true },
      { key: 'brand', label: 'Hiệu xe' },
      hang,
      pick('source', 'Nguồn gốc', ['Hợp đồng', 'Chính chủ']),
      rel('investor', 'Nhà đầu tư', 'investors'),
      { key: 'permitNo', label: 'Số giấy phép xe tập lái' },
      date('permitDate', 'Ngày cấp giấy phép'),
      date('permitExpiry', 'Ngày hết hạn giấy phép'),
      date('inspectionExpiry', 'Hạn đăng kiểm'),
      date('insuranceExpiry', 'Hạn bảo hiểm'),
      date('contractExpiry', 'Hạn hợp đồng thuê'),
      { key: 'imei', label: 'IMEI thiết bị DAT' },
      pick('datStatus', 'Trạng thái DAT', [
        'Đang hoạt động',
        'Đã gắn, chưa kiểm tra',
        'Chưa gắn',
        'Chưa truyền',
        'Đã khoá',
      ]),
    ],
  },
  {
    key: 'teachers',
    title: 'Giáo viên',
    add: 'Thêm giáo viên',
    description: 'Quản lý hồ sơ, xe đi kèm, chứng nhận và trạng thái giảng dạy.',
    labelKey: 'name',
    columns: ['code', 'name', 'hang', 'kind', 'vehicle', 'certificateExpiry', 'status'],
    fields: [
      { key: 'code', label: 'Mã giáo viên', required: true },
      { key: 'name', label: 'Họ tên', required: true },
      hang,
      pick('kind', 'Giảng dạy', ['Thực hành', 'LT+TH', 'Lý thuyết']),
      rel('vehicle', 'Xe đi kèm', 'vehicles', false),
      pick('employment', 'Loại hợp đồng', ['Thỉnh giảng', 'Biên chế', 'Hợp đồng']),
      date('certificateExpiry', 'Hạn giấy chứng nhận'),
      { key: 'phone', label: 'Điện thoại' },
      pick('status', 'Trạng thái', ['Đang dạy', 'Tạm nghỉ']),
    ],
  },
  {
    key: 'courses',
    title: 'Khoá học',
    add: 'Thêm khoá học',
    description: 'Kế hoạch đào tạo, lưu lượng, khai giảng và bế giảng.',
    labelKey: 'name',
    columns: ['code', 'name', 'hang', 'capacity', 'start', 'end', 'status'],
    fields: [
      { key: 'code', label: 'Mã khoá', required: true },
      { key: 'name', label: 'Tên khoá', required: true },
      hang,
      { ...num('capacity', 'Số học viên', 1), required: true },
      date('start', 'Khai giảng', true),
      date('end', 'Bế giảng', true),
      date('theoryStart', 'Lý thuyết từ'),
      date('theoryEnd', 'Lý thuyết đến'),
      date('yardStart', 'Sa hình từ'),
      date('yardEnd', 'Sa hình đến'),
      date('roadStart', 'Đường trường từ'),
      date('roadEnd', 'Đường trường đến'),
      date('graduationDate', 'Kiểm tra tốt nghiệp'),
      pick('status', 'Trạng thái', ['Sắp khai giảng', 'Đang học', 'Đã bế giảng', 'Đã kết thúc']),
      { key: 'report1', label: 'Số báo cáo 1' },
    ],
  },
  {
    key: 'students',
    title: 'Học viên – hồ sơ',
    add: 'Tiếp nhận hồ sơ',
    description: 'Tiếp nhận hồ sơ, giấy tờ, đầu mối nộp và cập nhật tiến độ đào tạo.',
    labelKey: 'name',
    columns: ['code', 'name', 'course', 'investor', 'teacher', 'healthDate', 'stage'],
    fields: [
      { key: 'code', label: 'Mã học viên', required: true },
      { key: 'name', label: 'Họ tên', required: true },
      { key: 'identity', label: 'Số căn cước', required: true },
      { ...num('birth', 'Năm sinh', 1940) },
      rel('course', 'Khoá', 'courses'),
      rel('investor', 'Nhà đầu tư', 'investors'),
      rel('teacher', 'Đầu mối nộp hồ sơ (thầy)', 'teachers'),
      date('healthDate', 'Ngày khám sức khoẻ'),
      { key: 'contact', label: 'Số điện thoại của thầy' },
      pick('zalo', 'Thầy có Zalo', ['Không', 'Có']),
      ...REQUIRED_DOCS.map((label, i) => pick('doc' + i, label, ['Không', 'Có'])),
      num('lt', 'Giờ lý thuyết trực tuyến'),
      num('cabin', 'Giờ cabin'),
      num('km', 'Km DAT'),
      num('night', 'Giờ DAT ban đêm'),
      num('automatic', 'Giờ DAT số tự động'),
      pick('stage', 'Bước quy trình', STAGES),
      pick('licenseIssued', 'Đã cấp GPLX', ['Không', 'Có']),
      pick('verified', 'Đã xác thực định danh', ['Không', 'Có']),
    ],
  },
  {
    key: 'inspections',
    title: 'Xét xe – giấy phép tập lái',
    add: 'Thêm lượt xét xe',
    description: 'Kiểm tra xe, giấy tờ và tiến độ cấp giấy phép xe tập lái.',
    labelKey: 'date',
    columns: ['vehicle', 'date', 'status', 'note'],
    fields: [
      rel('vehicle', 'Xe tập lái', 'vehicles'),
      date('date', 'Ngày xét', true),
      pick('status', 'Trạng thái', [
        'Còn hạn',
        'Chờ chủ xe nộp giấy tờ',
        'Đã nộp đủ – chờ đăng ký Sở',
        'Đã đăng ký Sở – chờ cấp',
        'Đã cấp giấy phép',
      ]),
      { key: 'note', label: 'Ghi chú' },
    ],
  },
  {
    key: 'cabins',
    title: 'Lịch cabin',
    add: 'Thêm lịch cabin',
    description: 'Xếp lịch cabin theo đầu mối giáo viên.',
    labelKey: 'date',
    columns: ['date', 'time', 'teacher', 'student', 'duration', 'status'],
    fields: [
      date('date', 'Ngày học', true),
      { key: 'time', label: 'Giờ bắt đầu', required: true },
      rel('teacher', 'Giáo viên', 'teachers'),
      rel('student', 'Học viên', 'students'),
      { ...num('duration', 'Số giờ', 0.5), required: true },
      pick('status', 'Trạng thái', ['Đã xếp lịch', 'Hoàn thành', 'Huỷ']),
    ],
  },
  {
    key: 'dat',
    title: 'Lịch DAT',
    add: 'Thêm lịch DAT',
    description: 'Xếp lịch thực hành DAT theo giáo viên, xe và học viên.',
    labelKey: 'date',
    columns: ['date', 'time', 'teacher', 'vehicle', 'student', 'status'],
    fields: [
      date('date', 'Ngày học', true),
      { key: 'time', label: 'Giờ bắt đầu', required: true },
      rel('teacher', 'Giáo viên', 'teachers'),
      rel('vehicle', 'Xe', 'vehicles'),
      rel('student', 'Học viên', 'students'),
      pick('status', 'Trạng thái', ['Đã xếp lịch', 'Hoàn thành', 'Huỷ']),
    ],
  },
  {
    key: 'expenses',
    title: 'Hóa đơn xăng dầu, sửa chữa',
    add: 'Thêm hóa đơn',
    description: 'Ghi nhận chi phí theo xe tập lái; chưa thực hiện duyệt chi.',
    labelKey: 'code',
    columns: ['code', 'date', 'vehicle', 'kind', 'amount'],
    fields: [
      { key: 'code', label: 'Số hóa đơn', required: true },
      date('date', 'Ngày hóa đơn', true),
      rel('vehicle', 'Xe tập lái', 'vehicles'),
      pick('kind', 'Loại chi phí', ['Xăng dầu', 'Sửa chữa', 'Bảo dưỡng']),
      { ...num('amount', 'Số tiền (đồng)'), required: true },
      { key: 'note', label: 'Nội dung' },
    ],
  },
  {
    key: 'exams',
    title: 'Kỳ sát hạch',
    add: 'Thêm kỳ sát hạch',
    description:
      'Lập danh mục kỳ sát hạch. Thí sinh, kết quả và lệ phí quản lý ở phân hệ liên quan.',
    labelKey: 'name',
    columns: ['code', 'name', 'date', 'place', 'status'],
    fields: [
      { key: 'code', label: 'Mã kỳ', required: true },
      { key: 'name', label: 'Tên kỳ', required: true },
      date('date', 'Ngày sát hạch', true),
      date('registrationDate', 'Ngày đăng ký với Phòng CSGT'),
      { key: 'place', label: 'Địa điểm' },
      pick('status', 'Trạng thái', ['Sắp thi', 'Đã thi']),
    ],
  },
  RESOLUTIONS_MODULE,
  ...EXTENDED_MODULES,
];
export const NAV_GROUPS = [
  {
    title: 'Cổng của tôi',
    items: [
      ['my-center', 'Tổng quan CSH'],
      ['my-group', 'Nhóm của tôi (NĐT)'],
      ['my-teaching', 'Cổng giáo viên'],
      ['my-learning', 'Cổng học viên'],
    ],
  },
  {
    title: 'Điều hành',
    items: [
      ['overview', 'Tổng quan'],
      ['workflow', 'Quy trình khoá học'],
      ['alerts', 'Cảnh báo hồ sơ'],
    ],
  },
  {
    title: 'Nguồn lực',
    items: [
      ['investors', 'Nhà đầu tư'],
      ['vehicles', 'Xe tập lái'],
      ['maintenance', 'Bảo dưỡng xe'],
      ['inspections', 'Xét xe – giấy phép tập lái'],
      ['teachers', 'Giáo viên'],
      ['allocation', 'Phân bổ lưu lượng'],
    ],
  },
  {
    title: 'Hồ sơ & đào tạo',
    items: [
      ['courses', 'Khoá học'],
      ['report1', 'Quản lý báo cáo 1'],
      ['online-admissions', 'Hồ sơ online'],
      ['students', 'Học viên – hồ sơ'],
      ['violations', 'Danh sách vi phạm'],
      ['cabins', 'Lịch cabin'],
      ['dat', 'Lịch DAT'],
    ],
  },
  {
    title: 'Tốt nghiệp & sát hạch',
    items: [
      ['graduation', 'Điều kiện tốt nghiệp'],
      ['graduation-sessions', 'Kỳ xét tốt nghiệp'],
      ['graduation-results', 'Kết quả tốt nghiệp'],
      ['report2', 'Quản lý báo cáo 2'],
      ['certificates', 'Chứng chỉ, thẻ học viên'],
      ['exams', 'Kỳ sát hạch'],
      ['candidates', 'Thí sinh, lệ phí và thi lại'],
      ['candidate-report', 'Báo cáo thí sinh'],
      ['yard-bookings', 'Giờ tập sân sát hạch'],
    ],
  },
  {
    title: 'Tài chính',
    items: [
      ['finance', 'Tổng quan tài chính'],
      ['submissions', 'Phiếu nộp hồ sơ'],
      ['expenses', 'Hóa đơn phương tiện'],
      ['vouchers', 'Thu – chi vận hành'],
      ['payroll', 'Lương & bảo hiểm'],
      ['budgets', 'Ngân sách & dự toán'],
      ['finance-reports', 'Báo cáo tài chính'],
      ['transactions', 'Sổ cái giao dịch'],
      ['reconcile', 'Đối soát tài chính'],
      ['finance-alerts', 'Cảnh báo tài chính'],
    ],
  },
  {
    title: 'Tài liệu & chất lượng',
    items: [
      ['documents', 'Giáo án, tài liệu'],
      ['regulations', 'Văn bản & giải đáp'],
      ['evaluations', 'Đánh giá học viên'],
      ['quality', 'Chất lượng đào tạo'],
    ],
  },
  {
    title: 'Quản trị & hội đồng',
    items: [
      ['governance', 'Điều hành trung tâm'],
      ['school-council', 'Hội đồng trường'],
      ['org-units', 'Cơ cấu tổ chức'],
      ['resolutions', 'Nghị quyết'],
      ['tasks', 'Giao việc'],
    ],
  },
  {
    title: 'Hệ thống',
    items: [
      ['data-hub', 'Nhập & kết nối dữ liệu'],
      ['accounts', 'Tài khoản và phân quyền'],
      ['settings', 'Cài đặt'],
      ['audit', 'Nhật ký hoạt động'],
    ],
  },
];
export const PAGE_MODULE_KEYS: Record<string, EntityKey> = {
  'graduation-sessions': 'graduationSessions',
  'graduation-results': 'graduationResults',
  'yard-bookings': 'yardBookings',
};
