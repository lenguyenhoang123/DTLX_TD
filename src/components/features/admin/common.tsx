import { cn } from '@/lib/utils';
import { DocMetaLegalStatus, DocMetaEffectivenessStatus } from '@/api/models';

export function StatusBadge({
  label,
  tone,
}: {
  label: string;
  tone: 'good' | 'bad' | 'warn' | 'muted';
}) {
  return <span className={cn('ops-status', tone !== 'muted' && tone)}>{label}</span>;
}

/** Badge trạng thái xác nhận pháp lý của văn bản quy định. */
export function LegalStatusBadge({ status }: { status?: DocMetaLegalStatus | string }) {
  if (status === DocMetaLegalStatus.VERIFIED) {
    return <span className="ops-badge ops-badge-ok">Đã xác nhận</span>;
  }
  return <span className="ops-badge">Chưa xác nhận — tham khảo</span>;
}

/** Badge tình trạng hiệu lực văn bản quy định (CN-I05) — UNKNOWN
 * mặc định khi chưa xác minh, không giả định còn hiệu lực. */
export function EffectivenessBadge({ status }: { status?: DocMetaEffectivenessStatus | string }) {
  switch (status) {
    case DocMetaEffectivenessStatus.EFFECTIVE:
      return <StatusBadge label="Còn hiệu lực" tone="good" />;
    case DocMetaEffectivenessStatus.AMENDED:
      return <StatusBadge label="Đã sửa đổi/bổ sung" tone="warn" />;
    case DocMetaEffectivenessStatus.EXPIRED:
      return <StatusBadge label="Hết hiệu lực" tone="bad" />;
    default:
      return <StatusBadge label="Chưa xác minh" tone="muted" />;
  }
}

/** Label/value row used inside detail dialogs. */
export function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 border-b border-border/70 py-2.5 text-sm last:border-none sm:flex-row sm:items-start sm:gap-4">
      <span className="w-44 shrink-0 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className="min-w-0 flex-1 break-words font-medium text-foreground">{children}</span>
    </div>
  );
}
