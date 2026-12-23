import type { HtmlPage } from '@/configs/html-fidelity';
import type { Field } from '@/components/features/training/modules';

/** Presentation metadata transcribed from the active V4 HTML views. */
export interface PreviewSection {
  title: string;
  columns: readonly string[];
}
export interface PreviewForm {
  title: string;
  fields: readonly Field[];
  submit: string;
}
export interface ScreenSchema {
  sections?: readonly PreviewSection[];
  filters?: readonly string[];
  forms?: readonly PreviewForm[];
  actions?: readonly string[];
}
const table = (title: string, columns: string[]): PreviewSection => ({ title, columns });
const field = (
  label: string,
  type: Field['type'] = 'text',
  options?: readonly string[],
): Field => ({ key: label, label, type, options });
const form = (title: string, labels: readonly (string | Field)[], submit = 'Lưu'): PreviewForm => ({
  title,
  fields: labels.map((label) => (typeof label === 'string' ? field(label) : label)),
  submit,
});
const dates = (labels: string[]) => labels.map((label) => field(label, 'date'));
const choice = (label: string, options: string[]) => field(label, 'select', options);
const feeItems = ['Học phí', 'Tạm ứng thuế TNDN', 'Hồ sơ', 'Nhập liệu', 'Viết', 'Hình'];
export const recordResolutionForm = form('Ghi nghị quyết', [
  'Số nghị quyết', field('Ngày ban hành', 'date'), 'Tiêu đề', 'Nội dung', 'Đơn vị thực hiện',
  'Người phụ trách', field('Thời hạn', 'date'),
]);

