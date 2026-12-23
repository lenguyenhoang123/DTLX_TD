// Thông tin trung tâm & nhà trường — nguồn sitev10 (lac.edu.vn),
// dùng cho trang login/landing công khai. Dữ liệu tĩnh, cập nhật
// thủ công khi trường xác nhận lại.

export const CENTER_INFO = {
  ten: 'Trung tâm Đào tạo và Sát hạch lái xe – Trường Cao đẳng Long An',
  diachi: 'Số 740 đường Đỗ Trình Thoại, Phường Long An, tỉnh Tây Ninh',
  dt: '0393 121 280 · 02723 871 242',
  email: 'cdla@lac.edu.vn',
} as const;

export const LEGAL_CHIPS = [
  'Nghị định 94/2026/NĐ-CP',
  'VBHN 27/VBHN-BXD',
  'Thông tư 108/2026/TT-BCA',
  'Số hoá hồ sơ trước 01/01/2027',
] as const;

// Thông báo tuyển sinh trên banner (TS() trong sitev10 — sửa được
// ở trang Hồ sơ online; bản React đọc tĩnh tại đây)
export const TS_COSO = [
  { id: 'TA', nhan: 'Phường Long An', dt: '0393 121 280' },
  { id: 'BL', nhan: 'Bến Lức', dt: '02723 871 242 · 02723 641 313' },
] as const;

export const TS_HOCPHI = [
  { hang: 'B số sàn', phi: 17000000 },
  { hang: 'C1', phi: 20000000 },
] as const;

export type PublicTrainingProgram = {
  duration_months?: number;
  total_hours?: number;
  theory_hours: number;
  practice_hours?: number;
};

export type PublicTrainingPrograms = Record<string, Record<string, PublicTrainingProgram>>;

export const TRAINING_PROGRAM_DEFAULTS = {
  B: { duration_months: 3, total_hours: 228, theory_hours: 152, practice_hours: 76 },
  'B.01': { duration_months: 2, total_hours: 196, theory_hours: 136, practice_hours: 60 },
  C1: { duration_months: 3, total_hours: 237, theory_hours: 152, practice_hours: 85 },
  A1: { duration_months: 1, total_hours: 12, theory_hours: 9, practice_hours: 3 },
  A: { duration_months: 1, total_hours: 32, theory_hours: 20, practice_hours: 12 },
} as const;

const PROGRAM_DISTANCE: Partial<Record<keyof typeof TRAINING_PROGRAM_DEFAULTS, number>> = {
  B: 1050,
  'B.01': 950,
  C1: 1050,
};

export const TRAINING_PROGRAM_NAMES = {
  B: 'B số sàn',
  'B.01': 'B số tự động',
  C1: 'C1',
  A1: 'Mô tô A1',
  A: 'Mô tô A',
} satisfies Record<keyof typeof TRAINING_PROGRAM_DEFAULTS, string>;

export function publicTrainingCards(programs: PublicTrainingPrograms = {}) {
  return Object.entries(TRAINING_PROGRAM_DEFAULTS).map(([key, defaults]) => {
    const code = key as keyof typeof TRAINING_PROGRAM_DEFAULTS;
    const aliases = code === 'B.01' ? ['B.01', 'B1', 'B TỰ ĐỘNG'] : code === 'B' ? ['B', 'B2'] : [code];
    const find = (layer: Record<string, PublicTrainingProgram> = {}) =>
      Object.entries(layer).find(([id]) => aliases.includes(id.trim().toUpperCase()))?.[1];
    const general = { ...defaults, ...find(programs['']) };
    const campuses = Object.keys(programs).filter(Boolean).sort().flatMap((campus) => {
      const specific = find(programs[campus]);
      return specific ? [{ campus, ...general, ...specific }] : [];
    });
    return { code, name: TRAINING_PROGRAM_NAMES[code], ...general, km: PROGRAM_DISTANCE[code], campuses };
  });
}

