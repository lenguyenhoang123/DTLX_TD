import type { DomainStatus, ProgressViewDomains } from '@/api/models';
import { StatusBadge } from './common';
import { cn } from '@/lib/utils';
import { DOMAIN_ORDER, domainLabel } from './format';

const STATE_META: Record<string, { label: string; tone: 'good' | 'warn' | 'bad' | 'muted' }> = {
  completed: { label: 'Đã đạt', tone: 'good' },
  in_progress: { label: 'Chưa đạt', tone: 'warn' },
  data_missing: { label: 'Chưa có dữ liệu', tone: 'bad' },
  not_applicable: { label: 'Không áp dụng', tone: 'muted' },
  config_missing: { label: 'Chưa cấu hình', tone: 'muted' },
};

export function DomainStateBadge({ state }: { state?: string }) {
  const meta = STATE_META[state ?? ''] ?? { label: state ?? '—', tone: 'muted' as const };
  return <StatusBadge label={meta.label} tone={meta.tone} />;
}

function actualOf(d: DomainStatus): string {
  if (d.actual_km) return `${d.actual_km} km`;
  const parts: string[] = [];
  if (d.actual_hours) parts.push(`${d.actual_hours} giờ`);
  return parts.length ? parts.join(' ') : '0';
}

function requiredOf(d: DomainStatus): string {
  const parts: string[] = [];
  if (d.required_hours) parts.push(`${d.required_hours} giờ`);
  if (d.required_km) parts.push(`${d.required_km} km`);
  return parts.length ? parts.join(' + ') : '—';
}

/** Phần trăm đạt so với yêu cầu, tối đa 100; null khi không có mức yêu cầu. */
export function domainPercent(d: DomainStatus): number | null {
  const required = d.required_km || d.required_hours;
  if (!required) return null;
  const actual = (d.required_km ? d.actual_km : d.actual_hours) ?? 0;
  return Math.min(100, Math.round((actual / required) * 100));
}

function DomainBar({ status, label }: { status: DomainStatus; label: string }) {
  const percent = domainPercent(status);
  if (percent === null) return null;
  return (
    <div
      className="mt-1 h-1.5 w-full min-w-24 overflow-hidden rounded-full bg-muted"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <div className={cn('h-full rounded-full', percent >= 100 ? 'bg-success' : 'bg-primary')} style={{ width: `${percent}%` }} />
    </div>
  );
}

/** Bảng 5 chỉ số tiến độ — dùng trong dialog HV + tab tiến độ khoá. */
export function DomainsTable({ domains }: { domains?: ProgressViewDomains }) {
  if (!domains || !Object.keys(domains).length)
    return <p className="text-sm text-muted-foreground">Chưa có dữ liệu tiến độ.</p>;
  const keys = DOMAIN_ORDER.filter((k) => domains[k]).concat(
    Object.keys(domains).filter((k) => !DOMAIN_ORDER.includes(k)),
  );
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b text-left">
          <th className="p-2">Chỉ số</th>
          <th className="p-2">Yêu cầu</th>
          <th className="p-2">Thực tế</th>
          <th className="p-2">Còn thiếu</th>
          <th className="p-2">Trạng thái</th>
        </tr>
      </thead>
      <tbody>
        {keys.map((k) => {
          const d = domains[k];
          const missing =
            d.missing_km || d.missing_hours
              ? [d.missing_hours ? `${d.missing_hours} giờ` : '', d.missing_km ? `${d.missing_km} km` : '']
                  .filter(Boolean)
                  .join(' + ')
              : '—';
          return (
            <tr key={k} className="border-b last:border-none">
              <td className="p-2 font-medium">{domainLabel(k)}</td>
              <td className="p-2">{d.state === 'config_missing' ? '—' : requiredOf(d)}</td>
              <td className="p-2">
                {d.state === 'config_missing' ? '—' : actualOf(d)}
                {d.state !== 'config_missing' && d.state !== 'not_applicable' && <DomainBar status={d} label={domainLabel(k)} />}
              </td>
              <td className="p-2">{d.state === 'config_missing' ? '—' : missing}</td>
              <td className="p-2">
                <DomainStateBadge state={d.state} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Ô nhỏ gọn cho bảng tiến độ theo khoá (mỗi domain 1 cell). */
export function DomainCell({ status }: { status?: DomainStatus }) {
  if (!status) return <span className="text-xs text-muted-foreground">—</span>;
  const meta = STATE_META[status.state ?? ''] ?? { label: '—', tone: 'muted' as const };
  return (
    <div className="space-y-0.5">
      <StatusBadge label={meta.label} tone={meta.tone} />
      {status.state !== 'config_missing' && status.state !== 'not_applicable' && (
        <p className={cn('text-xs text-muted-foreground')}>
          {actualOf(status)} / {requiredOf(status)}
        </p>
      )}
    </div>
  );
}
