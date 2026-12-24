import { Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import type { Schedule } from '@/api/models';
import { PortalCard } from '@/components/features/admin/PortalPresentation';
import { sessionText, sessionTime } from './portal-schedule-text';

/** Một dòng trong thẻ của cổng: chữ đậm ở trên, chữ phụ ở dưới. */
export function PortalLine({ title, children }: { title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="border-t py-2.5 text-sm first:border-t-0 first:pt-0 last:pb-0">
      <div className="font-semibold">{title}</div>
      {children && <div className="text-xs text-muted-foreground">{children}</div>}
    </div>
  );
}

export function WeekSchedule({ title, items, isPending, error }: {
  title: string;
  items: readonly Schedule[];
  isPending: boolean;
  error?: unknown;
}) {
  const rows = [...items].sort((a, b) => (a.start_at ?? '').localeCompare(b.start_at ?? ''));
  return (
    <PortalCard title={title}>
      {isPending ? <Loading /> : error ? (
        <p role="alert" className="text-sm text-destructive">{getErrorMessage(error)}</p>
      ) : rows.length ? (
        <div>{rows.map((s) => <PortalLine key={s.id} title={sessionTime(s)}>{sessionText(s)}</PortalLine>)}</div>
      ) : <p className="text-sm text-muted-foreground">Chưa có lịch.</p>}
    </PortalCard>
  );
}
