import type { Alerts200DataResolutionsItem, Alerts200DataTasksItem, WorkSummary200Data } from '@/api/models';
import { fmtDate, fmtMoney } from '../format';

export type WaitItem = {
  key: string;
  level: 'bad' | 'warn';
  text: string;
  /** Trang mở việc này, lấy trang đầu tiên người dùng được vào. */
  routes?: string[];
  query?: string;
  /** Việc được giao: mở chi tiết ngay tại trang Ban Giám hiệu. */
  taskId?: string;
  details?: [string, string][];
};

/** "Sở Xây dựng: Sở Xây dựng tỉnh X" hay "Sở Xây dựng tỉnh X" → tên cơ quan nhận Báo cáo 1. */
export function reportReceiver(authorities: unknown): string {
  const lines = Array.isArray(authorities) ? authorities.filter((a): a is string => typeof a === 'string') : [];
  const line = lines.find((a) => /xây dựng/i.test(a));
  return line?.split(':').pop()?.trim() ?? '';
}

export function waitItems({ work, resolutions, tasks, waiting, overdue, authorities }: {
  work?: WorkSummary200Data;
  resolutions?: readonly Alerts200DataResolutionsItem[];
  tasks?: readonly Alerts200DataTasksItem[];
  waiting?: number;
  overdue?: number;
  authorities?: unknown;
}): WaitItem[] {
  const out: WaitItem[] = [];
  const receiver = reportReceiver(authorities);
  for (const c of work?.report1_to_sign_courses ?? [])
    out.push({
      key: `bc1-${c.course_id}`,
      level: 'bad',
      text: `Ký báo cáo 1 ${c.name || c.code}${c.start_date ? ` (khai giảng ${fmtDate(c.start_date)})` : ''}${receiver ? ` gửi ${receiver}` : ''}`,
      routes: ['courses'],
      query: `?course=${c.course_id}`,
    });
  const spending = work?.spending_pending;
  if (spending?.count)
    out.push({
      key: 'spending',
      level: 'warn',
      text: spending.needs_principal
        ? `${spending.needs_principal} khoản chi chờ Hiệu trưởng duyệt`
        : `${spending.count} khoản chi chờ duyệt`,
      routes: ['vouchers', 'expenses'],
      query: '?approval_status=PENDING',
      details: [['Tổng chi đang chờ', `${spending.count} khoản · ${fmtMoney(spending.amount)}`]],
    });
  for (const r of resolutions ?? []) {
    if (!r.overdue) continue;
    out.push({
      key: `nq-${r.id}`,
      level: 'bad',
      text: `Nghị quyết quá hạn: ${r.title}`,
      routes: ['school-council'],
      query: `?resolution=${r.id}`,
      details: [['Số nghị quyết', r.number], ['Hạn', fmtDate(r.due_date)]],
    });
  }
  for (const t of tasks ?? [])
    out.push({
      key: `task-${t.id}`,
      level: t.overdue ? 'bad' : 'warn',
      text: `${t.title} · ${fmtDate(t.due_date)}${t.overdue ? ' (quá hạn)' : ' (sắp hạn)'}`,
      taskId: t.id,
    });
  if (waiting)
    out.push({ key: 'online', level: 'warn', text: `${waiting} hồ sơ online chờ xử lý`, routes: ['online-admissions'] });
  if (overdue)
    out.push({
      key: 'online-overdue', level: 'warn', text: `${overdue} hồ sơ online tồn quá 3 ngày`,
      routes: ['online-admissions'], query: '?overdue=1',
    });
  if (work?.vehicles_permit_expiring)
    out.push({
      key: 'permit', level: 'warn',
      text: `${work.vehicles_permit_expiring} xe sắp hoặc đã hết giấy phép xe tập lái`,
      routes: ['inspections'],
    });
  const exam = work?.upcoming_exam;
  if (exam)
    out.push({
      key: 'exam', level: 'warn',
      text: `Kỳ sát hạch ${exam.code} ngày ${fmtDate(exam.date)}: ${exam.candidates} thí sinh${work.upcoming_exam_unpaid == null ? '' : `, ${work.upcoming_exam_unpaid} chưa nộp đủ lệ phí`}`,
      routes: ['exams'],
      query: `?session=${exam.session_id}`,
    });
  return out;
}
