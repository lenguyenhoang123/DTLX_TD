/** Fictional, deterministic presentation data. DEV Preview only; no API or auth state. */
import type { PreviewSection } from './html-preview-schema';
import { PREVIEW_ROLES, roleDefinition, type OrgModelKind, type PreviewRole } from './role-preview-model';

export const money = (v: number) => new Intl.NumberFormat('vi-VN').format(v) + ' đ';
const num = (i: number) => String(i + 1).padStart(3, '0');
export const investors = ['Nhóm An Phú', 'Nhóm Minh Tâm', 'Nhóm Hòa Bình'];
export const courses = [
  {
    code: 'DEMO-B-01',
    grade: 'B',
    start: '01/10/2026',
    end: '31/12/2026',
    status: 'Đang học',
    bc: 'Đã gửi Sở',
  },
  {
    code: 'DEMO-C1-02',
    grade: 'C1',
    start: '02/11/2026',
    end: '28/02/2027',
    status: 'Đang học',
    bc: 'Đã gửi Sở',
  },
  {
    code: 'DEMO-B-03',
    grade: 'B',
    start: '15/12/2026',
    end: '15/03/2027',
    status: 'Sắp khai giảng',
    bc: 'Chờ duyệt',
  },
];
export const teachers = [
  'Trần Minh Khôi',
  'Lê Quốc Huy',
  'Phạm Thanh Tùng',
  'Võ Đức Long',
  'Nguyễn Hoàng Sơn',
  'Đặng Văn Phúc',
].map((name, i) => ({
  name,
  code: 'DEMO-GV-' + num(i),
  investor: investors[Math.floor(i / 2)],
  vehicle: 'DEMO-XE-' + num(i),
  grade: i >= 4 ? 'C1' : 'B',
}));
export const students = Array.from({ length: 36 }, (_, i) => {
  const c = courses[Math.floor(i / 12)],
    t = teachers[c.grade === 'C1' ? 4 + (i % 2) : i % 4],
    step = c.status === 'Sắp khai giảng' ? 1 + (i % 2) : 3 + (i % 7);
  return {
    code: 'DEMO-HV-' + num(i),
    name:
      ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Võ', 'Đặng'][i % 6] +
      ' ' +
      ['Minh An', 'Bảo Ngọc', 'Gia Huy', 'Thanh Mai', 'Quốc Bảo', 'Hoàng Linh'][Math.floor(i / 6)],
    course: c.code,
    grade: c.grade,
    teacher: t.name,
    vehicle: t.vehicle,
    investor: t.investor,
    step,
    theory: step >= 4 ? 100 : step === 3 ? 65 : 0,
    dat: step >= 5 ? (c.grade === 'C1' ? 825 : 810) : step === 4 ? 420 : 0,
    cabin: step >= 5 ? 2 : step === 4 ? 1 : 0,
    alert: i % 5 === 0 ? 'Thiếu giấy khám sức khoẻ' : i % 7 === 0 ? 'Cần bổ sung ảnh' : 'Đủ hồ sơ',
    sbd: 'DEMO-SBD-' + num(i),
  };
});
export type DemoStudent = (typeof students)[number];
export const groupStudents = students.filter((s) => s.investor === investors[0]);
export const teacherStudents = students.filter((s) => s.teacher === teachers[0].name);
export const studentSelf = teacherStudents.find((s) => s.step === 4) ?? teacherStudents[0];
export const stageCounts = Object.fromEntries(
  Array.from({ length: 9 }, (_, i) => [
    String(i + 1),
    students.filter((s) => s.step === i + 1).length,
  ]),
);
export const studentLabel = (s: DemoStudent) => s.name + ' · ' + s.code;
const stage = (s: DemoStudent) =>
  String(s.step) +
  ' · ' +
  [
    'Tiếp nhận',
    'Chờ khai giảng',
    'Lý thuyết',
    'Cabin – DAT',
    'Xét tốt nghiệp',
    'Đăng ký sát hạch',
    'Chờ sát hạch',
    'Thi lại',
    'Chờ cấp GPLX',
  ][s.step - 1];