export const submissionForm = form(
  'Lập phiếu nộp hồ sơ',
  [
    'Nhà đầu tư',
    'Khoá',
    'Học viên chưa có phiếu',
    ...feeItems.map((label) => choice(label, ['Thu theo biểu phí', 'Không thu'])),
  ],
  'Lập phiếu',
);
export const HTML_SCREEN_SCHEMA: Partial<Record<HtmlPage, ScreenSchema>> = {
  overview: {
    sections: [
      table('Lưu lượng theo hạng', ['Hạng', 'Giáo viên', 'Lưu lượng']),
      table('Theo nhà đầu tư', ['Nhà đầu tư', 'Xe', 'Giáo viên', 'Điểm']),
    ],
  },
  workflow: {
    sections: [
      table('Theo khoá', [
        'Khoá',
        'Hạng',
        'Khai giảng',
        'Báo cáo 1',
        ...Array.from({ length: 9 }, (_, i) => String(i + 1)),
      ]),
    ],
  },
  alerts: {
    filters: ['Loại'],
    sections: [
      table('Cảnh báo hồ sơ học viên', [
        'Mức',
        'Học viên',
        'Khoá',
        'Bước',
        'Nội dung',
        'Việc cần làm',
      ]),
    ],
    actions: ['Nhập danh sách vi phạm'],
  },
  courses: {
    sections: [
      table('Khoá học – báo cáo 1', [
        'Khoá',
        'Hạng',
        'Khai giảng – bế giảng',
        'Học viên',
        'Kế hoạch đào tạo',
        'Báo cáo 1',
        'Trạng thái',
      ]),
    ],
    forms: [
      form('Thêm khoá', [
        'Mã khoá',
        'Tên khoá',
        choice('Hạng', ['B', 'B tự động', 'C1']),
        field('Khai giảng', 'date'),
        field('Số học viên của khoá', 'number'),
      ]),
      form('Kế hoạch đào tạo', [
        ...dates([
          'Khai giảng',
          'Bế giảng',
          'Lý thuyết từ',
          'Lý thuyết đến',
          'Sa hình từ',
          'Sa hình đến',
          'Đường trường từ',
          'Đường trường đến',
          'Kiểm tra tốt nghiệp',
        ]),
        choice('Trạng thái', ['Sắp khai giảng', 'Đang học', 'Đã bế giảng', 'Đã kết thúc']),
      ]),
    ],
    actions: ['Báo cáo 1', 'Xuất báo cáo 1 / gửi Sở'],
  },
  students: {
    filters: ['Tìm tên, mã, 4 số cuối CCCD', 'Khoá', 'Bước', 'Cảnh báo'],
    sections: [
      table('Học viên', [
        'Học viên',
        'Khoá',
        'Nhà đầu tư',
        'Đầu mối',
        'Bước',
        'Lý thuyết trực tuyến',
        'DAT (km)',
        'Tốt nghiệp',
        'Còn phải thi',
        'Cảnh báo',
      ]),
    ],
    forms: [
      form('Tiếp nhận hồ sơ', [
        'Họ tên',
        'Số căn cước',
        field('Năm sinh', 'number'),
        'Khoá',
        'Nhà đầu tư',
        field('Ngày khám sức khoẻ', 'date'),
        'Đầu mối nộp hồ sơ (thầy)',
        'Số điện thoại của thầy',
        'Ảnh chân dung',
        'Căn cước công dân',
        'Giấy khám sức khoẻ',
        'Đơn đề nghị học lái xe',
        'Bản cam kết',
        'Hợp đồng đào tạo',
      ]),
    ],
    actions: ['Nhập tệp học trực tuyến', 'Chụp căn cước để điền tự động', 'Hồ sơ'],
  },
  certificates: {
    filters: ['Khoá'],
    sections: [
      table('Chứng chỉ', [
        'Học viên',
        'Lý thuyết',
        'Mô phỏng',
        'Sa hình',
        'Đường trường',
        'Ngày kiểm tra',
        'Số chứng chỉ',
      ]),
      table('Thẻ học viên đi đường trường', ['Học viên', 'Khoá', 'Giáo viên', 'Xe', 'Thẻ']),
      table('Hồ sơ học', ['Học viên', 'Bước', 'Giấy tờ']),
    ],
    actions: [
      'In chứng chỉ đã chọn',
      'Sao chép danh sách đạt',
      'In thẻ cả khoá',
      'Tải hồ sơ học cả khoá (Excel)',
      'Tải hồ sơ học',
    ],
  },
  cabins: {
    sections: [
      table('Lịch học cabin', ['Đầu mối (điện thoại, Zalo)', 'Học viên', 'Ngày', 'Ca', 'Cabin số']),
      table('Lịch chạy DAT', [
        'Đợt',
        'Học viên',
        'Khoá',
        'Đầu mối',
        'Giáo viên',
        'Ngày chạy',
        'DAT hiện có',
      ]),
    ],
    forms: [
      form(
        'Lập lịch cabin',
        [
          field('Ngày bắt đầu', 'date'),
          field('Số cabin', 'number'),
          choice('Bỏ ngày Chủ nhật', ['Có', 'Không']),
          'Các ca trong ngày (cách nhau dấu phẩy, mỗi ca đủ số giờ cabin)',
          'Khoá',
        ],
        'Lập lịch',
      ),
      form(
        'Lập lịch chạy DAT',
        [
          choice('Hạng', ['B', 'B tự động', 'C1']),
          field('Ngày bắt đầu', 'date'),
          'Xe có thiết bị DAT',
          'Xe số tự động (hạng B số sàn)',
          field('Số ngày mỗi học viên', 'number'),
          choice('Sắp xếp', ['Theo đầu mối', 'Nhà đầu tư + giáo viên', 'Giáo viên', 'Khoá']),
          'Khoá',
        ],
        'Lập lịch',
      ),
    ],
    actions: ['Sao chép gửi Zalo theo đầu mối'],
  },
  exams: {
    filters: ['Tìm tên, số báo danh', 'Giáo viên / nhà đầu tư', 'Lệ phí'],
    sections: [
      table('Danh sách dự sát hạch', [
        'SBD',
        'Học viên',
        'Hạng',
        'Nội dung',
        'GV / nhà đầu tư',
        'Cảnh báo',
        'Lệ phí',
        'Kết quả',
      ]),
      table('Danh sách thi lại', [
        'SBD',
        'Học viên',
        'Kết quả kỳ này',
        'Còn phải thi',
        'Phí',
        'GV / nhà đầu tư',
        'Bảo lưu lý thuyết đến',
      ]),
    ],
    forms: [
      form(
        'Tạo kỳ sát hạch',
        ['Mã kỳ', 'Tên kỳ', field('Ngày thi', 'date'), 'Địa điểm', 'Hạng'],
        'Tạo kỳ',
      ),
    ],
    actions: [
      'Nhập tệp số báo danh',
      'Thêm học viên đủ điều kiện',
      'Sao chép danh sách dự sát hạch',
      'Sao chép danh sách chưa đóng theo giáo viên',
      'Đưa vào kỳ sát hạch tiếp theo',
      'Sao chép danh sách thi lại',
      'Đánh dấu đã thi',
    ],
  },
  'yard-bookings': {
    sections: [
      table('Giờ tập sân thiết bị sát hạch', [
        'Ngày',
        'Ca',
        'Kỳ',
        'Giáo viên',
        'Học viên',
        'Giờ',
        'Phí',
        'Trạng thái',
        'Giáo viên nộp',
        'Nộp trung tâm sát hạch',
      ]),
    ],
    forms: [
      form(
        'Đăng ký giờ tập',
        ['Kỳ', 'Giáo viên', field('Ngày', 'date'), 'Ca', 'Học viên', field('Số giờ', 'number')],
        'Đăng ký',
      ),
    ],
    actions: ['Xác nhận', 'Đã nhận tiền', 'Đã nộp'],
  },
  teachers: {
    filters: ['Tìm tên, xe', 'Trạng thái'],
    sections: [
      table('Giáo viên', [
        'Giáo viên',
        'Loại',
        'Hạng',
        'Xe',
        'Nhà đầu tư',
        'Giấy chứng nhận',
        'Vào / ra gần nhất',
        'Học viên',
        'Ảnh giấy tờ',
      ]),
    ],
    forms: [
      form('Thêm giáo viên', [
        'Họ tên',
        'Hạng',
        choice('Giảng dạy', ['Thực hành', 'LT+TH', 'Lý thuyết']),
        'Xe đi kèm',
        choice('Biên chế / thỉnh giảng', ['Biên chế', 'Thỉnh giảng']),
        field('Hạn giấy chứng nhận', 'date'),
        'Trạng thái',
      ]),
    ],
    actions: ['Hồ sơ'],
  },
  maintenance: {
    filters: ['Tìm biển số', 'Hạng', 'Nhà đầu tư', 'Trạng thái bảo dưỡng'],
    sections: [
      table('Bảo dưỡng xe', [
        'Biển số',
        'Hạng',
        'Km hiện tại',
        'Chu kỳ bảo dưỡng',
        'Lần bảo dưỡng cuối',
        'Đến hạn ở km',
        'Km còn lại',
        'Trạng thái',
        'Hạn đăng kiểm',
        'Hạn bảo hiểm',
      ]),
    ],
    actions: [
      'Cập nhật km',
      'Cập nhật km nhiều xe',
      'Cấu hình chu kỳ',
      'Ghi bảo dưỡng',
      'Xem lịch sử',
      'Hiệu chỉnh km',
    ],
  },
  governance: {
    filters: [],
    sections: [
      table('Việc cần xử lý', ['Loại', 'Tiêu đề', 'Đơn vị', 'Thời hạn', 'Trạng thái']),
    ],
    actions: ['Xem nghị quyết', 'Xem công việc', 'Xem cảnh báo'],
  },
  'org-units': {
    filters: ['Loại đơn vị'],
    sections: [
      table('Đơn vị tổ chức', ['Mã', 'Tên đơn vị', 'Loại', 'Đơn vị trực thuộc']),
      table('Nhân sự & RACI', ['Họ tên', 'Chức danh', 'RACI', 'Lĩnh vực phụ trách']),
    ],
    actions: ['Thêm đơn vị', 'Thêm nhân sự', 'Cập nhật RACI'],
  },
  resolutions: {
    filters: ['Trạng thái', 'Đơn vị thực hiện', 'Quá hạn'],
    sections: [
      table('Nghị quyết', [
        'Số nghị quyết',
        'Ngày ban hành',
        'Tiêu đề',
        'Đơn vị thực hiện',
        'Người phụ trách',
        'Thời hạn',
        'Trạng thái',
      ]),
    ],
    actions: ['Tạo nghị quyết', 'Cập nhật kết quả', 'Xem lịch sử'],
  },
  tasks: {
    filters: ['Trạng thái', 'Đơn vị', 'Quá hạn', 'Việc của tôi'],
    sections: [
      table('Công việc', [
        'Tiêu đề',
        'Người giao',
        'Đơn vị thực hiện',
        'Người phụ trách',
        'Ngày giao',
        'Thời hạn',
        'Tiến độ',
        'Trạng thái',
      ]),
    ],
    actions: ['Giao việc', 'Cập nhật tiến độ', 'Ghi nhận hoàn thành', 'Xem lịch sử'],
  },
  vehicles: {
    filters: ['Tìm biển số, hiệu xe', 'Nhà đầu tư', 'Nguồn gốc', 'Hạn giấy phép'],
    sections: [
      table('Xe tập lái', [
        'Biển số',
        'Hiệu xe',
        'Hạng',
        'Nguồn gốc',
        'Nhà đầu tư',
        'Số GPXTL',
        'Hết hạn GP',
        'Hạn còn lại',
        'Hợp đồng thuê',
        'DAT',
        'Giáo viên',
        'Lưu lượng',
      ]),
    ],
    forms: [
      form('Thêm xe', [
        'Biển số',
        'Hiệu xe',
        'Hạng',
        'Nguồn gốc',
        'Nhà đầu tư',
        'Số giấy phép xe tập lái',
        ...dates([
          'Ngày cấp giấy phép',
          'Ngày hết hạn giấy phép',
          'Hạn đăng kiểm',
          'Hạn hợp đồng thuê',
        ]),
        'IMEI thiết bị DAT',
        'Trạng thái DAT',
      ]),
    ],
  },
  inspections: {
    sections: [
      table('Xét xe – giấy phép xe tập lái', [
        'Xe',
        'Nhà đầu tư',
        'Hết hạn giấy phép',
        'Đăng kiểm',
        'Bảo hiểm',
        'Giấy tờ chủ xe nộp',
        'Bước',
      ]),
    ],
    actions: ['Sao chép danh sách xe đủ hồ sơ', 'Giấy tờ'],
  },
  investors: {
    sections: [
      table('Nhà đầu tư', [
        'Nhà đầu tư',
        'Điện thoại',
        'Xe',
        'Giáo viên',
        'Điểm lưu lượng',
        'Phần lẻ',
      ]),
    ],
    forms: [form('Thêm nhà đầu tư', ['Họ tên', 'Điện thoại'])],
  },
  allocation: {
    filters: ['Khoá', 'Số học viên của khoá'],
    sections: [
      table('Phân bổ lưu lượng', [
        'Nhà đầu tư',
        'Điểm',
        'Số tính ra',
        'Phần lẻ khoá trước',
        'Được nộp',
        'Đã nộp',
        'Phần lẻ chuyển khoá sau',
        'Tình trạng',
      ]),
    ],
    actions: ['Chốt phân bổ và chuyển phần lẻ', 'Sao chép bảng'],
  },
  submissions: {
    sections: [
      table('Phiếu nộp hồ sơ', [
        'Số phiếu',
        'Ngày',
        'Nhà đầu tư',
        'Khoá',
        'Học viên',
        'Phải nộp',
        'Đã nhận',
        'Tình trạng',
      ]),
    ],
    forms: [submissionForm],
    actions: ['Xem'],
  },
  transactions: {
    filters: ['Năm', 'Tháng', 'Loại', 'Danh mục', 'Trạng thái', 'Tìm'],
    sections: [
      table('Sổ thu chi', [
        'Ngày',
        'Loại',
        'Danh mục',
        'Đối tượng',
        'Ghi chú',
        'Số tiền',
        'Trạng thái',
        'Chứng từ',
      ]),
    ],
    forms: ['Thêm khoản thu', 'Thêm khoản chi'].map((title) =>
      form(title, [
        field('Ngày', 'date'),
        'Danh mục',
        field('Số tiền (đồng)', 'number'),
        'Trạng thái',
        'Nhà đầu tư (nếu có)',
        'Đối tượng khác',
        'Khoá (nếu có)',
        'Ghi chú, số chứng từ',
      ]),
    ),
    actions: ['Sao chép bảng'],
  },
  payroll: {
    filters: ['Tháng'],
    sections: [
      table('Lương và bảo hiểm', [
        'Mã',
        'Họ tên',
        'Chức vụ',
        'Lương tháng',
        'Lương đóng bảo hiểm',
        'Bảo hiểm trung tâm đóng',
      ]),
    ],
    forms: [
      form('Thêm nhân viên', [
        'Họ tên',
        'Chức vụ',
        field('Lương tháng (đồng)', 'number'),
        field('Lương đóng bảo hiểm (đồng)', 'number'),
      ]),
    ],
    actions: ['Ghi chi lương và bảo hiểm của tháng'],
  },
  budgets: {
    filters: ['Năm'],
    sections: ['Các nguồn thu', 'Các khoản chi'].map((title) =>
      table(title, ['Danh mục', 'Dự toán năm', 'Thực hiện', 'Tỷ lệ', 'Còn lại', 'Tình trạng']),
    ),
    forms: [
      form(
        'Đơn giá dùng để tạo khoản thu tự động',
        [
          'Thu lưu lượng / hồ sơ',
          'Lệ phí thi mới / học viên',
          'Lệ phí thi lại / học viên',
          'Tập sân cảm biến / lượt',
          'Bảo hiểm trung tâm đóng (%)',
        ].map((label) => field(label, 'number')),
        'Lưu đơn giá',
      ),
    ],
  },
  approvals: {
    sections: [
      table('Duyệt chi', [
        'Ngày',
        'Khoản chi',
        'Đối tượng, ghi chú',
        'Số tiền',
        'Cấp duyệt',
        'Tình trạng',
      ]),
    ],
  },
  reports: {
    filters: ['Năm', 'Kỳ'],
    sections: [
      'I. Doanh thu',
      'II. Chi phí',
      'III. Chênh lệch thu – chi',
      'IV. Tiền thu hộ đã thu',
      'V. Tiền thu hộ đã nộp lại',
      'VI. Công nợ phải thu từ nhà đầu tư',
    ].map((title) => table(title, ['Khoản', 'Số tiền'])),
    actions: ['In báo cáo', 'Sao chép sang Excel'],
  },
  audit: { sections: [table('Nhật ký', ['Thời gian', 'Người thao tác', 'Nội dung'])] },
  documents: {
    filters: ['Khoá'],
    sections: [
      table('Giáo án, tài liệu đào tạo', ['Loại', 'Tên tệp', 'Môn', 'Khoá', 'Ngày', 'Dung lượng']),
    ],
    forms: [
      form(
        'Tải lên tài liệu',
        [
          choice('Loại', ['Giáo án', 'Giáo trình', 'Mẫu biểu', 'Văn bản pháp luật', 'Khác']),
          'Áp dụng cho',
          'Môn / nội dung',
          'Tệp (tối đa 100 MB)',
        ],
        'Tải lên',
      ),
    ],
    actions: ['Tải về'],
  },
  accounts: {
    sections: [
      table('Tài khoản và phân quyền', [
        'Tên đăng nhập',
        'Họ tên',
        'Vai trò',
        'Gắn với',
        'Quyền thêm',
        'Trạng thái',
      ]),
    ],
    forms: [
      form('Thêm tài khoản', [
        'Tên đăng nhập',
        'Họ tên',
        'Mật khẩu ban đầu',
        'Vai trò',
        'Gắn với',
        'Trạng thái',
        'Xem chi tiết sổ thu chi',
        'Xem lương từng nhân viên',
        'Xem công nợ từng nhà đầu tư',
        'Duyệt khoản chi lớn',
        'Tải báo cáo',
      ]),
    ],
  },
  settings: {
    sections: [
      table('Chương trình đào tạo và yêu cầu DAT', [
        'Hạng',
        'Tháng',
        'Tổng giờ',
        'Lý thuyết',
        'Thực hành',
        'Cabin (giờ)',
        'DAT km',
        'DAT giờ đêm',
        'DAT giờ số tự động',
      ]),
      table('Biểu phí phiếu nộp hồ sơ (mỗi học viên)', ['Hạng', ...feeItems]),
      table('Lệ phí sát hạch, thi lại (thu hộ)', [
        'Phần còn phải thi',
        'L',
        'H',
        'Đ',
        'L+H',
        'L+Đ',
        'H+Đ',
        'L+H+Đ',
      ]),
    ],
    forms: [
      form('Thông tin trung tâm', [
        'Tên trung tâm',
        'Đơn vị chủ quản',
        'Mã cơ sở đào tạo',
        'Địa chỉ',
        'Điện thoại',
        'Email',
        'Gửi báo cáo 1 tới',
        'Đăng ký sát hạch với',
        'Nơi sát hạch',
        'Logo',
      ]),
      form(
        'Quy tắc cảnh báo',
        [
          'Giấy khám sức khoẻ có giá trị (tháng)',
          'Bảo lưu kết quả lý thuyết (tháng)',
          'Báo trước hết bảo lưu (ngày)',
          'Gửi báo cáo 1 trước khai giảng (ngày)',
          'Cảnh báo hết hạn giấy tờ (ngày)',
          'Lưu lượng được phép (phần mềm Sở)',
        ].map((l) => field(l, 'number')),
      ),
      form('Điểm tối đa / điểm đạt', [
        'Lý thuyết theo hạng',
        'Mô phỏng (tốt nghiệp)',
        'Sa hình',
        'Đường trường',
      ]),
      form(
        'Hạn mức duyệt chi',
        ['Hạn mức của Giám đốc', 'Hạn mức của cấp duyệt cao nhất'].map((l) =>
          field(l, 'number'),
        ),
      ),
      form(
        'Học viên trên mỗi giáo viên thực hành (lưu lượng)',
        ['B', 'B tự động', 'C1'].map((l) => field(l, 'number')),
      ),
    ],
    actions: ['Lưu cài đặt'],
  },
};
// School navigation aliases use the matching existing reference screens. For
// partial screens with no reliable reference fixture, explicitly show the gap.
Object.assign(HTML_SCREEN_SCHEMA, {
  'school-council': HTML_SCREEN_SCHEMA.resolutions,
  'school-management': HTML_SCREEN_SCHEMA.tasks,
  'school-governance': HTML_SCREEN_SCHEMA.governance,
  'school-reports': HTML_SCREEN_SCHEMA.reports,
  'school-maintenance': HTML_SCREEN_SCHEMA.maintenance,
  'school-partners': HTML_SCREEN_SCHEMA.investors,
  'school-board-finance': {},
  'school-finance-overview': {},
  'school-candidate-report': {},
  'school-admissions': {
    sections: [table('Hồ sơ online', ['Mã hồ sơ', 'Họ và tên', 'Hạng đào tạo', 'Tình trạng'])],
  },
  'school-legal': {},
} satisfies Partial<Record<HtmlPage, ScreenSchema>>);
