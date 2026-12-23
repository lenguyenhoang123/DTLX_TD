import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { useConfirmVehicleImport, usePreviewVehicleImport } from '@/api/endpoints/imports/imports';
import type { VehicleImportReport } from '@/api/models';
import { FormDialog } from '@/components/shared/FormDialog';
import { FileDropzone } from '@/components/shared/FileDropzone';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/stores/auth';
import { queryClient } from '@/lib/query-client';
import { getErrorMessage } from '@/utils/error';
import { canConfirmVehicleImport } from './vehicle-import';

export function VehicleImportDialog({ onClose }: { onClose: () => void }) {
  const allowed = useAuthStore(
    (s) => s.permissions.has('data:import') && s.permissions.has('vehicle:read'),
  );
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<VehicleImportReport | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const busy = useRef(false);
  const preview = usePreviewVehicleImport();
  const confirm = useConfirmVehicleImport();
  const pending = preview.isPending || confirm.isPending;
  const canConfirm = allowed && !!file && canConfirmVehicleImport(report, confirmed);

  const run = async (write: boolean) => {
    if (!allowed || !file || pending || busy.current || (write && !canConfirm)) return;
    busy.current = true;
    setError('');
    setReport(null);
    try {
      const response = await (write ? confirm : preview).mutateAsync({ data: { file } });
      if (!response.data) throw new Error('Chưa nhận được kết quả nhập danh sách xe.');
      setReport(response.data);
      setConfirmed(write);
      if (write) {
        await queryClient.invalidateQueries();
        toast.success('Đã xử lý tệp nhập xe');
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      busy.current = false;
    }
  };
  if (!allowed) return null;
  return (
    <FormDialog
      open
      onOpenChange={(open) => {
        if (!open && !pending && !busy.current) onClose();
      }}
      pending={pending}
      title="Nhập danh sách xe"
      description="Kiểm tra trước khi ghi dữ liệu. Không tự gán nhà đầu tư hoặc hạng đào tạo."
      className="max-w-3xl"
    >
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Tệp cần có biển số, hạng xe và hình thức sở hữu.
        </p>
        <div className="space-y-1.5">
          <span className="ui-field-label text-sm font-medium">Tệp danh sách xe</span>
          <FileDropzone
            file={file}
            onFileChange={(picked) => {
              if (busy.current) return;
              setFile(picked);
              setReport(null);
              setConfirmed(false);
              setError('');
            }}
            accept=".xlsx,.xls,.csv"
            disabled={pending}
            ariaLabel="Tệp danh sách xe"
            hint="Kiểm tra hợp lệ từng dòng trước khi ghi chính thức vào danh sách phương tiện."
            formats={['XLSX', 'XLS', 'CSV']}
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {report && (
          <div className="space-y-2 rounded-md border p-3 text-sm">
            <p className="font-medium">{confirmed ? 'Kết quả ghi dữ liệu' : 'Kết quả kiểm tra'}</p>
            <dl className="grid grid-cols-2 gap-2">
              {(
                [
                  ['Tổng dòng', report.total_rows],
                  ['Hợp lệ', report.valid_count],
                  ['Lỗi', report.invalid_count],
                  ['Trùng', report.skipped_duplicates],
                  ['Thêm mới', report.inserted],
                  ['Cập nhật', report.updated],
                  ['Không thay đổi', report.unchanged],
                  ['Đã ghi', report.applied],
                ] as const
              ).map(([label, value]) => (
                <div key={label}>
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="font-medium">{value ?? '—'}</dd>
                </div>
              ))}
            </dl>
            {!!report.errors?.length && (
              <ul className="max-h-52 list-disc overflow-y-auto pl-5 text-destructive">
                {report.errors.map((e, i) => (
                  <li key={i}>
                    Dòng {e.row ?? '—'} {e.column ? '· ' + e.column : ''}: {e.message}
                  </li>
                ))}
              </ul>
            )}
            {!confirmed && !canConfirm && (
              <p role="status" className="text-warning">
                Chỉ xác nhận khi có dòng hợp lệ và không còn lỗi. Sửa tệp rồi kiểm tra lại.
              </p>
            )}
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={pending} onClick={onClose}>
            Đóng
          </Button>
          <Button
            variant={report && !confirmed ? 'outline' : 'default'}
            loading={preview.isPending}
            disabled={!file || pending}
            onClick={() => void run(false)}
          >
            {preview.isPending ? 'Đang kiểm tra...' : 'Kiểm tra tệp'}
          </Button>
          <Button
            variant={canConfirm ? 'default' : 'outline'}
            loading={confirm.isPending}
            disabled={!canConfirm || pending}
            onClick={() => void run(true)}
          >
            {confirm.isPending ? 'Đang ghi...' : 'Xác nhận nhập'}
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}