const fee = 450000;
const submissions = investors.flatMap((investor, i) =>
  courses
    .filter((c) => students.some((s) => s.investor === investor && s.course === c.code))
    .map((c, j) => {
      const count = students.filter((s) => s.investor === investor && s.course === c.code).length;
      return {
        id: 'DEMO-PN-' + (i + 1) + '-' + (j + 1),
        investor,
        course: c.code,
        count,
        due: count * 8500000,
        paid: count * (j % 2 === 0 ? 8500000 : 6000000),
      };
    }),
);
const revenues = [
  { name: 'Học phí', amount: submissions.reduce((a, s) => a + s.paid, 0) },
  { name: 'Tập sân cảm biến', amount: 3600000 },
];
const costs = [
  { name: 'Lương và bảo hiểm', amount: 42000000 },
  { name: 'Nhiên liệu', amount: 8500000 },
  { name: 'Bảo trì xe', amount: 12000000 },
  { name: 'Điện nước', amount: 2500000 },
];
export const revenue = revenues.reduce((a, r) => a + r.amount, 0),
  cost = costs.reduce((a, r) => a + r.amount, 0),
  debt = submissions.reduce((a, s) => a + s.due - s.paid, 0);
const collected = students.filter((s) => s.step >= 7).length * fee,
  remitted = Math.floor(collected / 2);
export const financeSeries = Array.from({ length: 12 }, (_, i) => ({
  month: i + 1,
  revenue: i === 11 ? revenue - Math.floor(revenue / 12) * 11 : Math.floor(revenue / 12),
  cost: i === 11 ? cost - Math.floor(cost / 12) * 11 : Math.floor(cost / 12),
}));
const budget = (items: typeof revenues) =>
  items.map((r) => [
    r.name,
    money(r.amount * 1.25),
    money(r.amount),
    '80%',
    money(r.amount * 0.25),
    'Trong dự toán',
  ]);
