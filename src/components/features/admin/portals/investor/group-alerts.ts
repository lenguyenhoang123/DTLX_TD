import type { Instructor, StudentAlerts, Vehicle } from '@/api/models';
import { datStatusLabel, daysRemaining, fmtVnDate } from '@/components/features/admin/vehicles/vehicle-meta';

export interface GroupAlert {
  level: 'bad' | 'warn';
  title: string;
  detail: string;
}

/**
 * Cảnh báo của một nhóm: bốn loại hạn và thiết bị DAT của từng xe, giấy
 * chứng nhận từng giáo viên, và số cảnh báo gấp về hồ sơ học viên. Việc gấp
 * đứng trước.
 */
export function groupAlerts({ investor, vehicles, instructors, urgentStudents, warnDays, today }: {
  investor: string;
  vehicles: readonly Vehicle[];
  instructors: readonly Instructor[];
  urgentStudents: number;
  warnDays: number;
  today?: string;
}): GroupAlert[] {
  const out: GroupAlert[] = [];
  const left = (date?: string | null) => daysRemaining(date, today);
  const due = (name: string, date: string | null | undefined, detail: string) => {
    const days = left(date);
    if (days === null || days > warnDays) return;
    out.push({ level: days < 0 ? 'bad' : 'warn', title: `${name}${days < 0 ? ' đã hết hạn' : ` còn ${days} ngày`}`, detail });
  };
  for (const v of vehicles) {
    const permit = left(v.permit_expires_at);
    if (permit !== null && permit < 0)
      out.push({
        level: 'bad',
        title: `Xe ${v.plate_number} hết hạn giấy phép xe tập lái`,
        detail: `Hết hạn từ ${fmtVnDate(v.permit_expires_at)} · ${investor} · không tính lưu lượng`,
      });
    else if (permit !== null && permit <= warnDays)
      out.push({
        level: 'warn',
        title: `Xe ${v.plate_number} sắp hết hạn giấy phép (${permit} ngày)`,
        detail: `${investor} · chủ xe đi đăng kiểm, nộp lại giấy tờ`,
      });
    due(`Đăng kiểm xe ${v.plate_number}`, v.inspection_expires_at, investor);
    due(`Bảo hiểm xe ${v.plate_number}`, v.insurance_expires_at, investor);
    if (v.ownership_type === 'RENTED') due(`Hợp đồng thuê xe ${v.plate_number}`, v.rental_expires_at, investor);
    if (v.dat_status !== 'ACTIVE')
      out.push({
        level: 'warn',
        title: `Thiết bị DAT xe ${v.plate_number}: ${v.dat_status ? datStatusLabel(v.dat_status) : 'chưa có thông tin'}`,
        detail: 'Kiểm tra dữ liệu DAT',
      });
  }
  for (const t of instructors) {
    if (t.status === 'ACTIVE')
      due(`Giấy chứng nhận ${t.full_name}`, t.cert_expires_at, `Xe ${t.vehicle_plate || '—'} · ${investor}`);
    else if (t.student_count)
      out.push({ level: 'warn', title: `${t.full_name} đã nghỉ nhưng còn ${t.student_count} học viên`, detail: 'Phân công giáo viên khác' });
  }
  if (urgentStudents)
    out.push({
      level: 'bad',
      title: `${urgentStudents} cảnh báo gấp về hồ sơ học viên`,
      detail: 'Sức khoẻ hết hạn, vi phạm, quá hạn bảo lưu',
    });
  return out.sort((a, b) => Number(a.level === 'warn') - Number(b.level === 'warn'));
}

export const urgentStudentAlerts = (alerts?: StudentAlerts): number =>
  Object.values(alerts?.groups ?? {}).flat().filter((row) => row.severity === 'GAP').length;
