import { STUDENT_LEVEL_ALERT_GROUPS, formatLearnerAlert } from './learner-alerts';
import { useMemo, useState } from 'react';
import { Tabs } from '@/components/ui/premium-controls';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { useAuthStore } from '@/stores/auth';
import { useDashboardMe } from '@/api/endpoints/dashboard/dashboard';
import { useListSchedules } from '@/api/endpoints/schedules/schedules';
import { useListDocuments } from '@/api/endpoints/documents/documents';
import { useListEnrollments } from '@/api/endpoints/enrollments/enrollments';
import { useListStudentAlerts } from '@/api/endpoints/alerts/alerts';
import { useListCourses } from '@/api/endpoints/courses/courses';
import { hasPermission } from '@/auth/permissions';
import type { StudentDashboard } from '@/api/models';
import { fmtMoney } from '@/components/features/admin/format';
import { PhonePortal, PortalBanner } from '@/components/features/admin/PortalPresentation';
import { LegalStatusBadge } from '@/components/features/admin/common';
import { Tile, Section, ScheduleRows, DocRows } from '@/components/features/admin/portals/portal-components';
import { EnrollmentCard } from '@/components/features/admin/portals/student/EnrollmentCard';

function LearnerAlerts() {
  const allowed = useAuthStore((state) => state.permissions.has('alert:read'));
  const alerts = useListStudentAlerts(undefined, { query: { enabled: allowed } });
  if (!allowed) return null;
  if (alerts.isPending) return <Loading />;
  if (alerts.isError)
    return (
      <p role="alert" className="text-destructive text-sm">
        {getErrorMessage(alerts.error)}
      </p>
    );
  const seen = new Set<string>();
  const items: Array<{
    key: string;
    formatted: ReturnType<typeof formatLearnerAlert>;
  }> = [];
  for (const [group, rows] of Object.entries(alerts.data?.data?.groups ?? {})) {
    for (const row of rows ?? []) {
      const dedupKey = STUDENT_LEVEL_ALERT_GROUPS.has(group)
        ? group
        : `${group}:${row.enrollment_id ?? ''}:${row.detail ?? ''}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);
      items.push({ key: dedupKey, formatted: formatLearnerAlert(group, row) });
    }
  }
  if (!items.length) return <EmptyState title="Chưa có cảnh báo từ trung tâm" />;
  return (
    <div className="space-y-2.5">
      {items.map(({ key, formatted }) => {
        const toneStyles =
          formatted.tone === 'urgent'
            ? 'border-destructive/30 bg-destructive-soft/70'
            : formatted.tone === 'info'
              ? 'border-success/30 bg-success-soft/50'
              : 'border-warning/30 bg-warning-soft/60';
        const badgeStyles =
          formatted.tone === 'urgent'
            ? 'bg-destructive-soft text-destructive'
            : formatted.tone === 'info'
              ? 'bg-success-soft text-success'
              : 'bg-warning-soft text-warning';
        const badgeLabel =
          formatted.tone === 'urgent'
            ? 'Cần xử lý gấp'
            : formatted.tone === 'info'
              ? 'Trung tâm đang xử lý'
              : 'Việc bạn cần phối hợp';
        return (
          <div key={key} className={`rounded-xl border p-3.5 text-sm ${toneStyles}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-foreground">{formatted.title}</p>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeStyles}`}>
                {badgeLabel}
              </span>
            </div>
            {formatted.detail && (
              <p className="mt-1 text-foreground/90">{formatted.detail}</p>
            )}
            <p className="mt-1 text-xs text-muted-foreground">{formatted.guidance}</p>
          </div>
        );
      })}
    </div>
  );
}

/** Ngày/nơi thi của lượt sắp tới — fetch session của candidate
 * chưa có kết quả (mới nhất trong history). */

