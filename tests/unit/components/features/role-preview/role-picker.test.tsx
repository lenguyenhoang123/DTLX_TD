import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { customerRolesForModel } from '@/configs/html-fidelity';
import { RolePicker } from '@/components/features/role-preview/RolePicker';
import { demoPeople, demoPersonPage, rolePickerGroups } from '@/components/features/role-preview/role-picker-model';
import { DemoPersonPortal } from '@/components/features/training/DemoPersonPortal';
import { sampleRecords } from '@/components/features/training/demo-fixtures';
import { EMPTY_RECORDS } from '@/components/features/training/domain';

// YC-02, bảng chi tiết theo thứ tự trình bày của bản trường.
const expectedSchool = [
  ['Hội đồng trường', [
    ['Chủ tịch Hội đồng trường', 'Quyết nghị chủ trương, giám sát Hiệu trưởng và hoạt động Trung tâm ĐTLX'],
    ['Thành viên Hội đồng trường', 'Theo dõi nghị quyết, chỉ số giám sát, báo cáo được cấp quyền'],
  ]],
  ['Ban Giám hiệu', [
    ['Hiệu trưởng', 'Điều hành chung, chủ tài khoản, duyệt chi lớn, ký báo cáo gửi Sở Xây dựng'],
    ['Phó Hiệu trưởng phụ trách đào tạo lái xe', 'Chỉ đạo Trung tâm ĐTLX, kế hoạch đào tạo, sát hạch, cơ sở Bến Lức'],
  ]],
  ['Phòng chức năng', [
    ['Phòng Đào tạo', 'Kế hoạch, chương trình, tiến độ đào tạo toàn trường'],
    ['Phòng Kế hoạch – Tài chính', 'Thu học phí, lệ phí, chi, lương, ngân sách, công nợ'],
    ['Phòng Thanh tra, Khảo thí và BĐCL', 'Giám sát kiểm tra tốt nghiệp, sát hạch, chất lượng đào tạo'],
  ]],
  ['Trung tâm Đào tạo lái xe', [
    ['Giám đốc Trung tâm ĐTLX', 'Điều hành, quản lý, chịu trách nhiệm hoạt động'],
    ['Phó Giám đốc Trung tâm', 'Kế hoạch đào tạo, tiến độ, tốt nghiệp, sát hạch'],
    ['Bộ phận tuyển sinh', 'Tư vấn, tiếp nhận học viên, hồ sơ online, nguồn tuyển sinh'],
    ['Bộ phận hồ sơ – đào tạo', 'Kiểm tra hồ sơ, báo cáo 1, kế hoạch học, quản lý tiến độ'],
    ['Bộ phận giáo viên', 'Giáo viên lý thuyết, thực hành, chia giờ cabin – DAT'],
    ['Quản lý xe tập lái', 'Xe tập lái, giấy phép xe tập lái, DAT, cabin'],
    ['Bộ phận thi và sát hạch', 'Kiểm tra tốt nghiệp, đăng ký sát hạch, thi lại, giờ tập sân'],
    ['Hỗ trợ hành chính – CSKH', 'Liên hệ học viên, nhắc lịch, thi lại'],
  ]],
  ['Đối tác và người học', [
    ['Đối tác xe hợp đồng', 'Xe, giáo viên, học viên, phiếu nộp của nhóm mình'],
    ['Giáo viên', 'Học viên được phân công, đăng ký giờ tập (điện thoại)'],
    ['Học viên', 'Tiến độ, lịch sát hạch, khoản phải đóng (điện thoại)'],
  ]],
  ['Hệ thống', [
    ['Quản trị hệ thống', 'Tài khoản, phân quyền, cấu hình, nhật ký'],
  ]],
];

describe('Màn hình chọn vai trò xem thử', () => {
  it('hiện đủ 19 thẻ với đúng nhóm, thứ tự, tên và mô tả của YC-02', () => {
    const html = renderToStaticMarkup(
      <RolePicker model="SCHOOL_ATTACHED" records={sampleRecords()} onEnter={vi.fn()} onSample={vi.fn()} onExit={vi.fn()} />,
    );
    const groups = [...html.matchAll(/<section[^>]*data-group[^>]*>(.*?)<\/section>/gs)];
    expect(groups.map(([, group]) => [
      group.match(/<h2[^>]*>(.*?)<\/h2>/)?.[1],
      [...group.matchAll(/<strong>(.*?)<\/strong><small>(.*?)<\/small>/gs)]
        .map(([, title, description]) => [title, description]),
    ])).toEqual(expectedSchool);
  });

  it('chỉ hiện Chủ sở hữu trung tâm ở bản độc lập và khớp danh sách cấu hình', () => {
    for (const model of ['SCHOOL_ATTACHED', 'INDEPENDENT'] as const) {
      const roles = rolePickerGroups(model).flatMap((group) => group.roles.map(([role]) => role));
      expect([...roles].sort()).toEqual([...customerRolesForModel(model)].sort());
      expect(roles.includes('OWNER')).toBe(model === 'INDEPENDENT');
    }
  });

  it('hiện đúng ba ô chọn người và dùng dữ liệu mẫu trong từng ô', () => {
    const records = sampleRecords();
    const html = renderToStaticMarkup(
      <RolePicker model="SCHOOL_ATTACHED" records={records} onEnter={vi.fn()} onSample={vi.fn()} onExit={vi.fn()} />,
    );
    expect(html.match(/<article/g)).toHaveLength(19);
    expect(html.match(/<select/g)).toHaveLength(3);
    expect(html).toContain('Chọn người – Đối tác xe hợp đồng');
    expect(html).toContain('Chọn người – Giáo viên');
    expect(html).toContain('Chọn người – Học viên');
    for (const role of ['INVESTOR', 'TEACHER', 'STUDENT'] as const) {
      for (const person of demoPeople(records, role)) expect(html).toContain(person.name);
    }
  });

  it('hiện thông báo thiếu dữ liệu trong ba thẻ và vẫn hiện các vai trò khác', () => {
    const html = renderToStaticMarkup(
      <RolePicker model="SCHOOL_ATTACHED" records={EMPTY_RECORDS} onEnter={vi.fn()} onSample={vi.fn()} onExit={vi.fn()} />,
    );
    expect(html.match(/Chưa có dữ liệu/g)).toHaveLength(3);
    expect(html.match(/<button [^>]*\sdisabled=""/g)).toHaveLength(3);
    expect(html).toContain('Quản trị hệ thống');
  });

  it.each([
    ['INVESTOR', 'my-group'],
    ['TEACHER', 'my-teaching'],
    ['STUDENT', 'my-learning'],
  ] as const)('hiện dữ liệu theo người được chọn trong cổng %s', (role, page) => {
    const records = sampleRecords();
    const [other, person] = demoPeople(records, role);
    expect(demoPersonPage(role)).toBe(page);
    const html = renderToStaticMarkup(<DemoPersonPortal records={records} person={person} />);
    expect(html).toContain(person.name);
    expect(html).toContain('Học viên mẫu 02');
    expect(html).not.toContain(other.name);
    expect(html).not.toContain('Học viên mẫu 01');
  });
});
