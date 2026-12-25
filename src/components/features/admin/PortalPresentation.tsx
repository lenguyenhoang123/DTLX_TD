import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export const HTML_STAGE_LABELS = [
  'Tiếp nhận hồ sơ',
  'Báo cáo 1 – chờ khai giảng',
  'Học lý thuyết trực tuyến',
  'Học cabin và DAT',
  'Xét tốt nghiệp',
  'Đăng ký sát hạch',
  'Chờ sát hạch',
  'Thi lại',
  'Đạt – chờ cấp GPLX',
] as const;
export function PhonePortal({ children }: { children: ReactNode }) {
  return <div className="ops-portal">{children}</div>;
}
export function PortalBanner({
  title,
  subtitle,
  note,
  headingLevel = 'h1',
}: {
  title: string;
  subtitle: string;
  note?: string;
  headingLevel?: 'h1' | 'h2';
}) {
  const Heading = headingLevel;
  return (
    <header className="ops-portal-banner">
      <p>{subtitle}</p>
      <Heading>{title}</Heading>
      {note && <p>{note}</p>}
    </header>
  );
}
export function PortalCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="ops-portal-card">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
export function StageTimeline({ step }: { step?: number }) {
  return (
    <ol className="space-y-0" aria-label="Tiến độ 9 bước">
      {HTML_STAGE_LABELS.map((label, i) => {
        const current = step === i + 1;
        const done = step !== undefined && step > i + 1;
        return (
          <li
            key={label}
            aria-current={current ? 'step' : undefined}
            className="relative flex items-center gap-3 py-2 text-sm"
          >
            {i < HTML_STAGE_LABELS.length - 1 && (
              <span
                aria-hidden
                className={cn(
                  'absolute left-[15px] top-8 h-6 w-px bg-border',
                  done && 'bg-primary',
                )}
              />
            )}
            <span
              className={cn(
                'relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full border bg-card text-xs font-semibold',
                done && 'border-primary bg-primary text-white',
                current && 'border-primary bg-primary text-primary-foreground',
              )}
            >
              {done ? '✓' : i + 1}
            </span>
            <span
              className={cn(
                current && 'font-semibold text-primary',
                !current && !done && 'text-muted-foreground',
              )}
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
export function PortalMetric({
  label,
  value,
  percent,
}: {
  label: string;
  value: string;
  percent?: number;
}) {
  const bounded =
    percent !== undefined && Number.isFinite(percent)
      ? Math.max(0, Math.min(100, percent))
      : undefined;
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between gap-2 text-sm">
        <span>{label}</span>
        <strong className="text-right tabular-nums">{value}</strong>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-muted"
        role={bounded === undefined ? undefined : 'progressbar'}
        aria-label={bounded === undefined ? undefined : label}
        aria-valuemin={bounded === undefined ? undefined : 0}
        aria-valuemax={bounded === undefined ? undefined : 100}
        aria-valuenow={bounded}
      >
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: (bounded ?? 0) + '%' }}
        />
      </div>
    </div>
  );
}