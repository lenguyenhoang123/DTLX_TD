import { Button } from '@/components/ui/button';
import { DetailRow, StatusBadge } from '@/components/features/admin/common';
import { FormDialog } from '@/components/shared/FormDialog';
import { fmtDateTime } from '@/components/features/admin/format';
import type { RuleVersion } from '@/api/models';
import {
  effectiveRange,
  payloadText,
  ruleAxes,
  RULE_STATUS_LABELS,
  RULE_STATUS_TONES,
  RULE_TYPE_LABELS,
} from '@/components/features/admin/settings/rules/rule-meta';


interface Props {
  open: boolean;
  onClose: () => void;
  version: RuleVersion | null;
  /** Callback hành động — panel điều phối confirm + mutation. */
  onEdit?: (v: RuleVersion) => void;
  onTransition?: (v: RuleVersion, status: 'VERIFIED' | 'RETIRED') => void;
  onDelete?: (v: RuleVersion) => void;
  canManage: boolean;
}

export function RuleVersionDetailDialog({
  open,
  onClose,
  version: v,
  onEdit,
  onTransition,
  onDelete,
  canManage,
}: Props) {
  if (!v) return null;
  const draft = v.status === 'DRAFT';
  const verified = v.status === 'VERIFIED';
  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={`${v.version_code}`}
      description={`${RULE_TYPE_LABELS[v.rule_type]} · ${ruleAxes(v)}`}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            {canManage && (
              <Button variant="destructive" onClick={() => onDelete?.(v)}>
                Xoá
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            {canManage && draft && (
              <>
                <Button variant="outline" onClick={() => onEdit?.(v)}>
                  Sửa nội dung
                </Button>
                <Button onClick={() => onTransition?.(v, 'VERIFIED')}>
                  Xác minh &amp; áp dụng
                </Button>
              </>
            )}
            {canManage && verified && (
              <Button
                variant="outline"
                onClick={() => onTransition?.(v, 'RETIRED')}
              >
                Ngưng áp dụng
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          <DetailRow label="Trạng thái">
            <StatusBadge
              label={RULE_STATUS_LABELS[v.status]}
              tone={RULE_STATUS_TONES[v.status]}
            />
          </DetailRow>
          <DetailRow label="Hiệu lực">{effectiveRange(v)}</DetailRow>
          <DetailRow label="Hạng đào tạo">
            {v.license_class ?? 'Mọi hạng'}
          </DetailRow>
          <DetailRow label="Hạng nguồn">{v.source_class ?? '—'}</DetailRow>
          <DetailRow label="Cơ sở">{v.campus_code ?? 'Mọi cơ sở'}</DetailRow>
          <DetailRow label="Loại kỳ">
            {v.session_type ?? '—'}
          </DetailRow>
          <DetailRow label="Tạo lúc">{fmtDateTime(v.created_at)}</DetailRow>
          <DetailRow label="Cập nhật">{fmtDateTime(v.updated_at)}</DetailRow>
        </dl>
        {v.legal_ref && (
          <div>
            <p className="mb-1 text-xs font-medium text-muted-foreground">
              Căn cứ pháp lý
            </p>
            <p className="rounded-md border bg-muted/40 p-2 text-sm">
              {v.legal_ref}
            </p>
          </div>
        )}
        <div>
          <p className="mb-1 text-xs font-medium text-muted-foreground">
            Nội dung quy tắc đã áp dụng
          </p>
          <pre className="max-h-72 overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-xs">
            {payloadText(v)}
          </pre>
        </div>
        {draft && (
          <p className="rounded-md bg-warning-soft p-2 text-xs text-warning">
            Bản nháp chưa được hệ thống áp dụng — cần Xác minh. Khi xác minh,
            Hệ thống kiểm tra trùng phạm vi. Sau khi xác minh, nội dung được khóa chỉnh sửa.
          </p>
        )}
      </div>
    </FormDialog>
  );
}
