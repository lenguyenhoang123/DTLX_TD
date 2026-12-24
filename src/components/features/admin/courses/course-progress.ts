import type { Course, TrainingPlanStage } from '@/api/models';
import { fmtDate } from '@/components/features/admin/format';
import { todayInVietnam } from './quota/allocation-course-selection';

type Tone = 'good' | 'warn' | 'bad' | 'muted';
export interface StateLabel {
  label: string;
  tone: Tone;
}

/** Báo cáo 1 phải gửi trước khai giảng số ngày này (góp ý của khách, YC-38). */
export const REPORT1_LEAD_DAYS = 7;
/** Bắt đầu nhắc trước hạn gửi số ngày này. */
const REPORT1_REMIND_DAYS = 7;

const day = (value?: string | null) => value?.slice(0, 10) ?? '';

function shiftDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Trạng thái học của khoá suy từ ngày; khoá đã đóng là đã kết thúc. */
export function courseStage(
  course: Pick<Course, 'status' | 'start_date' | 'end_date'>,
  today = todayInVietnam(),
): StateLabel {
  if (course.status === 'CLOSED') return { label: 'Đã kết thúc', tone: 'muted' };
  const start = day(course.start_date);
  const end = day(course.end_date);
  if (!start) return { label: 'Chưa có lịch', tone: 'warn' };
  if (today < start) return { label: 'Sắp khai giảng', tone: 'warn' };
  if (end && today > end) return { label: 'Đã bế giảng', tone: 'muted' };
  return { label: 'Đang học', tone: 'good' };
}

/** Tình trạng Báo cáo 1 kèm hạn gửi. Đã gửi rồi thì không nhắc hạn. */
export function report1State(
  course: Pick<Course, 'report1_status' | 'report1_submitted_at' | 'start_date' | 'status'>,
  today = todayInVietnam(),
): StateLabel & { note?: string } {
  const submitted = course.report1_submitted_at
    ? `Lập ${fmtDate(course.report1_submitted_at)}`
    : undefined;
  if (course.report1_status === 'FILED') return { label: 'Đã gửi Sở', tone: 'good', note: submitted };
  const label =
    course.report1_status === 'APPROVED'
      ? 'Đã duyệt, chưa gửi'
      : course.report1_status === 'SUBMITTED'
        ? 'Chờ duyệt'
        : 'Chưa gửi';
  const start = day(course.start_date);
  if (!start || course.status === 'CLOSED') return { label, tone: 'warn', note: submitted };
  const due = shiftDays(start, -REPORT1_LEAD_DAYS);
  if (today > due) return { label, tone: 'bad', note: `Quá hạn gửi ${fmtDate(due)}` };
  return {
    label,
    tone: shiftDays(due, -REPORT1_REMIND_DAYS) <= today ? 'bad' : 'warn',
    note: `Hạn gửi ${fmtDate(due)}`,
  };
}

const PLAN_LINES: Array<[TrainingPlanStage['type'], string]> = [
  ['THEORY', 'Lý thuyết'],
  ['PRACTICE_YARD', 'Sa hình'],
  ['DAT', 'Đường trường'],
  ['GRADUATION', 'Tốt nghiệp'],
];

/** Bốn mốc học của khoá; chưa có mốc nào có ngày thì coi như chưa lập. */
export function planLines(stages?: readonly TrainingPlanStage[]): string[] {
  return PLAN_LINES.flatMap(([type, label]) => {
    const stage = stages?.find((item) => item.type === type);
    if (!stage?.start_at && !stage?.end_at) return [];
    if (type === 'GRADUATION') return [`${label} ${fmtDate(stage.start_at ?? stage.end_at)}`];
    return [`${label} ${fmtDate(stage.start_at)} – ${fmtDate(stage.end_at)}`];
  });
}

/** Các giai đoạn đưa vào biểu mẫu sửa: giữ giai đoạn đã lưu, thêm mốc còn thiếu. */
export function editableStages(stages?: readonly TrainingPlanStage[]): TrainingPlanStage[] {
  const current = [...(stages ?? [])];
  for (const [type] of PLAN_LINES) {
    if (!current.some((item) => item.type === type)) current.push({ type });
  }
  return current;
}

/** Bỏ giai đoạn chưa nhập gì trước khi lưu. */
export function filledStages(stages: readonly TrainingPlanStage[]): TrainingPlanStage[] {
  return stages.filter((stage) =>
    Object.entries(stage).some(([key, value]) => key !== 'type' && value != null && value !== ''),
  );
}
