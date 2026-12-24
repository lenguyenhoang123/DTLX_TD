import { useListStudentAlerts } from '@/api/endpoints/alerts/alerts';
import { useAuthStore } from '@/stores/auth';
import { getErrorMessage } from '@/utils/error';
import { cn } from '@/lib/utils';
import { PortalCard } from '@/components/features/admin/PortalPresentation';
import { STUDENT_LEVEL_ALERT_GROUPS, formatLearnerAlert } from './learner-alerts';

/** Thẻ "Cần làm" của một ghi danh; không có việc thì không hiện. */
export function LearnerAlerts({ enrollmentId }: { enrollmentId: string }) {
  const allowed = useAuthStore((state) => state.permissions.has('alert:read'));
  const alerts = useListStudentAlerts(undefined, { query: { enabled: allowed } });
  if (alerts.isError)
    return <PortalCard title="Cần làm"><p role="alert" className="text-sm text-destructive">{getErrorMessage(alerts.error)}</p></PortalCard>;
  const items = Object.entries(alerts.data?.data?.groups ?? {}).flatMap(([group, rows]) => {
    const row = STUDENT_LEVEL_ALERT_GROUPS.has(group) ? rows[0] : rows.find((r) => r.enrollment_id === enrollmentId);
    return row ? [{ group, ...formatLearnerAlert(group, row) }] : [];
  });
  if (!items.length) return null;
  return (
    <PortalCard title="Cần làm">
      <div className="space-y-1.5">
        {items.map((item) => (
          <div key={item.group} className={cn('rounded-md border p-3 text-sm',
            item.tone === 'urgent' ? 'border-warning/30 bg-warning-soft' : 'border-border bg-muted/40')}>
            <b>{item.title}</b>
            <div className="text-xs">{item.detail ? `${item.detail} ` : ''}{item.guidance}</div>
          </div>
        ))}
      </div>
    </PortalCard>
  );
}
