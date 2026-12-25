import { expect, it } from 'vitest';
import { overviewTasks } from '@/components/features/admin/dashboard/overview-tasks';
import { studentAlertRows } from '@/components/features/admin/student-alert-rows';
import type { InstructorAlert, StudentAlertsGroups, VehicleAlert, WorkSummary200Data } from '@/api/models';

it('dựng việc cần xử lý theo câu chữ mẫu, gấp đứng trước, bấm mở đúng khoá', () => {
  const tasks = overviewTasks({
    today: '2026-12-24',
    investorNames: new Map([['n1', 'Đội xe An Bình']]),
    receiver: 'Sở Xây dựng tỉnh A',
    vehicles: [
      { vehicle_id: 'v1', plate_number: '62A-001', alert_type: 'permit', expires_at: '2027-01-03', investor_id: 'n1' },
      { vehicle_id: 'v2', plate_number: '62A-002', alert_type: 'permit', expires_at: '2026-12-01', investor_id: 'n1' },
    ] as VehicleAlert[],
    instructors: [{ instructor_id: 'g1', full_name: 'Giáo viên A', expires_at: '2027-01-10' }] as InstructorAlert[],
    work: {
      dat_attention: 2,
      instructors_off_with_students: [{ instructor_id: 'g2', full_name: 'Giáo viên B', students: 4 }],
      report1_due_courses: [{ course_id: 'c1', code: 'K01', name: 'Khoá B K01', start_date: '2026-12-28' }],
    } as WorkSummary200Data,
    urgentStudents: 3,
  });
  expect(tasks.map((t) => [t.level, t.title, t.sub, t.page])).toEqual([
    ['bad', 'Xe 62A-002 hết hạn giấy phép xe tập lái', 'Hết hạn từ 01/12/2026 · Đội xe An Bình · không tính lưu lượng', 'inspections'],
    ['bad', 'Khoá B K01 khai giảng 28/12/2026 chưa gửi báo cáo 1', 'Xuất báo cáo 1 gửi Sở Xây dựng tỉnh A', 'courses'],
    ['bad', '3 cảnh báo gấp về hồ sơ học viên', 'Sức khoẻ hết hạn, vi phạm, quá hạn bảo lưu', 'alerts'],
    ['warn', 'Xe 62A-001 sắp hết hạn giấy phép (10 ngày)', 'Đội xe An Bình · chủ xe đi đăng kiểm, nộp lại giấy tờ', 'inspections'],
    ['warn', '2 xe có thiết bị DAT cần kiểm tra', 'Kiểm tra dữ liệu DAT', 'vehicles'],
    ['warn', 'Giáo viên B đã nghỉ nhưng còn 4 học viên', 'Phân công giáo viên khác', 'teachers'],
    ['warn', 'Giấy chứng nhận Giáo viên A còn 17 ngày', 'Hạn 10/01/2027', 'teachers'],
  ]);
});

it('bảng cảnh báo học viên: Gấp trước Chú ý, lọc đúng loại', () => {
  const groups = {
    exam_absent: [{ enrollment_id: 'e1', severity: 'CHU_Y' }],
    health_check_expired: [{ enrollment_id: 'e2', severity: 'GAP' }],
  } as unknown as StudentAlertsGroups;
  expect(studentAlertRows(groups, '').map((r) => r.item.enrollment_id)).toEqual(['e2', 'e1']);
  expect(studentAlertRows(groups, 'exam_absent').map((r) => r.item.enrollment_id)).toEqual(['e1']);
});
