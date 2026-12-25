import type { InstructorAlert, VehicleAlert, WorkSummary200Data } from '@/api/models';
import { daysRemaining, fmtVnDate } from '@/components/features/admin/vehicles/vehicle-meta';

export type OverviewTask = { key: string; level: 'bad' | 'warn'; title: string; sub: string; page: string };

const VEHICLE_PAPERS: Record<string, [string, string]> = {
  inspection: ['Đăng kiểm xe', 'inspections'],
  insurance: ['Bảo hiểm xe', 'inspections'],
  rental: ['Hợp đồng thuê xe', 'vehicles'],
};

/** Việc cần xử lý ở Tổng quan, câu chữ và trang mở theo mẫu. Gấp đứng trước. */
export function overviewTasks({ vehicles = [], instructors = [], work, urgentStudents = 0, investorNames, receiver = '', today }: {
  vehicles?: readonly VehicleAlert[];
  instructors?: readonly InstructorAlert[];
  work?: WorkSummary200Data;
  urgentStudents?: number;
  investorNames: ReadonlyMap<string, string>;
  /** Cơ quan nhận Báo cáo 1. */
  receiver?: string;
  today?: string;
}): OverviewTask[] {
  const out: OverviewTask[] = [];
  const text = (parts: (string | undefined)[]) => parts.filter(Boolean).join(' · ');
  for (const v of vehicles) {
    const days = daysRemaining(v.expires_at, today) ?? v.days_left ?? 0;
    const expired = days < 0;
    const investor = investorNames.get(v.investor_id ?? '');
    const key = `v-${v.vehicle_id}-${v.alert_type}`;
    const level = expired ? 'bad' : 'warn';
    const paper = VEHICLE_PAPERS[v.alert_type ?? ''];
    if (paper)
      out.push({
        key, level, page: paper[1],
        title: `${paper[0]} ${v.plate_number ?? ''}${expired ? ' đã hết hạn' : ` còn ${days} ngày`}`,
        sub: investor ?? '',
      });
    else
      out.push({
        key, level, page: 'inspections',
        title: expired
          ? `Xe ${v.plate_number ?? ''} hết hạn giấy phép xe tập lái`
          : `Xe ${v.plate_number ?? ''} sắp hết hạn giấy phép (${days} ngày)`,
        sub: expired
          ? text([`Hết hạn từ ${fmtVnDate(v.expires_at)}`, investor, 'không tính lưu lượng'])
          : text([investor, 'chủ xe đi đăng kiểm, nộp lại giấy tờ']),
      });
  }
  if (work?.dat_attention)
    out.push({
      key: 'dat', level: 'warn', page: 'vehicles',
      title: `${work.dat_attention} xe có thiết bị DAT cần kiểm tra`, sub: 'Kiểm tra dữ liệu DAT',
    });
  for (const t of work?.instructors_off_with_students ?? [])
    out.push({
      key: `off-${t.instructor_id}`, level: 'warn', page: 'teachers',
      title: `${t.full_name} đã nghỉ nhưng còn ${t.students} học viên`, sub: 'Phân công giáo viên khác',
    });
  for (const i of instructors) {
    const days = daysRemaining(i.expires_at, today) ?? i.days_left ?? 0;
    out.push({
      key: `i-${i.instructor_id}`, level: days < 0 ? 'bad' : 'warn', page: 'teachers',
      title: `Giấy chứng nhận ${i.full_name ?? i.code ?? ''}${days < 0 ? ' hết hạn' : ` còn ${days} ngày`}`,
      sub: i.expires_at ? `Hạn ${fmtVnDate(i.expires_at)}` : '',
    });
  }
  for (const c of work?.report1_due_courses ?? [])
    out.push({
      key: `bc1-${c.course_id}`, level: 'bad', page: 'courses',
      title: `${c.name || c.code}${c.start_date ? ` khai giảng ${fmtVnDate(c.start_date)}` : ''} chưa gửi báo cáo 1`,
      sub: `Xuất báo cáo 1${receiver ? ` gửi ${receiver}` : ''}`,
    });
  if (urgentStudents)
    out.push({
      key: 'students', level: 'bad', page: 'alerts',
      title: `${urgentStudents} cảnh báo gấp về hồ sơ học viên`, sub: 'Sức khoẻ hết hạn, vi phạm, quá hạn bảo lưu',
    });
  return out.sort((a, b) => Number(a.level === 'warn') - Number(b.level === 'warn'));
}
