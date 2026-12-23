import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Consistent metric presentation for real dashboards and the DEV reference. */
export function MetricCard({
  label,
  value,
  hint,
  warn,
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  warn?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('ops-metric', warn && 'ops-metric-warn', className)}>
      <p className="ops-metric-label">{label}</p>
      <p className="ops-metric-value">{value}</p>
      {hint && <p className="ops-metric-hint">{hint}</p>}
    </div>
  );
}