type Cells = readonly (string | number)[];
const rows: Record<string, readonly Cells[]> = {
  'Lưu lượng theo hạng': ['B', 'C1'].map((g) => [
    g,
    teachers.filter((t) => t.grade === g).length,
    teachers.filter((t) => t.grade === g).length * 5,
  ]),
  'Theo nhà đầu tư': investors.map((inv) => [inv, 2, 2, 10]),
  'Theo khoá': courses.map((c) => [
    c.code,
    c.grade,
    c.start,
    c.bc,
    ...Array.from(
      { length: 9 },
      (_, i) => students.filter((s) => s.course === c.code && s.step === i + 1).length,
    ),
  ]),
  'Cảnh báo hồ sơ học viên': students
    .filter((s) => s.alert !== 'Đủ hồ sơ')
    .map((s) => [
      s.alert.includes('khám') ? 'Cần xử lý' : 'Nhắc nhở',
      studentLabel(s),
      s.course,
      stage(s),
      s.alert,
      'Bổ sung hồ sơ',
    ]),
  'Khoá học – báo cáo 1': courses.map((c) => [
    c.code,
    c.grade,
    c.start + ' – ' + c.end,
    students.filter((s) => s.course === c.code).length,
    'Đã lập',
    c.bc,
    c.status,
  ]),
  'Học viên': students.map((s) => [
    studentLabel(s),
    s.course,
    s.investor,
    s.teacher,
    stage(s),
    s.theory + '%',
    s.dat,
    s.step >= 6 ? 'Đạt' : 'Chưa xét',
    s.step === 9 ? 'Hoàn thành' : s.step === 8 ? 'H+Đ' : 'L+H+Đ',
    s.alert,
  ]),
  'Chứng chỉ': students
    .filter((s) => s.step >= 6)
    .map((s) => [
      studentLabel(s),
      'Đạt',
      'Đạt',
      'Đạt',
      'Đạt',
      '02/12/2026',
      'DEMO-CC-' + s.code.slice(-3),
    ]),
  'Thẻ học viên đi đường trường': students
    .filter((s) => s.step >= 4)
    .map((s) => [studentLabel(s), s.course, s.teacher, s.vehicle, 'Đã lập']),
  'Hồ sơ học': students.map((s) => [
    studentLabel(s),
    stage(s),
    s.alert === 'Đủ hồ sơ' ? '6/6' : '5/6',
  ]),
  'Lịch học cabin': students
    .filter((s) => s.step === 4)
    .map((s, i) => [s.teacher, studentLabel(s), '09/12/2026', i % 2 ? 'Chiều' : 'Sáng', i + 1]),
  'Lịch chạy DAT': students
    .filter((s) => s.step === 4)
    .map((s) => [
      'DEMO-DAT-01',
      studentLabel(s),
      s.course,
      s.teacher,
      s.teacher,
      '10/12/2026',
      s.dat + ' km',
    ]),
  'Danh sách dự sát hạch': students
    .filter((s) => s.step === 7)
    .map((s) => [
      s.sbd,
      studentLabel(s),
      s.grade,
      'L+H+Đ',
      s.teacher + ' / ' + s.investor,
      s.alert,
      money(fee),
      'Chờ thi',
    ]),
  'Danh sách thi lại': students
    .filter((s) => s.step === 8)
    .map((s) => [
      s.sbd,
      studentLabel(s),
      'Không đạt',
      'H+Đ',
      money(fee),
      s.teacher + ' / ' + s.investor,
      '02/12/2027',
    ]),
  'Giờ tập sân thiết bị sát hạch': students
    .filter((s) => s.step === 7)
    .map((s, i) => [
      '08/12/2026',
      i % 2 ? 'Chiều' : 'Sáng',
      'DEMO-SH-12',
      s.teacher,
      studentLabel(s),
      2,
      money(300000),
      'Đã đăng ký',
      'Chưa nộp',
      'Chưa nộp',
    ]),
  'Giáo viên': teachers.map((t) => [
    t.name,
    'Thực hành',
    t.grade,
    t.vehicle,
    t.investor,
    'DEMO-GCN-' + t.code.slice(-3),
    '01/09/2026',
    students.filter((s) => s.teacher === t.name).length,
    'Đủ',
  ]),
  'Xe tập lái': teachers.map((t, i) => [
    t.vehicle,
    i % 2 ? 'Toyota Vios' : 'Hyundai Accent',
    t.grade,
    'Nhà đầu tư',
    t.investor,
    'DEMO-GP-' + num(i),
    '31/12/2026',
    '24 ngày',
    'Còn hạn',
    'Đã kết nối',
    t.name,
    5,
  ]),
  'Bảo dưỡng xe': teachers.map((t, i) => {
    const state = i % 4;
    return [
      t.vehicle,
      t.grade,
      `${(42000 + i * 3500).toLocaleString('vi-VN')} km`,
      '5.000 km',
      `${(40000 + i * 3500).toLocaleString('vi-VN')} km · 10/01/2026`,
      `${(45000 + i * 3500).toLocaleString('vi-VN')} km`,
      state === 0
        ? '3.000 km'
        : state === 1
          ? '480 km'
          : state === 2
            ? '0 km'
            : '-1.200 km',
      state === 0
        ? 'Chưa đến hạn'
        : state === 1
          ? 'Sắp đến hạn'
          : state === 2
            ? 'Đến hạn'
            : 'Quá hạn',
      '31/12/2026',
      '15/09/2026',
    ];
  }),
  'Việc cần xử lý': [
    ['Nghị quyết', 'NQ-01/2026 — Kế hoạch tuyển sinh quý I', 'Trung tâm ĐTLX', '15/02/2027', 'Đang thực hiện'],
    ['Công việc', 'Rà soát hồ sơ học viên thiếu GKS', 'Phòng Đào tạo', '20/01/2027', 'Đang thực hiện'],
    ['Công việc', 'Báo cáo lưu lượng tháng 12', 'Phòng Đào tạo', '05/01/2027', 'Quá hạn'],
  ],
  'Đơn vị tổ chức': [
    ['HD-TRUONG', 'Hội đồng trường', 'Hội đồng', '—'],
    ['BGH', 'Ban Giám hiệu', 'Ban lãnh đạo', 'Hội đồng trường'],
    ['P-DT', 'Phòng Đào tạo', 'Phòng ban', 'Ban Giám hiệu'],
    ['P-KHTC', 'Phòng Kế hoạch – Tài chính', 'Phòng ban', 'Ban Giám hiệu'],
    ['TT-DTLX', 'Trung tâm ĐTLX', 'Trung tâm', 'Ban Giám hiệu'],
  ],
  'Nhân sự & RACI': [
    [teachers[0].name, 'Giám đốc trung tâm', 'A', 'Điều hành chung'],
    [teachers[1].name, 'Trưởng phòng Đào tạo', 'R', 'Đào tạo – sát hạch'],
    [teachers[2].name, 'Trưởng phòng KH–TC', 'C', 'Tài chính'],
  ],
  'Nghị quyết': [
    ['NQ-01/2026', '10/01/2026', 'Kế hoạch tuyển sinh quý I', 'Trung tâm ĐTLX', teachers[0].name, '15/02/2027', 'Đang thực hiện'],
    ['NQ-02/2026', '20/01/2026', 'Đầu tư 2 xe tập lái mới', 'Phòng KH–TC', teachers[2].name, '30/03/2027', 'Đã ban hành'],
    ['NQ-03/2026', '02/12/2025', 'Nâng cấp sân tập khu B', 'Trung tâm ĐTLX', teachers[3].name, '30/12/2025', 'Hoàn thành'],
  ],
  'Công việc': [
    ['Rà soát hồ sơ học viên thiếu GKS', teachers[0].name, 'Phòng Đào tạo', teachers[1].name, '10/01/2027', '20/01/2027', '60%', 'Đang thực hiện'],
    ['Báo cáo lưu lượng tháng 12', teachers[0].name, 'Phòng Đào tạo', teachers[1].name, '28/12/2026', '05/01/2027', '80%', 'Quá hạn'],
    ['Lập dự toán sửa chữa xe DEMO-XE-002', teachers[2].name, 'Phòng KH–TC', teachers[2].name, '15/01/2027', '25/01/2027', '0%', 'Đã giao'],
  ],
  'Xét xe – giấy phép xe tập lái': teachers.map((t, i) => [
    t.vehicle,
    t.investor,
    '31/12/2026',
    'Còn hạn',
    'Còn hạn',
    i % 2 ? 'Đã đủ' : 'Chờ bổ sung',
    i % 2 ? 'Chờ Sở cấp' : 'Chờ chủ xe nộp',
  ]),
  'Nhà đầu tư': investors.map((inv) => [inv, 'SĐT mẫu · ẩn', 2, 2, 10, '0,00']),
  'Phân bổ lưu lượng': investors.map((inv, i) => [
    inv,
    10,
    i === 2 ? 0 : 6,
    '0,00',
    i === 2 ? 0 : 6,
    students.filter((s) => s.course === courses[2].code && s.investor === inv).length,
    '0,00',
    i === 2 ? 'Không cùng hạng' : 'Đã phân bổ',
  ]),
  'Phiếu nộp hồ sơ': submissions.map((s) => [
    s.id,
    '05/12/2026',
    s.investor,
    s.course,
    s.count,
    money(s.due),
    money(s.paid),
    s.due === s.paid ? 'Đã thu đủ' : 'Còn công nợ',
  ]),
  'Sổ thu chi': [
    ...submissions.map((s) => [
      '05/12/2026',
      'Thu',
      'Học phí',
      s.investor,
      s.id,
      money(s.paid),
      'Đã thu',
      'DEMO-PT-' + s.id.slice(-3),
    ]),
    ...costs.map((c, i) => [
      '06/12/2026',
      'Chi',
      c.name,
      'Trung tâm mẫu',
      'DEMO-PC-' + num(i),
      money(c.amount),
      'Đã chi',
      'DEMO-CT-' + num(i),
    ]),
    [
      '06/12/2026',
      'Thu',
      'Tập sân cảm biến',
      'Trung tâm mẫu',
      'DEMO-PT-SAN',
      money(3600000),
      'Đã thu',
      'DEMO-CT-SAN',
    ],
  ],
  'Lương và bảo hiểm': [
    ['DEMO-NV-001', 'Lê Minh Tâm', 'Hồ sơ', 12000000],
    ['DEMO-NV-002', 'Võ Thanh Hà', 'Kế toán', 14000000],
    ['DEMO-NV-003', 'Phạm Gia Linh', 'Kỹ thuật', 10000000],
  ].map(([id, name, job, salary]) => [
    id,
    name,
    job,
    money(Number(salary)),
    money(10000000),
    money(2000000),
  ]),
  'Các nguồn thu': budget(revenues),
  'Các khoản chi': budget(costs),
  'Hồ sơ online': [
    ['HS-MẪU-01', 'Nguyễn Minh Anh', 'B số sàn', 'Mới nộp'],
    ['HS-MẪU-02', 'Trần Thu Hà', 'C1', 'Đang xem xét'],
  ],
  'Duyệt chi': [
    ['07/12/2026', 'Bảo trì thiết bị', 'DEMO-XE-001', money(24000000), 'Giám đốc', 'Chờ duyệt'],
    ['07/12/2026', 'Mua cabin', 'Trung tâm mẫu', money(120000000), '', 'Chờ duyệt'],
    ['05/12/2026', 'Nhiên liệu', 'DEMO-XE-002', money(8500000), 'Giám đốc', 'Đã duyệt'],
  ],
  'I. Doanh thu': revenues.map((r) => [r.name, money(r.amount)]),
  'II. Chi phí': costs.map((r) => [r.name, money(r.amount)]),
  'III. Chênh lệch thu – chi': [['Kết quả hoạt động', money(revenue - cost)]],
  'IV. Tiền thu hộ đã thu': [['Lệ phí sát hạch', money(collected)]],
  'V. Tiền thu hộ đã nộp lại': [['Lệ phí đã nộp', money(remitted)]],
  'VI. Công nợ phải thu từ nhà đầu tư': investors.map((inv) => [
    inv,
    money(submissions.filter((s) => s.investor === inv).reduce((a, s) => a + s.due - s.paid, 0)),
  ]),
  'Nhật ký': [
    ['07/12/2026 08:30', 'demo_document_staff', 'Tiếp nhận ' + students[0].code],
    ['07/12/2026 09:15', 'demo_technician', 'Kiểm tra ' + teachers[0].vehicle],
    ['07/12/2026 10:00', 'demo_accountant', 'Đối soát ' + submissions[0].id],
  ],
  'Giáo án, tài liệu đào tạo': courses.flatMap((c) => [
    ['Giáo án', 'DEMO-Giao-an-' + c.code + '.pdf', 'Thực hành', c.code, '01/12/2026', '820 KB'],
    [
      'Giáo trình',
      'DEMO-Ly-thuyet-' + c.code + '.pdf',
      'Lý thuyết',
      c.code,
      '02/12/2026',
      '1,2 MB',
    ],
  ]),
  'Tài khoản và phân quyền': PREVIEW_ROLES.map((r, i) => [
    'demo_' + r.toLowerCase(),
    roleDefinition(r).label,
    r,
    r === 'TEACHER'
      ? teachers[0].code
      : r === 'STUDENT'
        ? studentSelf.code
        : r === 'INVESTOR'
          ? investors[0]
          : 'Trung tâm mẫu',
    'Không',
    i % 6 === 0 ? 'Chưa kích hoạt' : 'Hoạt động',
  ]),
  'Chương trình đào tạo và yêu cầu DAT': [
    ['B', 3, 220, 152, 68, 2, 810, 3, 4],
    ['B tự động', 3, 200, 136, 64, 2, 710, 3, 0],
    ['C1', 3, 240, 152, 88, 2, 825, 3, 0],
  ],
  'Biểu phí phiếu nộp hồ sơ (mỗi học viên)': ['B', 'B tự động', 'C1'].map((g) => [
    g,
    ...[7800000, 300000, 200000, 100000, 50000, 50000].map(money),
  ]),
  'Lệ phí sát hạch, thi lại (thu hộ)': ['Mức phí mẫu'].map((x) => [
    x,
    ...[100000, 150000, 200000, 250000, 300000, 350000, 450000].map(money),
  ]),
  'Tiền thu hộ năm': [
    ['Đã thu', money(collected)],
    ['Đã nộp lại', money(remitted)],
    ['Đang giữ', money(collected - remitted)],
  ],
  'Lưu lượng các khoá sắp khai giảng': courses
    .filter((c) => c.status === 'Sắp khai giảng')
    .map((c) => [
      c.code,
      6,
      groupStudents.filter((s) => s.course === c.code).length,
      6 - groupStudents.filter((s) => s.course === c.code).length,
    ]),
  'Học viên của nhóm ở kỳ sát hạch': groupStudents
    .filter((s) => s.step === 7 || s.step === 8)
    .map((s) => [s.sbd, studentLabel(s), s.step === 8 ? 'H+Đ' : 'L+H+Đ', money(fee)]),
};
const aliases: Record<string, string> = {
  'Học viên của nhóm': 'Học viên',
  'Xe của nhóm': 'Xe tập lái',
  'Giáo viên của nhóm': 'Giáo viên',
};
export const previewQueueCounts = {
  admissions: rows['Hồ sơ online'].filter((row) => row[3] === 'Mới nộp').length,
  approvals: rows['Duyệt chi'].filter((row) => row[5] === 'Chờ duyệt').length,
};