export const LAC_INFO = {
  slogan: 'Tận tâm – Tin tưởng – Thực tài',
  ten: 'Trường Cao đẳng Long An',
  chuquan: 'UBND tỉnh Tây Ninh',
  tru: 'Số 60 Quốc lộ 1A, Phường Long An, tỉnh Tây Ninh',
  dt: '0723.827.694',
  email: 'cdla@lac.edu.vn',
  web: 'https://lac.edu.vn',
  fb: 'https://www.facebook.com/CaodangLongAn.LAC/',
  bgh: [
    ['Hiệu trưởng', 'Lê Quốc Hùng'],
    ['Phó Hiệu trưởng', 'Lê Minh Tâm'],
    ['Phó Hiệu trưởng – Giám đốc Cơ sở Bến Lức', 'Phạm Văn Thịnh'],
    ['Phó Hiệu trưởng – Giám đốc Cơ sở Đức Hòa', 'Đào Văn Hon'],
  ],
  phong: [
    'Tổ chức – Hành chính',
    'Đào tạo',
    'Kế hoạch – Tài chính',
    'Công tác HSSV',
    'Thanh tra, Khảo thí và Bảo đảm chất lượng',
    'Trung tâm Đào tạo lái xe',
  ],
  khoa: [
    'Kinh tế – CNTT',
    'Điện – Điện tử',
    'May và Thiết kế thời trang',
    'Cơ khí',
    'Sư phạm',
    'Nông nghiệp',
    'Khoa học cơ bản',
  ],
  ttlx: [
    'Ban Giám đốc trung tâm',
    'Tuyển sinh – tiếp nhận hồ sơ',
    'Hồ sơ – báo cáo Sở Xây dựng',
    'Đào tạo lý thuyết, cabin',
    'Đào tạo thực hành – giáo viên, xe tập lái, DAT',
    'Sân sát hạch',
    'Kế toán – thu học phí, lệ phí',
  ],
  daotao: 'Ô tô hạng B, C1, D; mô tô hạng A1',
  sathach: 'Tổ chức sát hạch lái xe mô tô hạng A1',
  tsDt: '02723 641 313 · 02723 871 242',
  coso: [
    ['Cơ sở Bến Lức', 'Số 277 QL1A, ấp Bến Lức 10, xã Bến Lức', '02723 871 242 · 0941 103 070'],
    ['Cơ sở Đức Hòa', 'Số 180A Đường 3/2, xã Hậu Nghĩa', '0272 3851 617'],
    ['Cơ sở Cần Giuộc', 'Số 97 ĐT835, xã Cần Giuộc', '0272 3894 315'],
    ['Cơ sở Đồng Tháp Mười', 'QL62, phường Kiến Tường', '0272 3840 198'],
  ],
  quanly: [
    ['Quản lý đào tạo, giấy phép xe tập lái', 'Sở Xây dựng tỉnh Tây Ninh'],
    ['Sát hạch, cấp giấy phép lái xe', 'Phòng CSGT – Công an tỉnh Tây Ninh'],
    ['Chủ quản nhà trường', 'UBND tỉnh Tây Ninh'],
  ],
  cancu: [
    'Luật Trật tự, an toàn giao thông đường bộ số 36/2024/QH15 (hiệu lực 01/01/2025)',
    'Nghị định 94/2026/NĐ-CP về đào tạo, sát hạch lái xe (31/3/2026)',
    'Thông tư 14/2025/TT-BXD về đào tạo lái xe, sửa đổi bởi Thông tư 17/2026/TT-BXD',
    'Thông tư 108/2026/TT-BCA về sát hạch, cấp giấy phép lái xe (29/6/2026, hiệu lực 01/7/2026, thay thế Thông tư 12/2025/TT-BCA)',
    'Nghị quyết 202/2025/QH15 sắp xếp tỉnh: Long An nhập vào Tây Ninh từ 01/7/2025',
  ],
} as const;

export type GalleryItem = { img: string; caption: string };

export const LAC_GALLERY: GalleryItem[] = [
  { img: 'tuyensinh', caption: 'Phòng tuyển sinh – ĐT 02723 641 313 · 02723 871 242' },
  { img: 'san', caption: 'Sân tập sa hình' },
  { img: 'xe', caption: 'Xe tập lái hạng B, C1 trên sân' },
  { img: 'daxe', caption: 'Đội xe tập lái ô tô con và ô tô tải' },
  { img: 'hoitruong', caption: 'Hội trường học lý thuyết, tuyên truyền an toàn giao thông' },
];
