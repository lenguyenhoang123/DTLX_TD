import { maskStudentIdentity } from '@/lib/mask-student-identity';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FormDialog } from '@/components/shared/FormDialog';
import { Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { certPreview } from '@/api/endpoints/report2/report2';
import { downloadEnrollmentDocument } from '@/api/endpoints/enrollments/enrollments';
import { downloadStudentCardPng, printPages, studentCardPageHtml } from '@/lib/print';
import type { CertificateView, CertPrintView } from '@/api/models';

export function CardPrintDialog({
  certs,
  onClose,
}: {
  certs: CertificateView[];
  onClose: () => void;
}) {
  const ids = certs.map((c) => c.enrollment_id ?? '').filter(Boolean);
  const previews = useQuery({
    queryKey: ['card-previews', ...ids],
    queryFn: () =>
      Promise.all(
        ids.map(async (id) => {
          const pv = await certPreview(id);
          let photo: string | undefined;
          try {
            const u = await downloadEnrollmentDocument(id, 'portrait');
            photo = u.data?.url;
          } catch {
            photo = undefined;
          }
          return { view: pv.data, photo };
        }),
      ),
    enabled: ids.length > 0,
  });
  const [busy, setBusy] = useState(false);
  const rows = previews.data ?? [];

  const run = async () => {
    setBusy(true);
    await printPages(
      rows
        .filter((r) => r.view)
        .map((r) => studentCardPageHtml(r.view as CertPrintView, r.photo))
        .join('\n'),
    );
    setBusy(false);
    onClose();
  };

  return (
    <FormDialog
      open={certs.length > 0}
      onOpenChange={(o) => !o && onClose()}
      title={`Thẻ học viên đi đường trường (${certs.length})`}
      className="max-w-3xl"
    >
      {previews.isPending ? (
        <Loading label="Đang tải dữ liệu thẻ..." />
      ) : previews.isError ? (
        <p role="alert">Không tải được dữ liệu thẻ.</p>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Bản xem trước nội bộ — chưa phải mẫu thẻ chính thức. Ảnh chân dung lấy từ giấy tờ đã tải lên.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {rows.map((r) => (
              <div key={r.view?.enrollment_id} className="flex gap-3 rounded border p-3">
                {r.photo ? (
                  <img src={r.photo} alt="" className="h-24 w-[72px] rounded object-cover" />
                ) : (
                  <div className="flex h-24 w-[72px] items-center justify-center rounded border border-dashed text-[10px] text-muted-foreground">
                    Chưa có ảnh
                  </div>
                )}
                <div className="flex-1 text-sm">
                  <p className="font-medium">{r.view?.full_name}</p>
                  <p className="text-xs text-muted-foreground">{r.view?.student_code}</p>
                  <p className="text-xs">Hạng: {r.view?.license_class || '—'}</p>
                  <p className="text-xs">CCCD: {maskStudentIdentity(r.view?.cccd_number)}</p>
                  {r.view && (
                    <Button
                      variant="outline"
                      className="mt-2 h-7 px-2 text-xs"
                      onClick={() =>
                        void downloadStudentCardPng(r.view as CertPrintView, r.photo).catch((err) =>
                          toast.error(getErrorMessage(err)),
                        )
                      }
                    >
                      <Download size={12} />
                      Tải ảnh PNG
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Đóng
            </Button>
            <Button onClick={run} disabled={busy || !rows.length}>
              <Printer size={15} />
              {busy ? 'Đang in...' : 'In thẻ đã chọn'}
            </Button>
          </div>
        </div>
      )}
    </FormDialog>
  );
}

// DossierDialog — tab 3: danh sách giấy tờ + tải từng file + tải
// bộ hồ sơ (zip — BE scope-check + audit DOSSIER_DOWNLOAD).
