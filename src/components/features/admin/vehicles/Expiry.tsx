import { StatusBadge } from '../common';
import { daysRemaining, expiryTone, fmtVnDate } from './vehicle-meta';

export function Expiry({ date, days }: { date?: string | null; days: number }) {
  const left = daysRemaining(date);
  const tone = expiryTone(left, days);
  if (left === null) return <>—</>;
  return <div className="space-y-1 text-xs tabular-nums">
    <div>{fmtVnDate(date)}</div>
    <StatusBadge tone={tone === 'expired' ? 'bad' : tone === 'soon' ? 'warn' : 'good'}
      label={left < 0 ? 'Hết hạn' : `Còn ${left} ngày`} />
  </div>;
}
