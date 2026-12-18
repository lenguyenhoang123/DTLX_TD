// CN-B02 — nội dung tham chiếu mô hình ĐTLX theo index.html khách
// hàng (vCocau): 5 mảng nghiệp vụ + ma trận RACI theo quy trình.
// Đây là định nghĩa nghiệp vụ cố định của sản phẩm (khách hàng viết
// sẵn trong bản mẫu), KHÔNG phải dữ liệu đơn vị/nhân sự — dữ liệu đó
// đọc từ API org-units.
import type { UserRole } from '@/api/models';
import { ROLE_LABELS } from '@/auth/permissions';

export interface OrgMang {
  key: string;
  title: string;
  chucNang: string;
  nhiemVu: string[];
  roles: UserRole[];
}

/** 5 mảng nghiệp vụ Trung tâm ĐTLX — TT_MANG trong index.html. */
export const ORG_MANG: readonly OrgMang[] = [
  {
    key: 'bgd',
    title: 'Ban Giám đốc trung tâm',
    chucNang: 'Điều hành, quản lý và chịu trách nhiệm hoạt động của trung tâm trước Ban Giám hiệu.',
    nhiemVu: [
      'Xây dựng kế hoạch tuyển sinh, đào tạo theo lưu lượng được cấp',
      'Phân công, kiểm tra các bộ phận; quản lý đối tác xe hợp đồng',
      'Duyệt chi trong hạn mức; đề xuất Hiệu trưởng duyệt khoản lớn',
      'Báo cáo định kỳ Ban Giám hiệu, Hội đồng trường',
    ],
    roles: ['DIRECTOR', 'TRAINING_DIRECTOR'],
  },
  {
    key: 'tuyensinh',
    title: 'Bộ phận tuyển sinh',
    chucNang: 'Tư vấn, tiếp nhận học viên, quản lý nguồn tuyển sinh.',
    nhiemVu: [
      'Tư vấn tại phòng tuyển sinh, điện thoại, fanpage, Zalo',
      'Tiếp nhận và xử lý hồ sơ online',
      'Theo dõi lưu lượng còn lại của từng khoá',
      'Cập nhật thông báo tuyển sinh, học phí',
    ],
    roles: ['ADMISSIONS_STAFF'],
  },
  {
    key: 'hoso',
    title: 'Bộ phận hồ sơ – đào tạo',
    chucNang: 'Kiểm tra hồ sơ, lập kế hoạch học, quản lý tiến độ.',
    nhiemVu: [
      'Kiểm tra giấy tờ, nhập hồ sơ lên hệ thống của Cục',
      'Lập báo cáo 1 gửi Sở Xây dựng trước khai giảng',
      'Theo dõi giờ học trực tuyến, cabin, DAT',
      'Xét điều kiện tốt nghiệp',
    ],
    roles: ['DOCUMENT_STAFF'],
  },
  {
    key: 'giaovien',
    title: 'Bộ phận giáo viên',
    chucNang: 'Giáo viên lý thuyết, giáo viên thực hành, quản lý xe tập lái.',
    nhiemVu: [
      'Phân công giáo viên, chia giờ cabin – DAT',
      'Theo dõi giấy chứng nhận giáo viên',
      'Quản lý xe tập lái, giấy phép xe tập lái, thiết bị DAT',
      'Đăng ký giờ tập sân sát hạch',
    ],
    roles: ['TEACHER_LEADER', 'TECHNICIAN'],
  },
  {
    key: 'sathach',
    title: 'Bộ phận thi và sát hạch',
    chucNang: 'Phối hợp tổ chức kiểm tra, thi tốt nghiệp và sát hạch theo thẩm quyền.',
    nhiemVu: [
      'Tổ chức kiểm tra tốt nghiệp',
      'Lập hồ sơ đề nghị sát hạch, danh sách dự sát hạch gửi Phòng CSGT',
      'Thu lệ phí sát hạch, theo dõi thi lại, bảo lưu',
      'Tổng hợp kết quả, tỷ lệ đạt',
    ],
    roles: ['EXAM_STAFF', 'ADMIN_STAFF'],
  },
];

export const RACI_COLS: readonly [string, string][] = [
  ['hdt', 'HĐ trường'],
  ['bgh', 'Ban GH'],
  ['bgd', 'BGĐ TT'],
  ['tuyensinh', 'Tuyển sinh'],
  ['hoso', 'Hồ sơ – ĐT'],
  ['giaovien', 'GV – xe'],
  ['sathach', 'Thi – SH'],
  ['khtc', 'KH-TC'],
  ['tt', 'Thanh tra'],
];

export type RaciLetter = 'TH' | 'PD' | 'PH' | 'GS';

/** Ma trận phân công theo quy trình — RACI trong index.html. */
export const ORG_RACI: readonly { task: string; cells: Record<string, RaciLetter> }[] = [
  { task: 'Kế hoạch tuyển sinh, lưu lượng', cells: { hdt: 'GS', bgh: 'PD', bgd: 'TH', tuyensinh: 'PH', khtc: 'PH' } },
  { task: '1. Tiếp nhận hồ sơ (cả online)', cells: { bgd: 'GS', tuyensinh: 'TH', hoso: 'PH', khtc: 'PH' } },
  { task: '2. Báo cáo 1 – gửi Sở Xây dựng', cells: { bgh: 'PD', bgd: 'GS', hoso: 'TH' } },
  { task: '3–4. Lý thuyết, cabin, DAT', cells: { bgd: 'GS', hoso: 'TH', giaovien: 'TH' } },
  { task: '5. Kiểm tra tốt nghiệp', cells: { bgh: 'PD', bgd: 'TH', hoso: 'PH', giaovien: 'PH', sathach: 'TH', tt: 'GS' } },
  { task: '6–7. Đăng ký, đưa đi sát hạch', cells: { bgh: 'PD', bgd: 'GS', sathach: 'TH', khtc: 'PH', tt: 'GS' } },
  { task: '8. Thi lại, bảo lưu', cells: { bgd: 'GS', sathach: 'TH', khtc: 'PH' } },
  { task: 'Xe tập lái, giấy phép xe tập lái', cells: { bgh: 'PD', bgd: 'GS', giaovien: 'TH', khtc: 'PH' } },
  { task: 'Thu học phí, lệ phí; duyệt chi', cells: { hdt: 'GS', bgh: 'PD', bgd: 'PD', khtc: 'TH', tt: 'GS' } },
];

export const RACI_LEGEND = 'TH: thực hiện · PD: phê duyệt, ký · PH: phối hợp · GS: giám sát.';

export function roleLabel(r: UserRole): string {
  return ROLE_LABELS[r] ?? r;
}
