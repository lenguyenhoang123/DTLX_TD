import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Printer } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { certPreview, printCertificate } from '@/api/endpoints/report2/report2';
import { printPages } from '@/lib/print';
import type { CertificateView, CertPrintView } from '@/api/models';
import { certPageHtml } from '@/components/features/admin/graduation/certificates/cert-print';
import { certNoInput } from '@/components/features/admin/graduation/certificates/certificate-rows';

export function BatchCertDialog({
  certs,
  onClose,
}: {
  certs: CertificateView[];
  onClose: () => void;
}) {
  const ids = certs.map((c) => c.enrollment_id ?? '').filter(Boolean);
  const previews = useQuery({
    queryKey: ['cert-previews', ...ids],
    queryFn: () => Promise.all(ids.map((id) => certPreview(id))),
    enabled: ids.length > 0,
  });
  const [certNos, setCertNos] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const rows = previews.data?.map((r) => r.data) ?? [];
  const certNoOf = (d: CertPrintView) =>
    certNoInput(certNos[d.enrollment_id ?? ''], d.suggested_cert_no);
  const allReady =
    rows.length > 0 &&
    rows.every(
      (d) =>
        d?.graduated &&
        (d.cert_no || certNoOf(d).trim()),
    );

  const run = async () => {
    setBusy(true);
    const errs: Record<string, string> = {};
    const printed: CertPrintView[] = [];
    for (const d of rows) {
      if (!d?.enrollment_id) continue;
      try {
        const resp = await printCertificate(d.enrollment_id, {
          cert_no: d.cert_no ? undefined : certNoOf(d),
        });
        if (resp.data) printed.push(resp.data);
      } catch (err) {
        errs[d.enrollment_id] = getErrorMessage(err);
      }
    }
    setErrors(errs);
    setBusy(false);
    void queryClient.invalidateQueries({ queryKey: ['/api/v1/courses'] });
    if (printed.length) {
      await printPages(printed.map(certPageHtml).join('\n'));
    }
    if (!Object.keys(errs).length) {
      toast.success(`Đã in ${printed.length} chứng chỉ`);
      onClose();
    } else {
      toast.error(`${Object.keys(errs).length} học viên lỗi — xem chi tiết`);
    }
  };

  return (
    <FormDialog
      open={certs.length > 0}
      onOpenChange={(o) => !o && onClose()}
      title={`In chứng chỉ đã chọn (${certs.length} học viên)`}
      className="max-w-3xl"
    >
      {previews.isPending ? (
        <Loading label="Đang tải dữ liệu in..." />
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Số chứng chỉ cấp khi in lần đầu — điền sẵn theo mã chính thức, sửa được trước khi in; in
            lại dùng số cũ. Mỗi học viên một trang.
          </p>
          <table className="w-full text-left text-sm">
            <thead className="bg-muted">
              <tr>
                {['Học viên', 'Hạng', 'Số chứng chỉ', ''].map((c) => (
                  <th key={c} className="whitespace-nowrap p-2">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d?.enrollment_id} className="border-t">
                  <td className="p-2">
                    {d?.student_code} · {d?.full_name}
                  </td>
                  <td className="p-2 text-xs">{d?.license_class || '—'}</td>
                  <td className="p-2">
                    {d?.cert_no ? (
                      <span className="font-mono text-xs">{d.cert_no}</span>
                    ) : (
                      <Input
                        className="min-w-72"
                        value={d ? certNoOf(d) : ''}
                        onChange={(e) =>
                          setCertNos((prev) => ({
                            ...prev,
                            [d?.enrollment_id ?? '']: e.target.value,
                          }))
                        }
                        placeholder="Nhập số cấp lần đầu"
                      />
                    )}
                    {!d?.cert_no && !d?.suggested_cert_no?.trim() && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Khóa chưa có mã chính thức, nhập số giấy xác nhận.
                      </p>
                    )}
                  </td>
                  <td className="p-2 text-xs text-destructive">
                    {errors[d?.enrollment_id ?? ''] ?? ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Đóng
            </Button>
            <Button onClick={run} disabled={busy || !allReady}>
              <Printer size={15} />
              {busy ? 'Đang in...' : 'In chứng chỉ đã chọn'}
            </Button>
          </div>
        </div>
      )}
    </FormDialog>
  );
}

// CardPrintDialog — tab 2: thẻ học viên đi đường trường (preview
// nội bộ — chưa có phôi chính thức; không cấp số, không audit
// phát hành).