export function MyLearningPage({ showLegacyExtras = false }: { showLegacyExtras?: boolean } = {}) {
  const user = useAuthStore((s) => s.user);
  const me = useDashboardMe();
  const dash = me.data?.data as
    | (StudentDashboard & {
        course_code?: string;
        course_name?: string;
        instructor_name?: string;
        instructor_phone?: string;
        center_name?: string;
        center_phone?: string;
        center_address?: string;
        deferment_months?: number;
      })
    | undefined;
  const enrollments = useListEnrollments({ per_page: 20, sort: 'created_at' });
  const schedules = useListSchedules({
    per_page: 20,
    sort: 'start_at',
    from: new Date().toISOString().slice(0, 10),
    to: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10),
  });
  const docs = useListDocuments({ per_page: 10, sort: 'updated_at', order: 'desc' }, { query: { enabled: showLegacyExtras } });
  const canCourseRead = useAuthStore((s) => hasPermission(s.permissions, 'course:read'));
  const courses = useListCourses({ per_page: 100 }, { query: { enabled: canCourseRead } });
  const courseName = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of courses.data?.data ?? []) if (c.id) m.set(c.id, c.code ?? c.name ?? '');
    return m;
  }, [courses.data]);
  const [tab, setTab] = useState<'courses' | 'schedule' | 'docs' | 'support'>('courses');

  return (
    <PhonePortal>
      <PortalBanner title={user?.full_name ?? user?.username ?? 'Học viên'} subtitle="Tiến độ của tôi" />
      {showLegacyExtras && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Tile label="Khóa đang học" value={String(dash?.enrollments ?? 0)} />
          <Tile
            label="Tiến độ (bước)"
            value={`${dash?.step_min ?? '—'}–${dash?.step_max ?? '—'}`}
          />
          <Tile label="Lượt thi" value={String(dash?.candidates ?? 0)} />
          <Tile label="Lệ phí" value={fmtMoney(dash?.fee_amount)} />
          <Tile
            label="Còn phải nộp"
            value={fmtMoney(dash?.fee_debt)}
            sub={`Đã nộp ${fmtMoney(dash?.fee_paid)}`}
          />
        </div>
      )}

      <Tabs
        label="Phân hệ học tập"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'courses', label: 'Khóa học & Tiến độ' },
          {
            value: 'schedule',
            label: `Lịch học sắp tới${(schedules.data?.data ?? []).length ? ` (${(schedules.data?.data ?? []).length})` : ''}`,
          },
          ...(showLegacyExtras ? [{ value: 'docs' as const, label: 'Tài liệu khóa học' }] : []),
          { value: 'support', label: 'Cảnh báo & Liên hệ' },
        ]}
      />

      {tab === 'courses' && (
        <Section title="Khóa học của tôi">
          {enrollments.isPending ? (
            <Loading />
          ) : enrollments.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {getErrorMessage(enrollments.error)}
            </p>
          ) : (enrollments.data?.data ?? []).length ? (
            <div className="space-y-4">
              {(enrollments.data?.data ?? []).map((e) => (
                <EnrollmentCard
                  key={e.id}
                  e={e}
                  courseName={
                    (e.course_code
                      ? `${e.course_code}${e.course_name ? ` — ${e.course_name}` : ''}`
                      : undefined) ||
                    (e.course_id ? courseName.get(e.course_id) : undefined) ||
                    ((enrollments.data?.data ?? []).every((item) => item.course_id === e.course_id) && dash?.course_code
                      ? `${dash.course_code}${dash.course_name ? ` — ${dash.course_name}` : ''}`
                      : undefined)
                  }
                  defermentMonths={dash?.deferment_months ?? 12}
                />
              ))}
            </div>
          ) : (
            <EmptyState title="Chưa có khóa học" />
          )}
        </Section>
      )}

      {tab === 'schedule' && (
        <Section title="Lịch học 7 ngày tới">
          {schedules.isPending ? (
            <Loading />
          ) : schedules.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {getErrorMessage(schedules.error)}
            </p>
          ) : (
            <ScheduleRows items={schedules.data?.data ?? []} />
          )}
        </Section>
      )}

      {tab === 'docs' && showLegacyExtras && (
        <>
          <Section title="Tài liệu khóa học">
            {docs.isPending ? (
              <Loading />
            ) : docs.isError ? (
              <p role="alert" className="text-sm text-destructive">
                {getErrorMessage(docs.error)}
              </p>
            ) : (
              <DocRows docs={docs.data?.data ?? []} />
            )}
          </Section>
          {docs.data?.data?.some((d) => d.category === 'REGULATION') && (
            <p className="text-xs text-muted-foreground">
              <LegalStatusBadge status="UNVERIFIED" /> Văn bản chưa xác nhận chỉ mang tính tham khảo.
            </p>
          )}
        </>
      )}

      {tab === 'support' && (
        <div className="space-y-5">
          <Section title="Việc cần làm và cảnh báo">
            <LearnerAlerts />
          </Section>
          <Section title="Liên hệ Giáo viên & Trung tâm">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border bg-card p-4 text-sm">
                <p className="text-xs text-muted-foreground">Giáo viên phụ trách</p>
                <p className="mt-1 font-semibold">{dash?.instructor_name || 'Đang phân công'}</p>
                {dash?.instructor_phone ? (
                  <a
                    href={`tel:${dash.instructor_phone}`}
                    className="mt-1 inline-block text-xs font-medium text-primary hover:underline"
                  >
                    Điện thoại / Zalo: {dash.instructor_phone}
                  </a>
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground">Chưa cập nhật số điện thoại</p>
                )}
              </div>
              <div className="rounded-lg border bg-card p-4 text-sm">
                <p className="text-xs text-muted-foreground">Trung tâm đào tạo</p>
                <p className="mt-1 font-semibold">
                  {dash?.center_name || 'Trung tâm Đào tạo & Sát hạch Lái xe'}
                </p>
                {dash?.center_phone && (
                  <a
                    href={`tel:${dash.center_phone}`}
                    className="mt-1 inline-block text-xs font-medium text-primary hover:underline"
                  >
                    Hotline hỗ trợ: {dash.center_phone}
                  </a>
                )}
                {dash?.center_address && (
                  <p className="mt-0.5 text-xs text-muted-foreground">{dash.center_address}</p>
                )}
              </div>
            </div>
          </Section>
        </div>
      )}
    </PhonePortal>
  );
}
