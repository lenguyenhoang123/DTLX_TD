// Nội dung nghiệp vụ và cơ cấu tham chiếu từ index(6).html: vCocau, TT_MANG, RACI.
// Nhân sự, trạng thái và ID đơn vị được lấy từ API, không dùng dữ liệu demo.
import type { ListOrgUnits200DataItem as Unit } from '@/api/models';

export const departments = [
  'Phòng Tổ chức – Hành chính',
  'Phòng Đào tạo',
  'Phòng Kế hoạch – Tài chính',
  'Phòng Công tác HSSV',
  'Phòng Thanh tra, Khảo thí và Bảo đảm chất lượng',
] as const;
export const faculties = [
  'Khoa Kinh tế – CNTT',
  'Khoa Điện – Điện tử',
  'Khoa May và Thiết kế thời trang',
  'Khoa Cơ khí',
  'Khoa Sư phạm',
  'Khoa Nông nghiệp',
  'Khoa Khoa học cơ bản',
] as const;
export const campuses = [
  'Cơ sở Bến Lức',
  'Cơ sở Đức Hòa',
  'Cơ sở Cần Giuộc',
  'Cơ sở Đồng Tháp Mười',
] as const;

export const campusAddresses = {
  'Cơ sở Bến Lức': 'Số 277 QL1A, ấp Bến Lức 10, xã Bến Lức',
  'Cơ sở Đức Hòa': 'Số 180A Đường 3/2, xã Hậu Nghĩa',
  'Cơ sở Cần Giuộc': 'Số 97 ĐT835, xã Cần Giuộc',
  'Cơ sở Đồng Tháp Mười': 'QL62, phường Kiến Tường',
} as const;

export const workAreas = [
  {
    title: 'Ban Giám đốc trung tâm',
    description:
      'Điều hành, quản lý và chịu trách nhiệm hoạt động của trung tâm trước Ban Giám hiệu.',
    duties: [
      'Xây dựng kế hoạch tuyển sinh, đào tạo theo lưu lượng được cấp',
      'Phân công, kiểm tra các bộ phận; quản lý đối tác xe hợp đồng',
      'Duyệt chi trong hạn mức; đề xuất Hiệu trưởng duyệt khoản lớn',
      'Báo cáo định kỳ Ban Giám hiệu, Hội đồng trường',
    ],
    roles: ['Giám đốc Trung tâm ĐTLX', 'Phó Giám đốc Trung tâm'],
  },
  {
    title: 'Bộ phận tuyển sinh',
    description: 'Tư vấn, tiếp nhận học viên, quản lý nguồn tuyển sinh.',
    duties: [
      'Tư vấn tại phòng tuyển sinh, điện thoại, fanpage, Zalo',
      'Tiếp nhận và xử lý hồ sơ online',
      'Theo dõi lưu lượng còn lại của từng khoá',
      'Cập nhật thông báo tuyển sinh, học phí',
    ],
    roles: ['Bộ phận tuyển sinh'],
  },
  {
    title: 'Bộ phận hồ sơ – đào tạo',
    description: 'Kiểm tra hồ sơ, lập kế hoạch học, quản lý tiến độ.',
    duties: [
      'Kiểm tra giấy tờ, nhập hồ sơ lên hệ thống của Cục',
      'Lập báo cáo 1 gửi Sở Xây dựng trước khai giảng',
      'Theo dõi giờ học trực tuyến, cabin, DAT',
      'Xét điều kiện tốt nghiệp',
    ],
    roles: ['Bộ phận hồ sơ – đào tạo'],
  },
  {
    title: 'Bộ phận giáo viên',
    description: 'Giáo viên lý thuyết, giáo viên thực hành, quản lý xe tập lái.',
    duties: [
      'Phân công giáo viên, chia giờ cabin – DAT',
      'Theo dõi giấy chứng nhận giáo viên',
      'Quản lý xe tập lái, giấy phép xe tập lái, thiết bị DAT',
      'Đăng ký giờ tập sân sát hạch',
    ],
    roles: ['Bộ phận giáo viên', 'Quản lý xe tập lái'],
  },
  {
    title: 'Bộ phận thi và sát hạch',
    description: 'Phối hợp tổ chức kiểm tra, thi tốt nghiệp và sát hạch theo thẩm quyền.',
    duties: [
      'Tổ chức kiểm tra tốt nghiệp',
      'Lập hồ sơ đề nghị sát hạch, danh sách dự sát hạch gửi Phòng CSGT',
      'Thu lệ phí sát hạch, theo dõi thi lại, bảo lưu',
      'Tổng hợp kết quả, tỷ lệ đạt',
    ],
    roles: ['Bộ phận thi và sát hạch', 'Hỗ trợ hành chính – CSKH'],
  },
] as const;

