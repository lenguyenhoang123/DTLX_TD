import type { UserRole } from '@/api/models';

export interface WorkflowLink {
  page: string;
  title: string;
  handoff: string;
  /** Additional operation permission required for a link that describes a write. */
  write?: readonly string[];
}
interface RoleWorkspace {
  purpose: string;
  steps: readonly WorkflowLink[];
}
const step = (page: string, title: string, handoff: string, ...write: string[]): WorkflowLink => ({
  page,
  title,
  handoff,
  ...(write.length ? { write } : {}),
});

/** Workflow descriptions, not grants. Every link still passes canAccessPage. */
export const ROLE_WORKSPACES: Readonly<Record<UserRole, RoleWorkspace>> = {
  SYSTEM_ADMIN: {
    purpose: 'Khởi tạo cấu hình, cấp tài khoản theo hồ sơ đã tồn tại và giám sát nhật ký.',
    steps: [
      step(
        'settings',
        'Thiết lập thông số trung tâm',
        'Cấu hình được các bộ phận sử dụng.',
        'setting:manage',
      ),
      step(
        'accounts',
        'Cấp và quản lý tài khoản',
        'Liên kết NĐT, GV hoặc HV đã được bộ phận nghiệp vụ tạo.',
        'user:manage',
      ),
      step('audit', 'Kiểm tra nhật ký', 'Theo dõi hoạt động và thay đổi quyền.'),
    ],
  },
  OWNER: {
    purpose: 'Giám sát kết quả hoạt động tổng hợp; không tiếp cận hồ sơ cá nhân hay ghi sổ.',
    steps: [
      step('overview', 'Tổng quan điều hành', 'Số liệu tổng hợp từ các bộ phận.'),
      step(
        'finance',
        'Tài chính tổng hợp',
        'Theo dõi công nợ, chi phí và nguồn thu ở mức tổng hợp.',
      ),
      step('quality', 'Chất lượng đào tạo', 'Đánh giá kết quả hoạt động theo báo cáo tổng hợp.'),
    ],
  },
  DIRECTOR: {
    purpose: 'Tạo nhà đầu tư, kiểm soát nguồn lực, khóa học, báo cáo và khoản chi.',
    steps: [
      step(
        'investors',
        'Tạo hồ sơ nhà đầu tư',
        'Mã nhà đầu tư được kỹ thuật dùng khi tạo xe; quản trị dùng khi cấp tài khoản.',
        'investor:manage',
      ),
      step('vehicles', 'Kiểm tra nguồn lực xe', 'Xe đã gắn nhóm đầu tư phục vụ phân công GV.'),
      step('teachers', 'Kiểm tra giáo viên', 'Nguồn lực được dùng để lập khóa và tính lưu lượng.'),
      step(
        'allocation',
        'Kiểm tra và chốt lưu lượng',
        'Chỉ tiêu đã chốt bàn giao bộ phận hồ sơ và NĐT.',
        'quota:lock',
      ),
      step(
        'report1',
        'Kiểm tra Báo cáo 1',
        'Phê duyệt theo quy trình báo cáo và quyền server.',
        'report:approve',
      ),
      step('workflow', 'Giám sát quy trình đào tạo', 'Theo dõi các giai đoạn của khóa.'),
      step(
        'expenses',
        'Xử lý khoản chi cần duyệt',
        'Kế toán tiếp nhận kết quả duyệt theo hạn mức.',
        'finance:approve',
      ),
      step('finance', 'Theo dõi tài chính', 'Đối soát số liệu điều hành.'),
    ],
  },
  TRAINING_DIRECTOR: {
    purpose: 'Tổ chức khóa, phân bổ lưu lượng, kế hoạch và kiểm soát đủ điều kiện đào tạo.',
    steps: [
      step(
        'courses',
        'Tạo khóa và kế hoạch đào tạo',
        'Khóa được dùng để phân bổ chỉ tiêu và tiếp nhận học viên.',
        'course:manage',
      ),
      step(
        'allocation',
        'Phân bổ chỉ tiêu',
        'Chốt chỉ tiêu giao bộ phận hồ sơ và NĐT.',
        'quota:lock',
      ),
      step('students', 'Kiểm tra hồ sơ và tiến độ', 'Hồ sơ ghi danh được đối chiếu với kế hoạch.'),
      step('report1', 'Kiểm tra kế hoạch và BC1', 'Bộ phận hồ sơ sử dụng báo cáo đã được xử lý.'),
      step('cabins', 'Tổ chức lịch Cabin', 'Lịch bàn giao tổ trưởng và GV.', 'schedule:manage'),
      step(
        'dat',
        'Tổ chức lịch DAT',
        'Lịch bàn giao tổ trưởng, kỹ thuật, GV và HV.',
        'schedule:manage',
      ),
      step(
        'graduation',
        'Kiểm tra điều kiện tốt nghiệp',
        'Danh sách đủ điều kiện chuyển sang kỳ xét.',
      ),
      step(
        'graduation-results',
        'Theo dõi kết quả tốt nghiệp',
        'Kết quả đủ điều kiện chuyển bộ phận hồ sơ.',
      ),
      step('quality', 'Theo dõi chất lượng', 'Số liệu phục vụ cải tiến đào tạo.'),
    ],
  },
  DOCUMENT_STAFF: {
    purpose: 'Tiếp nhận hồ sơ, ghi danh, lập báo cáo và bàn giao danh sách đủ điều kiện.',
    steps: [
      step(
        'students',
        'Tiếp nhận học viên và ghi danh',
        'Hồ sơ gắn khóa, NĐT và GV; quản trị có thể cấp tài khoản.',
        'student:manage',
        'enrollment:write',
      ),
      step('report1', 'Chuẩn bị Báo cáo 1', 'Danh sách và kế hoạch chuyển người có quyền duyệt.'),
      step(
        'violations',
        'Đối chiếu dữ liệu C08',
        'Cảnh báo được xử lý trước khi đăng ký sát hạch.',
      ),
      step(
        'workflow',
        'Theo dõi các giai đoạn',
        'Phối hợp đào tạo và hành chính xử lý hồ sơ còn thiếu.',
      ),
      step('report2', 'Chuẩn bị Báo cáo 2', 'Danh sách và biểu mẫu theo hợp đồng API hiện hành.'),
      step(
        'certificates',
        'Chứng chỉ và hồ sơ',
        'Chứng chỉ được cấp số theo API; mẫu in/thẻ còn cần xác nhận.',
      ),
      step(
        'exams',
        'Lập danh sách kỳ sát hạch',
        'Danh sách và SBD chuyển kế toán, GV, NĐT và HV.',
        'exam:manage',
      ),
    ],
  },
  ACCOUNTANT: {
    purpose: 'Tiếp nhận giao dịch phát sinh từ nghiệp vụ, ghi nhận tiền và đối soát.',
    steps: [
      step(
        'submissions',
        'Tiếp nhận phiếu nộp và thanh toán',
        'Khoản đã nhận và công nợ cập nhật theo phiếu.',
        'finance:write',
      ),
      step(
        'candidates',
        'Thu và đối chiếu lệ phí thi',
        'Thông tin đã nộp trả về hồ sơ kỳ thi.',
        'finance:write',
      ),
      step(
        'yard-bookings',
        'Đối chiếu tiền tập sân',
        'Theo dõi thu hộ và nộp tiền theo nghiệp vụ hiện hành.',
        'finance:write',
      ),
      step(
        'expenses',
        'Ghi nhận chứng từ và khoản chi',
        'Khoản cần duyệt chuyển người có quyền duyệt.',
        'finance:write',
      ),
      step(
        'transactions',
        'Xem sổ cái giao dịch',
        'Số liệu phục vụ đối soát; không sửa tùy ý giao dịch.',
      ),
      step('reconcile', 'Đối soát tài chính', 'Đối chiếu số phải thu, thực thu và số còn lại.'),
    ],
  },
  ADMIN_STAFF: {
    purpose: 'Theo dõi hồ sơ thiếu, vắng thi, bảo lưu và hỗ trợ liên hệ học viên.',
    steps: [
      step(
        'alerts',
        'Kiểm tra cảnh báo hồ sơ',
        'Chuyển yêu cầu bổ sung tới học viên hoặc bộ phận hồ sơ.',
      ),
      step(
        'students',
        'Tra cứu hồ sơ học viên',
        'Đối chiếu thông tin và tiến độ để liên hệ đúng người.',
      ),
      step(
        'candidates',
        'Theo dõi thi lại và vắng thi',
        'Chuyển danh sách cần xử lý tới hồ sơ và kế toán.',
      ),
    ],
  },
  TECHNICIAN: {
    purpose: 'Tạo và duy trì xe, giấy phép, DAT và hồ sơ nguồn lực.',
    steps: [
      step(
        'vehicles',
        'Tạo xe và gắn nhà đầu tư',
        'Xe gắn NĐT đã tồn tại; bàn giao cho quản lý GV.',
        'vehicle:manage',
      ),
      step(
        'inspections',
        'Xét xe và theo dõi giấy phép',
        'Cập nhật tình trạng xe để tính nguồn lực hợp lệ.',
        'vehicle:inspect',
      ),
      step(
        'teachers',
        'Quản lý giấy tờ và gắn xe cho GV',
        'Hồ sơ GV phục vụ phân công, tài khoản và lưu lượng.',
        'instructor:manage',
      ),
      step('cabins', 'Theo dõi lịch Cabin', 'Phối hợp tổ trưởng chuẩn bị nguồn lực.'),
      step('dat', 'Theo dõi lịch DAT', 'Phối hợp GV và xe thực hành.'),
    ],
  },
  TEACHER_LEADER: {
    purpose: 'Điều phối giáo viên, học viên, lịch thực hành và kết quả tốt nghiệp.',
    steps: [
      step('teachers', 'Kiểm tra phân công giáo viên', 'Danh sách GV và xe phục vụ xếp lịch.'),
      step('students', 'Theo dõi học viên', 'Xác định tiến độ và điều kiện thực hành.'),
      step('cabins', 'Xếp lịch Cabin', 'Lịch bàn giao GV và HV.', 'schedule:manage'),
      step('dat', 'Xếp lịch DAT', 'Lịch bàn giao GV, HV và kỹ thuật.', 'schedule:manage'),
      step('graduation', 'Kiểm tra đủ điều kiện', 'Chuyển danh sách sang kỳ xét tốt nghiệp.'),
      step(
        'graduation-results',
        'Ghi nhận kết quả tốt nghiệp',
        'Kết quả chuyển bộ phận hồ sơ.',
        'exam:manage',
      ),
      step('documents', 'Tra cứu tài liệu giảng dạy', 'Sử dụng tài liệu được phép.'),
    ],
  },
  INVESTOR: {
    purpose: 'Theo dõi xe, GV, HV, chỉ tiêu và phiếu nộp của đúng nhóm đã liên kết.',
    steps: [
      step(
        'my-group',
        'Theo dõi nguồn lực và chỉ tiêu nhóm',
        'Kiểm tra điểm, phần lẻ và chỉ tiêu theo khóa.',
      ),
      step(
        'my-group',
        'Lập phiếu từ học viên đã tồn tại',
        'Phiếu chuyển trung tâm/kế toán; không tạo lại hồ sơ HV.',
        'finance:write',
      ),
      step('my-group', 'Theo dõi thanh toán và công nợ', 'Đối chiếu lịch sử phiếu của nhóm.'),
    ],
  },
  TEACHER: {
    purpose: 'Thực hiện công việc với học viên được phân công; không truy cập hồ sơ nhóm khác.',
    steps: [
      step('my-teaching', 'Xem lịch dạy và học viên', 'Theo dõi lịch và tiến độ chính thức.'),
      step(
        'my-teaching',
        'Chụp và tải giấy tờ học viên',
        'Giấy tờ chuyển bộ phận hồ sơ kiểm tra.',
        'document:write',
      ),
      step(
        'my-teaching',
        'Đăng ký giờ tập sân',
        'Yêu cầu chuyển trung tâm xử lý theo API.',
        'yard:book',
      ),
      step('documents', 'Tải giáo án, tài liệu', 'Sử dụng tài liệu được phép theo khóa.'),
    ],
  },
  STUDENT: {
    purpose: 'Theo dõi dữ liệu của chính mình từ tiếp nhận hồ sơ đến sát hạch.',
    steps: [
      step(
        'my-learning',
        'Kiểm tra tiến độ và việc cần làm',
        'Bổ sung hồ sơ hoặc hoàn thành phần học còn thiếu.',
      ),
      step(
        'my-learning',
        'Xem lịch Cabin, DAT và sát hạch',
        'Chuẩn bị tham gia theo lịch chính thức.',
      ),
      step(
        'my-learning',
        'Xem kết quả, bảo lưu và lệ phí',
        'Liên hệ trung tâm để xử lý nếu còn phần thi hoặc phí.',
      ),
      step(
        'documents',
        'Xem tài liệu',
        'Tra cứu nội dung được phép; luyện thi không cộng giờ chính thức.',
      ),
    ],
  },
  // ---- V5.1 SCHOOL_ATTACHED roles (BE role.go) ----
  BOARD_CHAIRMAN: {
    purpose:
      'Giám sát hoạt động trung tâm ở mức tổng hợp từ ghế quản trị trường; không xem hồ sơ cá nhân.',
    steps: [
      step('my-center', 'Tổng quan điều hành', 'Số liệu tổng hợp từ các bộ phận.'),
      step('reports', 'Báo cáo tài chính tổng hợp', 'Theo dõi thu chi ở mức tổng hợp.'),
      step('allocation', 'Lưu lượng được phân bổ', 'Chỉ tiêu Sở cấp theo khóa.'),
    ],
  },
  BOARD_MEMBER: {
    purpose: 'Giám sát hoạt động trung tâm ở mức tổng hợp; không xem hồ sơ cá nhân.',
    steps: [
      step('my-center', 'Tổng quan điều hành', 'Số liệu tổng hợp từ các bộ phận.'),
      step('reports', 'Báo cáo tài chính tổng hợp', 'Theo dõi thu chi ở mức tổng hợp.'),
      step('allocation', 'Lưu lượng được phân bổ', 'Chỉ tiêu Sở cấp theo khóa.'),
    ],
  },
  PRINCIPAL: {
    purpose:
      'Chỉ đạo toàn bộ vận hành trung tâm ở cấp trường; ký báo cáo gửi Sở GD&ĐT.',
    steps: [
      step('overview', 'Tổng quan vận hành trung tâm', 'Số liệu điều hành xuyên các cơ sở.'),
      step('workflow', 'Giám sát quy trình đào tạo', 'Theo dõi các giai đoạn của khóa.'),
      step(
        'report1',
        'Ký duyệt Báo cáo 1',
        'Báo cáo được trình Sở theo quy trình.',
        'report:approve',
      ),
      step('accounts', 'Kiểm tra tài khoản và phân quyền', 'Tài khoản do quản trị viên cấp.'),
    ],
  },
  VICE_PRINCIPAL: {
    purpose: 'Phụ trách một cơ sở đào tạo; theo dõi vận hành trong phạm vi cơ sở được gán.',
    steps: [
      step('overview', 'Tổng quan cơ sở phụ trách', 'Số liệu lọc theo cơ sở đã gán.'),
      step('courses', 'Theo dõi khóa học của cơ sở', 'Khóa và báo cáo trong phạm vi cơ sở.'),
      step('exams', 'Theo dõi kỳ sát hạch', 'Thí sinh của cơ sở trong các kỳ chung.'),
    ],
  },
  ACADEMIC_DEPARTMENT: {
    purpose:
      'Quản lý chương trình, khoá học và lịch đào tạo; không đụng tài chính hay sát hạch.',
    steps: [
      step(
        'courses',
        'Tạo khóa và kế hoạch đào tạo',
        'Khóa được dùng để phân bổ chỉ tiêu và tiếp nhận học viên.',
        'course:manage',
      ),
      step(
        'cabins',
        'Xếp lịch Cabin & DAT',
        'Lịch chính thức dùng cho giáo viên và học viên.',
        'schedule:manage',
      ),
      step('workflow', 'Giám sát tiến độ khóa', 'Điều phối theo quy trình đào tạo.'),
      step('exams', 'Theo dõi kỳ thi', 'Nắm lịch thi để bố trí kế hoạch.'),
    ],
  },
  INSPECTION_STAFF: {
    purpose:
      'Giám sát chất lượng, nhật ký và vi phạm; đọc toàn bộ nghiệp vụ, không ghi.',
    steps: [
      step('quality', 'Chỉ số chất lượng đào tạo', 'Đánh giá kết quả theo báo cáo tổng hợp.'),
      step('exams', 'Kiểm tra kỳ thi và kết quả', 'Đối chiếu hồ sơ thi với kết quả.'),
      step('audit', 'Kiểm tra nhật ký hệ thống', 'Truy vết thao tác và thay đổi.'),
      step('students', 'Đối chiếu hồ sơ học viên', 'Kiểm tra vi phạm và tiến độ.'),
    ],
  },
  ADMISSIONS_STAFF: {
    purpose:
      'Tiếp nhận, xem xét và yêu cầu bổ sung hồ sơ tuyển sinh trực tuyến; không ghi danh.',
    steps: [
      step(
        'students',
        'Xem xét hồ sơ online',
        'Hồ sơ đạt chuyển bộ phận hồ sơ ghi danh.',
        'admission:write',
      ),
      step('submissions', 'Đối chiếu phiếu nộp hồ sơ', 'Phiếu nộp do bộ phận hồ sơ lập.'),
      step('courses', 'Theo dõi khóa đang tuyển', 'Khoá và chỉ tiêu quyết định điều kiện nhận.'),
    ],
  },
  EXAM_STAFF: {
    purpose:
      'Tổ chức kỳ thi, quản lý thí sinh và kết quả sát hạch; lệ phí thuộc Kế toán.',
    steps: [
      step(
        'exams',
        'Lập kỳ thi và danh sách thí sinh',
        'Kỳ thi ghép thí sinh đủ điều kiện từ các khóa.',
        'exam:manage',
      ),
      step(
        'candidates',
        'Cập nhật kết quả sát hạch',
        'Kết quả đi vào hồ sơ học viên và chứng chỉ.',
        'exam:manage',
      ),
      step('submissions', 'Đối chiếu lệ phí thi', 'Lệ phí do kế toán thu theo danh sách.'),
    ],
  },
};
