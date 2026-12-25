import { maskStudentIdentity } from '@/lib/mask-student-identity';
import { useState } from 'react';
import { Printer } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { Loading } from '@/components/shared/Feedback';
import { Can } from '@/auth/PermissionGuard';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { DetailRow } from '@/components/features/admin/common';
import { useCertPreview, usePrintCertificate } from '@/api/endpoints/report2/report2';
import type { CertificateView } from '@/api/models';
import { STEP_LABELS } from '@/components/features/admin/graduation/graduation-meta';
import { certNoInput } from '@/components/features/admin/graduation/certificates/certificate-rows';

export function CertPrintDialog({ cert, onClose }: { cert: CertificateView | null; onClose: () => void }) {
  const eid = cert?.enrollment_id ?? '';
  const preview = useCertPreview(eid, { query: { enabled: !!eid } });
  const print = usePrintCertificate();
  const [typed, setTyped] = useState<{ eid: string; value: string } | null>(null);
  const d = preview.data?.data;
  const certNo = certNoInput(typed?.eid === eid ? typed.value : undefined, d?.suggested_cert_no);

  const onPrint = async (reprint: boolean) => {
    if (!eid) return;
    try {
      const resp = await print.mutateAsync({
        id: eid,
        data: reprint || d?.cert_no ? {} : { cert_no: certNo },
      });
      const r = resp.data;
      toast.success(
        r?.reprint ? `In lại số ${r.cert_no}` : `Đã cấp số chứng chỉ ${r?.cert_no ?? ''}`,
      );
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/courses'] });
      void preview.refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <FormDialog
      open={!!cert}
      onOpenChange={(o) => !o && onClose()}
      title={`Chứng chỉ — ${cert?.student_code ?? ''} ${cert?.full_name ?? ''}`}
      className="max-w-2xl"
    >
      {preview.isPending ? (
        <Loading label="Đang tải dữ liệu in..." />
      ) : preview.isError ? (
        <p role="alert" className="text-sm text-destructive">
          Không tải được dữ liệu chứng chỉ.
        </p>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 text-sm">
            <DetailRow label="Học viên">
              {d?.student_code} · {d?.full_name}
            </DetailRow>
            <DetailRow label="CCCD">{maskStudentIdentity(d?.cccd_number)}</DetailRow>
            <DetailRow label="Hạng">{d?.license_class || '—'}</DetailRow>
            <DetailRow label="Đã tốt nghiệp">{d?.graduated ? 'Có' : 'Chưa'}</DetailRow>
            <DetailRow label="Bước">
              {d?.workflow_step} · {STEP_LABELS[d?.workflow_step ?? 0] ?? ''}
            </DetailRow>
            <DetailRow label="Số chứng chỉ">
              {d?.cert_no ? <b className="font-mono">{d.cert_no}</b> : 'Chưa cấp'}
            </DetailRow>
          </div>
          <p className="text-xs text-muted-foreground">
            Số chứng chỉ cấp khi in lần đầu — in lại dùng lại số cũ, không sinh số mới. Biểu mẫu
            pháp lý (phôi) chưa có — chỉ là dữ liệu xem trước/in nội bộ.
          </p>
          {d?.cert_no || d?.issued ? (
            <div className="flex gap-2">
              <Can permission="exam:manage">
                <Button onClick={() => onPrint(true)} disabled={print.isPending}>
                  <Printer size={15} />
                  In lại số {d?.cert_no}
                </Button>
              </Can>
            </div>
          ) : (
            <div className="flex items-end gap-2">
              <Field label="Số chứng chỉ (cấp lần đầu)" required className="flex-1">
                <Input
                  value={certNo}
                  onChange={(e) => setTyped({ eid, value: e.target.value })}
                  placeholder="Nhập số chứng chỉ"
                />
              </Field>
              {!d?.suggested_cert_no?.trim() && (
                <p className="max-w-48 text-xs text-muted-foreground">
                  Khóa chưa có mã chính thức, nhập số giấy xác nhận.
                </p>
              )}
              <Can permission="exam:manage">
                <Button
                  onClick={() => onPrint(false)}
                  disabled={print.isPending || !certNo.trim() || !d?.graduated}
                >
                  <Printer size={15} />
                  Cấp số & in
                </Button>
              </Can>
            </div>
          )}
          {!d?.graduated && (
            <p className="text-sm text-warning">
              Học viên chưa đạt tốt nghiệp — không thể cấp số chứng chỉ.
            </p>
          )}
        </div>
      )}
    </FormDialog>
  );
}

// ===================== §15: in hàng loạt / thẻ / hồ sơ học =====================

// printPages/escapeHtml — shared lib (src/lib/print.ts); mỗi
// `.print-page` = 1 học viên — "mỗi trang một học viên" (§15.3).