export const responsibilityColumns = [
  'HĐ trường',
  'Ban GH',
  'BGĐ TT',
  'Tuyển sinh',
  'Hồ sơ – ĐT',
  'GV – xe',
  'Thi – SH',
  'KH-TC',
  'Thanh tra',
] as const;
export const responsibilityRows = [
  {
    task: 'Kế hoạch tuyển sinh, lưu lượng',
    cells: ['GS', 'PD', 'TH', 'PH', '', '', '', 'PH', ''],
  },
  {
    task: '1. Tiếp nhận hồ sơ (cả online)',
    cells: ['', '', 'GS', 'TH', 'PH', '', '', 'PH', ''],
  },
  {
    task: '2. Báo cáo 1 – gửi Sở Xây dựng',
    cells: ['', 'PD', 'GS', '', 'TH', '', '', '', ''],
  },
  {
    task: '3–4. Lý thuyết, cabin, DAT',
    cells: ['', '', 'GS', '', 'TH', 'TH', '', '', ''],
  },
  {
    task: '5. Kiểm tra tốt nghiệp',
    cells: ['', 'PD', 'TH', '', 'PH', 'PH', 'TH', '', 'GS'],
  },
  {
    task: '6–7. Đăng ký, đưa đi sát hạch',
    cells: ['', 'PD', 'GS', '', '', '', 'TH', 'PH', 'GS'],
  },
  {
    task: '8. Thi lại, bảo lưu',
    cells: ['', '', 'GS', '', '', '', 'TH', 'PH', ''],
  },
  {
    task: 'Xe tập lái, giấy phép xe tập lái',
    cells: ['', 'PD', 'GS', '', '', 'TH', '', 'PH', ''],
  },
  {
    task: 'Thu học phí, lệ phí; duyệt chi',
    cells: ['GS', 'PD', 'PD', '', '', '', '', 'TH', 'GS'],
  },
] as const;

export function normalizeOrgName(value: string): string {
  return value
    .toLocaleLowerCase('vi')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function findReferenceUnit(
  units: Unit[],
  label: string,
  kind?: string,
  aliases: string[] = [],
): Unit | undefined {
  const names = new Set([label, ...aliases].map(normalizeOrgName));
  const candidates = units.filter((unit) => unit.is_active && (!kind || unit.kind === kind));
  const matches = candidates.filter((unit) => names.has(normalizeOrgName(unit.name)));
  return matches.length === 1 ? matches[0] : undefined;
}

/** Walk the real hierarchy; visited IDs also make this safe for stale cyclic data. */
export function orgSubtreeIds(units: Unit[], rootId: string): Set<string> {
  const children = new Map<string, string[]>();
  const ordered = [...units].sort(
    (a, b) => b.display_order - a.display_order || b.name.localeCompare(a.name),
  );
  for (const unit of ordered) {
    if (!unit.parent_id) continue;
    const siblings = children.get(unit.parent_id) ?? [];
    siblings.push(unit.id);
    children.set(unit.parent_id, siblings);
  }
  const seen = new Set<string>();
  const pending = [rootId];
  while (pending.length) {
    const id = pending.pop();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    pending.push(...(children.get(id) ?? []));
  }
  return seen;
}

export function schoolPersonnelGroups(units: Unit[]) {
  const definitions = [
    { title: 'Hội đồng trường', kind: 'BOARD', aliases: [], descendants: false },
    { title: 'Ban Giám hiệu', kind: 'EXECUTIVE', aliases: ['Ban giám hiệu nhà trường'], descendants: false },
    { title: 'Trung tâm Đào tạo lái xe', kind: 'CENTER', aliases: ['Trung tâm ĐTLX'], descendants: true },
  ];
  return definitions.map(({ title, kind, aliases, descendants }) => {
    const root = findReferenceUnit(units, title, kind, aliases);
    if (!root) return { title, units: [] };
    const ids = descendants ? orgSubtreeIds(units, root.id) : new Set([root.id]);
    const byId = new Map(units.map((unit) => [unit.id, unit]));
    return {
      title,
      units: Array.from(ids)
        .map((id) => byId.get(id))
        .filter((unit): unit is Unit => Boolean(unit?.is_active)),
    };
  });
}

export type LiveOrgNode = { unit: Unit; children: LiveOrgNode[]; missingParent?: boolean };

/** Build the live forest without dropping rows with missing or legacy cyclic parents. */
export function buildLiveOrgForest(units: Unit[]): LiveOrgNode[] {
  const sorted = [...units].sort(
    (a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name, 'vi'),
  );
  const byId = new Map(sorted.map((unit) => [unit.id, unit]));
  const children = new Map<string, Unit[]>();
  for (const unit of sorted) {
    if (!unit.parent_id || !byId.has(unit.parent_id) || unit.parent_id === unit.id) continue;
    const group = children.get(unit.parent_id) ?? [];
    group.push(unit);
    children.set(unit.parent_id, group);
  }
  const visited = new Set<string>();
  function visit(unit: Unit): LiveOrgNode | undefined {
    if (visited.has(unit.id)) return;
    visited.add(unit.id);
    return {
      unit,
      children: (children.get(unit.id) ?? []).map(visit).filter((node) => node !== undefined),
      missingParent: Boolean(unit.parent_id && !byId.has(unit.parent_id)),
    };
  }
  const roots = sorted.filter(
    (unit) => !unit.parent_id || unit.parent_id === unit.id || !byId.has(unit.parent_id),
  );
  const forest = roots.map(visit).filter((node) => node !== undefined);
  for (const unit of sorted) {
    const detached = visit(unit);
    if (detached) forest.push(detached);
  }
  return forest;
}

const AREA_ALIASES: Record<string, string[]> = {
  'Bộ phận giáo viên': ['Bộ phận giáo viên – kỹ thuật'],
  'Bộ phận thi và sát hạch': ['Bộ phận thi – sát hạch'],
};

/** Năm mảng của Trung tâm kèm đơn vị thật. Ban Giám đốc chưa có đơn vị riêng thì là chính Trung tâm. */
export function centerAreas(units: Unit[]) {
  const center = findReferenceUnit(units, 'Trung tâm Đào tạo lái xe', 'CENTER', ['Trung tâm ĐTLX']);
  return workAreas.map((area, i) => ({
    title: area.title,
    description: area.description,
    unit: findReferenceUnit(units, area.title, undefined, AREA_ALIASES[area.title])
      ?? (i === 0 ? center : undefined),
  }));
}
