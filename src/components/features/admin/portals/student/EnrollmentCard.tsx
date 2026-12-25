import { useAuthStore } from '@/stores/auth';
import { getErrorMessage } from '@/utils/error';
import { useGetEnrollmentProgress } from '@/api/endpoints/enrollments/enrollments';
import { useExamHistory } from '@/api/endpoints/examination/examination';
import type { Enrollment, ProgressView, Schedule } from '@/api/models';
import { latestOfficial } from '@/components/features/admin/enrollments/exam-outlook';
import { partLabel } from '@/components/features/admin/examination/exam-meta';
import { fmtDate, fmtMoney } from '@/components/features/admin/format';
import { PortalBanner, PortalCard, PortalMetric, StageTimeline } from '@/components/features/admin/PortalPresentation';
import { fmtExamParts } from '../portal-format';
import { progressItems } from '../portal-progress';
import { CourseFeedback } from './CourseFeedback';
import { LearnerAlerts } from './LearnerAlerts';
import { resultText } from './exam-result';

/** Một khoá học của học viên, các thẻ xếp theo đúng thứ tự mẫu khách. */
export function EnrollmentCard({ e, datSlots }: { e: Enrollment; datSlots: readonly Schedule[] }) {
  const id = e.id ?? '';
  const user = useAuthStore((s) => s.user);
  const history = useExamHistory(id, { query: { enabled: !!id } });
  const progress = useGetEnrollmentProgress(id, { query: { enabled: !!id } });
  const attempts = (history.data?.data ?? []).filter((a) => a.session_type === 'OFFICIAL_EXAM');
  const upcoming = attempts.find((a) => !a.result_status);
  const done = attempts.filter((a) => a.result_status);
  const due = Math.max(0, (upcoming?.fee_amount ?? 0) - (upcoming?.fee_paid ?? 0));
  const retained = Object.entries(latestOfficial(history.data?.data ?? [])?.outlook?.retained_until ?? {});
  const items = progressItems(progress.data?.data as ProgressView | undefined);

  return (
    <>
      <PortalBanner
        subtitle={[e.course_name || e.course_code, e.license_class && `hạng ${e.license_class}`].filter(Boolean).join(' · ')}
        title={user?.full_name ?? user?.username ?? 'Học viên'}
      />
      <PortalCard title="Bạn đang ở bước"><StageTimeline step={e.workflow_step} /></PortalCard>
      <LearnerAlerts enrollmentId={id} />
      {!!datSlots.length && (
        <PortalCard title="Lịch chạy DAT">
          {datSlots.map((s) => (
            <p key={s.id} className="text-sm">
              {[
                `${fmtDate(s.start_at)} – ${fmtDate(s.end_at ?? s.start_at)}`,
                s.vehicle_plate && `xe ${s.vehicle_plate}`,
                s.auto_vehicle_plate && `xe số tự động ${s.auto_vehicle_plate}`,
              ].filter(Boolean).join(' · ')}
            </p>
          ))}
        </PortalCard>
      )}
      {upcoming && (
        <PortalCard title={`Kỳ sát hạch ${fmtDate(upcoming.exam_date)}`}>
          <p className="text-sm">Số báo danh <b>{upcoming.sbd || '—'}</b> · nội dung {fmtExamParts(upcoming.exam_parts) || '—'}</p>
          <p className="text-sm">
            {due ? <>Còn phải nộp <b>{fmtMoney(due)}</b>{upcoming.instructor_name && ` (qua giáo viên ${upcoming.instructor_name})`}</> : 'Đã nộp lệ phí'}
          </p>
        </PortalCard>
      )}
      <PortalCard title="Tiến độ học">
        {progress.isError ? <p role="alert" className="text-sm text-destructive">{getErrorMessage(progress.error)}</p>
          : items.length ? (
            <div className="space-y-3">
              {items.map((x) => (
                <PortalMetric key={x.key} label={x.label} percent={(x.actual / x.required) * 100}
                  value={`${x.actual.toLocaleString('vi-VN')} / ${x.required.toLocaleString('vi-VN')} ${x.unit}`} />
              ))}
            </div>
          ) : <p className="text-sm text-muted-foreground">{progress.isPending ? 'Đang tải…' : 'Trung tâm chưa đặt định mức cho khoá này.'}</p>}
      </PortalCard>
      {(history.isError || !!done.length) && (
        <PortalCard title="Kết quả sát hạch">
          {history.isError ? <p role="alert" className="text-sm text-destructive">{getErrorMessage(history.error)}</p>
            : done.map((a) => <p key={a.id} className="text-sm">{fmtDate(a.exam_date)}: {resultText(a)}</p>)}
          {!!retained.length && (
            <p className="rounded-md border bg-muted/40 p-2.5 text-xs">
              {retained.map(([part, until]) => `Kết quả ${partLabel(part).toLowerCase()} bảo lưu đến ${fmtDate(until as string)}.`).join(' ')}
            </p>
          )}
        </PortalCard>
      )}
      <CourseFeedback enrollment={e} />
    </>
  );
}
