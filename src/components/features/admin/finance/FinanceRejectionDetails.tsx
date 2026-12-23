import { fmtDateTime } from '../format';

interface Props {
  transaction: {
    details?: Record<string, unknown>;
    rejected_by_name?: string | null;
    updated_at?: string;
  };
}

export function FinanceRejectionDetails({ transaction }: Props) {
  const rawReason = transaction.details?.reject_reason;
  const reason = typeof rawReason === 'string' ? rawReason.trim() : '';

  const approvals: unknown = transaction.details?.approvals;
  const rejection = Array.isArray(approvals)
    ? (approvals as { action?: string; at?: unknown }[])
        .find((entry) => entry?.action === 'REJECTED')
    : undefined;
  const actor = transaction.rejected_by_name;
  if (!reason && !actor && !rejection) return null;
  const at = typeof rejection?.at === 'string' ? rejection.at : (reason ? transaction.updated_at : undefined);
  return (
    <div className="space-y-1 text-sm">
      {reason && <p className="break-words"><strong>Lý do không duyệt:</strong> {reason}</p>}
      {actor && <p className="break-words text-xs text-muted-foreground">Người không duyệt: {actor}</p>}
      {at && <p className="text-xs text-muted-foreground">Thời điểm không duyệt: {fmtDateTime(at)}</p>}
    </div>
  );
}
