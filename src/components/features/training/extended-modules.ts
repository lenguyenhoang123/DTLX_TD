import type { EntityKey } from './domain';
import type { Module, Field } from './modules';
import { ROLES } from './roles';
const text = (key: string, label: string, required = false): Field => ({ key, label, required });
const date = (key: string, label: string, required = false): Field => ({
  key,
  label,
  type: 'date',
  required,
});
const relation = (key: string, label: string, table: EntityKey, required = true): Field => ({
  key,
  label,
  type: 'select',
  relation: table,
  required,
});
const select = (
  key: string,
  label: string,
  options: readonly string[],
  required = false,
): Field => ({ key, label, type: 'select', options, required });
const number = (key: string, label: string, min = 0, required = false): Field => ({
  key,
  label,
  type: 'number',
  min,
  required,
});
const outcome = ['Chưa thi', 'Đạt', 'Không đạt', 'Vắng thi'];
export const EXTENDED_MODULES: Module[] = [
  {
    key: 'accounts',
    title: 'Tài khoản và phân quyền',
    add: 'Thêm tài khoản mẫu',
    description:
      'Mục 5 – khai báo vai trò và liên kết hồ sơ. Không tạo mật khẩu hay phiên đăng nhập thật.',
    labelKey: 'name',
    columns: ['username', 'name', 'role', 'status'],
    fields: [
      text('username', 'Tên đăng nhập', true),
      text('name', 'Họ tên', true),
      select('role', 'Vai trò', ROLES, true),
      relation('investor', 'Hồ sơ nhà đầu tư', 'investors', false),
      relation('teacher', 'Hồ sơ giáo viên', 'teachers', false),
      relation('student', 'Hồ sơ học viên', 'students', false),
      select('status', 'Trạng thái', ['Hoạt động', 'Đã khoá'], true),
    ],
  },
  {
    key: 'report1',
    title: 'Quản lý báo cáo 1',
    add: 'Lập báo cáo 1',
    description:
      'Mục 9.2 – quản lý hồ sơ báo cáo đăng ký khóa đào tạo, danh sách học viên, kế hoạch đào tạo.',
    labelKey: 'code',
    columns: ['code', 'course', 'date', 'status'],
    fields: [
      text('code', 'Số báo cáo', true),
      relation('course', 'Khoá học', 'courses'),
      date('date', 'Ngày lập', true),
      select('status', 'Trạng thái', ['Bản nháp', 'Đã gửi Sở'], true),
      date('sentDate', 'Ngày gửi Sở'),
      text('note', 'Ghi chú'),
    ],
  },
  {
    key: 'graduationSessions',
    title: 'Kỳ xét tốt nghiệp',
    add: 'Tạo kỳ xét tốt nghiệp',
    description:
      'Mục 15.1 – lập kỳ xét theo hạng, thời gian; lấy học viên đủ tiến độ ở phân hệ kết quả.',
    labelKey: 'name',
    columns: ['code', 'name', 'hang', 'date', 'date2', 'status'],
    fields: [
      text('code', 'Mã kỳ', true),
      text('name', 'Tên kỳ', true),
      select('hang', 'Hạng', ['B', 'B tự động', 'C1'], true),
      date('date', 'Ngày thứ nhất', true),
      date('date2', 'Ngày thứ hai'),
      text('time', 'Thời gian'),
      select('status', 'Trạng thái', ['Dự kiến', 'Đang xét', 'Hoàn thành'], true),
    ],
  },
  {
    key: 'graduationResults',
    title: 'Kết quả tốt nghiệp',
    add: 'Thêm học viên đủ tiến độ',
    description:
      'Mục 15.1 – ghi nhận lệ phí và kết quả lý thuyết, mô phỏng, sa hình, đường trường. Không tự suy ra kết quả chính thức.',
    labelKey: 'student',
    columns: ['session', 'student', 'fee', 'theory', 'simulation', 'yard', 'road', 'status'],
    fields: [
      relation('session', 'Kỳ xét tốt nghiệp', 'graduationSessions'),
      relation('student', 'Học viên', 'students'),
      number('fee', 'Lệ phí đã thu'),
      ...['theory', 'simulation', 'yard', 'road'].map((key, i) =>
        select(key, ['Lý thuyết', 'Mô phỏng', 'Sa hình', 'Đường trường'][i], outcome, true),
      ),
      select('status', 'Kết luận', ['Chưa kết luận', 'Đạt tốt nghiệp', 'Không đạt'], true),
    ],
  },
  {
    key: 'report2',
    title: 'Quản lý báo cáo 2',
    add: 'Lập báo cáo 2',
    description:
      'Mục 15.2 – danh sách học viên đạt tốt nghiệp; kiểm tra định danh, sức khỏe và hồ sơ.',
    labelKey: 'code',
    columns: ['batch', 'code', 'student', 'date', 'status'],
    fields: [
      text('batch', 'Số đợt báo cáo'),
      text('code', 'Mã dòng báo cáo', true),
      relation('student', 'Học viên đạt tốt nghiệp', 'students'),
      date('date', 'Ngày lập', true),
      select('status', 'Trạng thái', ['Bản nháp', 'Đã gửi'], true),
      text('note', 'Ghi chú'),
    ],
  },
  {
    key: 'certificates',
    title: 'Chứng chỉ, thẻ học viên',
    add: 'Lập bản xem thử',
    description:
      'Mục 15.3 – chứng chỉ, thẻ học viên đi đường trường, hồ sơ học. Số chứng chỉ chính thức và biểu mẫu in chờ BE.',
    labelKey: 'code',
    columns: ['student', 'kind', 'code', 'date', 'status'],
    fields: [
      relation('student', 'Học viên', 'students'),
      select('kind', 'Loại', ['Chứng chỉ', 'Thẻ học viên đi đường trường', 'Hồ sơ học'], true),
      text('code', 'Mã bản xem thử', true),
      date('date', 'Ngày lập', true),
      select('status', 'Trạng thái', ['Bản nháp', 'Đã xem trước'], true),
    ],
  },
  {
    key: 'candidates',
    title: 'Thí sinh, lệ phí và thi lại',
    add: 'Thêm thí sinh',
    description:
      'Mục 16 – thí sinh theo kỳ, lệ phí, kết quả tuần tự và phần thi lại. Bảo lưu, mức phí chính thức chờ xác nhận.',
    labelKey: 'student',
    columns: ['exam', 'student', 'number', 'feeStatus', 'theory', 'yard', 'road'],
    fields: [
      relation('exam', 'Kỳ sát hạch', 'exams'),
      relation('student', 'Học viên', 'students'),
      text('number', 'Số báo danh', true),
      number('fee', 'Lệ phí đã thu'),
      select('feeStatus', 'Lệ phí', ['Chưa đóng', 'Đã đóng'], true),
      select('theory', 'Lý thuyết', outcome, true),
      select('yard', 'Sa hình', outcome, true),
      select('road', 'Đường trường', outcome, true),
    ],
  },
  {
    key: 'submissions',
    title: 'Phiếu nộp hồ sơ',
    add: 'Lập phiếu mẫu',
    description:
      'Mục 11.4 – nhà đầu tư, khóa, học viên chưa có phiếu và khoản thu. Demo một học viên mỗi phiếu.',
    labelKey: 'code',
    columns: ['code', 'investor', 'course', 'student', 'amount', 'date'],
    fields: [
      text('code', 'Số phiếu', true),
      relation('investor', 'Nhà đầu tư', 'investors'),
      relation('course', 'Khoá học', 'courses'),
      relation('student', 'Học viên', 'students'),
      text('feeItems', 'Khoản thu', true),
      number('amount', 'Tổng tiền (đồng)', 0, true),
      date('date', 'Ngày lập', true),
    ],
  },
  {
    key: 'documents',
    title: 'Giáo án, tài liệu',
    add: 'Thêm tài liệu mẫu',
    description:
      'Mục 18.1 – danh mục giáo án, giáo trình, mẫu biểu, văn bản. Demo lưu tên tệp, không tải tệp lên máy chủ.',
    labelKey: 'name',
    columns: ['name', 'kind', 'course', 'subject', 'fileName'],
    fields: [
      text('name', 'Tên tài liệu', true),
      select(
        'kind',
        'Loại',
        ['Giáo án', 'Giáo trình', 'Mẫu biểu', 'Văn bản pháp luật', 'Khác'],
        true,
      ),
      relation('course', 'Áp dụng cho khoá (trống = mọi khoá)', 'courses', false),
      text('subject', 'Môn / nội dung'),
      text('fileName', 'Tên tệp mẫu', true),
    ],
  },
  {
    key: 'regulations',
    title: 'Văn bản & giải đáp',
    add: 'Thêm mốc quy định',
    description:
      'Mục 18.2 – ghi nhận văn bản, nguồn và mốc áp dụng. Không tự tạo thông tin pháp luật.',
    labelKey: 'name',
    columns: ['name', 'date', 'source', 'status'],
    fields: [
      text('name', 'Tên quy định', true),
      date('date', 'Mốc áp dụng', true),
      text('source', 'Nguồn đối chiếu', true),
      text('note', 'Nội dung / việc cần làm'),
      select('status', 'Trạng thái', ['Cần rà soát', 'Đã đối chiếu'], true),
    ],
  },
  {
    key: 'evaluations',
    title: 'Đánh giá học viên',
    add: 'Thêm phiếu đánh giá',
    description: 'Mục 18.3 – ghi nhận mức hài lòng để tính chất lượng đào tạo.',
    labelKey: 'student',
    columns: ['student', 'teacher', 'date', 'satisfied', 'note'],
    fields: [
      relation('student', 'Học viên', 'students'),
      relation('teacher', 'Giáo viên', 'teachers'),
      date('date', 'Ngày đánh giá', true),
      select('satisfied', 'Hài lòng', ['Có', 'Không'], true),
      text('note', 'Ý kiến'),
    ],
  },
  {
    key: 'violations',
    title: 'Danh sách vi phạm',
    add: 'Thêm dòng đối chiếu mẫu',
    description:
      'Mục 12.2 – đối chiếu học viên, ngày trả lại, việc cần xử lý. Nhập tệp C08 thật chờ định dạng.',
    labelKey: 'student',
    columns: ['student', 'date', 'returned', 'note'],
    fields: [
      relation('student', 'Học viên', 'students'),
      date('date', 'Ngày ghi nhận', true),
      date('returned', 'Ngày trả lại'),
      text('note', 'Nội dung / việc cần làm', true),
    ],
  },
  {
    key: 'yardBookings',
    title: 'Giờ tập sân sát hạch',
    add: 'Đăng ký giờ tập sân',
    description: 'Mục 16.1 – ghi lịch tập sân theo giáo viên, học viên và kỳ sát hạch.',
    labelKey: 'date',
    columns: ['exam', 'teacher', 'student', 'date', 'time', 'duration'],
    fields: [
      relation('exam', 'Kỳ sát hạch', 'exams'),
      relation('teacher', 'Giáo viên', 'teachers'),
      relation('student', 'Học viên', 'students'),
      date('date', 'Ngày tập', true),
      text('time', 'Giờ tập', true),
      number('duration', 'Số giờ', 0.5, true),
    ],
  },
];
