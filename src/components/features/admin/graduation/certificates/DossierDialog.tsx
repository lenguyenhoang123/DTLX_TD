import { useState } from 'react';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FormDialog } from '@/components/shared/FormDialog';
import { Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { StatusBadge } from '@/components/features/admin/common';
import { downloadEnrollmentDocument, useGetEnrollmentDossierStatus } from '@/api/endpoints/enrollments/enrollments';
import type { CertificateView } from '@/api/models';
import { saveDossierZip } from './certificate-rows';

export function DossierDialog({
  cert,
  onClose,
}: {
  cert: CertificateView | null;
  onClose: () => void;
}) {
  const eid = cert?.enrollment_id ?? '';
  const q = useGetEnrollmentDossierStatus(eid, { query: { enabled: !!eid } });
  const [busyKey, setBusyKey] = useState('');

  const downloadOne = async (docType: string) => {
    if (!eid) return;
    setBusyKey(docType);
    try {
      const r = await downloadEnrollmentDocument(eid, docType);
      if (r.data?.url) window.open(r.data.url, '_blank', 'noopener');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyKey('');
    }
  };

  const downloadAll = async () => {
    if (!cert) return;
    setBusyKey('all');
    try {
      await saveDossierZip(cert);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyKey('');
    }
  };

  const items = q.data?.data?.items ?? [];
  const fileCount = items.filter((i) => i.has_file).length;
  return (
    <FormDialog
      open={!!cert}
      onOpenChange={(o) => !o && onClose()}
      title={`Hồ sơ học — ${cert?.student_code ?? ''} ${cert?.full_name ?? ''}`}
      className="max-w-2xl"
    >
      {q.isPending ? (
        <Loading label="Đang tải hồ sơ..." />
      ) : q.isError ? (
        <p role="alert" className="text-sm text-destructive">{getErrorMessage(q.error)}</p>
      ) : (
        <div className="space-y-3">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted">
              <tr>
                <th>Giấy tờ</th>
                <th>File</th>
                <th>Bản giấy</th>
                <th className="text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.doc_type} className="border-t">
                  <td className="p-2">
                    {i.label}
                    {i.required ? <span className="text-destructive"> *</span> : null}
                  </td>
                  <td className="p-2">
                    <StatusBadge
                      label={i.has_file ? 'Có file' : 'Chưa có'}
                      tone={i.has_file ? 'good' : 'muted'}
                    />
                  </td>
                  <td className="p-2">
                    <StatusBadge
                      label={i.has_paper ? 'Có giấy' : '—'}
                      tone={i.has_paper ? 'good' : 'muted'}
                    />
                  </td>
                  <td className="p-2 text-right">
                    {i.has_file && i.doc_type && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => downloadOne(i.doc_type as string)}
                        disabled={busyKey === i.doc_type}
                      >
                        <Download size={14} />
                        Tải
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              {fileCount} file · quyền tải kiểm tra theo phạm vi từng hồ sơ.
            </p>
            <Button
              variant="outline"
              onClick={downloadAll}
              disabled={busyKey === 'all' || fileCount === 0}
            >
              <Download size={14} />
              {busyKey === 'all' ? 'Đang đóng gói...' : 'Tải bộ hồ sơ (.zip)'}
            </Button>
          </div>
        </div>
      )}
    </FormDialog>
  );
}
