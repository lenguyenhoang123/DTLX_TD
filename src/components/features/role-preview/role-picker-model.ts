import type { UserRole } from '@/api/models';
import { customerRolesForModel, type HtmlMenuModel } from '@/configs/html-fidelity';
import type { DemoPerson, DemoPersonRole } from '../training/preview-store';
import type { Records } from '../training/domain';

const groups = [
  {
    id: 'council',
    title: 'Hội đồng trường',
    roles: [
      ['BOARD_CHAIRMAN', 'Quyết nghị chủ trương, giám sát Hiệu trưởng và hoạt động Trung tâm ĐTLX'],
      ['BOARD_MEMBER', 'Theo dõi nghị quyết, chỉ số giám sát, báo cáo được cấp quyền'],
    ],
  },
  {
    id: 'leadership',
    title: 'Ban Giám hiệu',
    roles: [
      ['PRINCIPAL', 'Điều hành chung, chủ tài khoản, duyệt chi lớn, ký báo cáo gửi Sở Xây dựng'],
      ['VICE_PRINCIPAL', 'Chỉ đạo Trung tâm ĐTLX, kế hoạch đào tạo, sát hạch, cơ sở Bến Lức'],
    ],
  },
  {
    id: 'departments',
    title: 'Phòng chức năng',
    roles: [
      ['ACADEMIC_DEPARTMENT', 'Kế hoạch, chương trình, tiến độ đào tạo toàn trường'],
      ['ACCOUNTANT', 'Thu học phí, lệ phí, chi, lương, ngân sách, công nợ'],
      ['INSPECTION_STAFF', 'Giám sát kiểm tra tốt nghiệp, sát hạch, chất lượng đào tạo'],
    ],
  },
  {
    id: 'center',
    title: 'Trung tâm Đào tạo lái xe',
    roles: [
      ['OWNER', 'Theo dõi hoạt động và tài chính của trung tâm'],
      ['DIRECTOR', 'Điều hành, quản lý, chịu trách nhiệm hoạt động'],
      ['TRAINING_DIRECTOR', 'Kế hoạch đào tạo, tiến độ, tốt nghiệp, sát hạch'],
      ['ADMISSIONS_STAFF', 'Tư vấn, tiếp nhận học viên, hồ sơ online, nguồn tuyển sinh'],
      ['DOCUMENT_STAFF', 'Kiểm tra hồ sơ, báo cáo 1, kế hoạch học, quản lý tiến độ'],
      ['TEACHER_LEADER', 'Giáo viên lý thuyết, thực hành, chia giờ cabin – DAT'],
      ['TECHNICIAN', 'Xe tập lái, giấy phép xe tập lái, DAT, cabin'],
      ['EXAM_STAFF', 'Kiểm tra tốt nghiệp, đăng ký sát hạch, thi lại, giờ tập sân'],
      ['ADMIN_STAFF', 'Liên hệ học viên, nhắc lịch, thi lại'],
    ],
  },
  {
    id: 'people',
    title: 'Đối tác và người học',
    roles: [
      ['INVESTOR', 'Xe, giáo viên, học viên, phiếu nộp của nhóm mình'],
      ['TEACHER', 'Học viên được phân công, đăng ký giờ tập (điện thoại)'],
      ['STUDENT', 'Tiến độ, lịch sát hạch, khoản phải đóng (điện thoại)'],
    ],
  },
  {
    id: 'system',
    title: 'Hệ thống',
    roles: [
      ['SYSTEM_ADMIN', 'Tài khoản, phân quyền, cấu hình, nhật ký'],
    ],
  },
] as const satisfies readonly {
  id: string;
  title: string;
  roles: readonly (readonly [UserRole, string])[];
}[];

export function rolePickerGroups(model: HtmlMenuModel) {
  const allowed = new Set(customerRolesForModel(model));
  return groups
    .map(({ id, title, roles }) => ({ id, title, roles: roles.filter(([role]) => allowed.has(role)) }))
    .filter(({ roles }) => roles.length > 0);
}

const personPortals = {
  INVESTOR: { entity: 'investors', page: 'my-group' },
  TEACHER: { entity: 'teachers', page: 'my-teaching' },
  STUDENT: { entity: 'students', page: 'my-learning' },
} as const satisfies Record<DemoPersonRole, { entity: keyof Records; page: string }>;

export function isDemoPersonRole(role: UserRole | null): role is DemoPersonRole {
  return role !== null && Object.hasOwn(personPortals, role);
}

export function demoPersonPage(role: DemoPersonRole) {
  return personPortals[role].page;
}

export function demoPeople(records: Records, role: DemoPersonRole): DemoPerson[] {
  return records[personPortals[role].entity].flatMap(({ id, values }) =>
    values.name?.trim() ? [{ role, id, name: values.name }] : [],
  );
}

/** Tên kèm xe của giáo viên, bước của học viên để phân biệt người trùng tên. */
export function demoPersonLabel(records: Records, { role, id, name }: DemoPerson): string {
  const values = records[personPortals[role].entity].find((row) => row.id === id)?.values;
  const detail = role === 'TEACHER'
    ? records.vehicles.find((row) => row.id === values?.vehicle)?.values.plate
    : role === 'STUDENT' ? values?.stage : undefined;
  return detail ? `${name} · ${detail}` : name;
}