export function fixtureRows(section: PreviewSection, role?: PreviewRole, model: OrgModelKind = 'INDEPENDENT'): Record<string, string>[] {
  const title = aliases[section.title] ?? section.title;
  let items = rows[title] ?? [];
  if (
    role === 'INVESTOR' &&
    ['Học viên', 'Xe tập lái', 'Giáo viên', 'Phiếu nộp hồ sơ'].includes(title)
  ) {
    const index = section.columns.indexOf('Nhà đầu tư');
    items = index < 0 ? [] : items.filter((row) => row[index] === investors[0]);
  }
  if (role === 'TEACHER' && title === 'Giáo án, tài liệu đào tạo')
    items = items.filter((row) => teacherStudents.some((s) => s.course === row[3]));
  const topApprover = model === 'SCHOOL_ATTACHED' ? 'Hiệu trưởng' : 'Chủ sở hữu';
  return items.map((row) => Object.fromEntries(section.columns.map((_, i) => [
    String(i),
    title === 'Duyệt chi' && i === 4 && row[i] === ''
      ? topApprover
      : String(row[i] ?? '—'),
  ])));
}
export const metrics: Record<string, string> = {
  'Học viên': String(students.length),
  'Khoá học': String(courses.length),
  'Xe tập lái': String(teachers.length),
  'Giáo viên': String(teachers.length),
  'Lưu lượng': String(teachers.length * 5),
  'Việc cần xử lý': String(students.filter((s) => s.alert !== 'Đủ hồ sơ').length),
  'Doanh thu năm': money(revenue),
  'Chi phí năm': money(cost),
  'Chênh lệch thu – chi': money(revenue - cost),
  'Chênh lệch': money(revenue - cost),
  'Tồn quỹ (gồm tiền thu hộ đang giữ)': money(revenue - cost + collected - remitted),
  'Thu hộ đã thu': money(collected),
  'Thu hộ đang giữ, phải nộp': money(collected - remitted),
  'Thu hộ đang giữ': money(collected - remitted),
  'Công nợ phải thu': money(debt),
  'Khoản chi chờ duyệt': money(144000000),
  'Học viên đang học': String(students.filter((s) => s.step >= 3 && s.step <= 6).length),
  'Chờ sát hạch': String(students.filter((s) => s.step === 7).length),
  'Đang thi lại': String(students.filter((s) => s.step === 8).length),
  'Tỷ lệ đạt kỳ gần nhất':
    Math.round(
      (students.filter((s) => s.step === 9).length /
        Math.max(1, students.filter((s) => s.step >= 8).length)) *
        100,
    ) + '%',
  'Lưu lượng theo giáo viên': String(teachers.length * 5),
  Xe: '2',
  'Giáo viên đang dạy': '2',
  'Điểm lưu lượng': '10',
  'Lệ phí kỳ sát hạch tới còn phải nộp': money(
    groupStudents.filter((s) => s.step === 7).length * fee,
  ),
};
export function formChoices(label: string, role?: PreviewRole): string[] {
  if (label === 'Khoá' || label === 'Áp dụng cho')
    return courses
      .filter((c) => role !== 'TEACHER' || teacherStudents.some((s) => s.course === c.code))
      .map((c) => c.code);
  if (label === 'Nhà đầu tư') return role === 'INVESTOR' ? [investors[0]] : investors;
  if (/^(Giáo viên|Đầu mối nộp hồ sơ)/.test(label))
    return teachers
      .filter((t) => role !== 'INVESTOR' || t.investor === investors[0])
      .map((t) => t.name);
  if (/^(Xe đi kèm|Xe có thiết bị|Xe số tự động)/.test(label))
    return teachers.map((t) => t.vehicle);
  if (label === 'Học viên' || label === 'Học viên chưa có phiếu')
    return (role === 'INVESTOR' ? groupStudents : students).map(studentLabel);
  if (label === 'Vai trò') return [...PREVIEW_ROLES];
  if (label === 'Hạng') return ['B', 'B tự động', 'C1'];
  if (label === 'Kỳ') return ['DEMO-SH-12'];
  return [];
}
