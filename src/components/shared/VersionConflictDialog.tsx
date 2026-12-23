import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FormDialog } from '@/components/shared/FormDialog';
import { queryClient } from '@/lib/query-client';
import {
  VERSION_CONFLICT_MESSAGE,
  dismissVersionConflict,
  notifyVersionConflictReload,
  useVersionConflict,
} from '@/lib/version-conflict';

/**
 * Thông báo 409 VERSION_CONFLICT (dữ liệu đã bị người khác sửa) kèm nút
 * Tải lại làm mới dữ liệu đang xem. Gắn ở gốc ứng dụng; không dùng chung
 * với 409 CONFLICT cũ (trùng mã, trùng CCCD…).
 */
export function VersionConflictDialog() {
  const conflict = useVersionConflict();
  const [pending, setPending] = useState(false);
  const reload = async () => {
    setPending(true);
    try {
      await queryClient.invalidateQueries();
      // React Query báo dữ liệu mới cho màn hình ở nhịp kế tiếp; chờ nhịp đó để
      // biểu mẫu nhận đúng version vừa tải.
      await new Promise((resolve) => setTimeout(resolve, 0));
      notifyVersionConflictReload();
      dismissVersionConflict();
      toast.info('Đã tải dữ liệu mới. Kiểm tra lại rồi sửa tiếp.');
    } finally {
      setPending(false);
    }
  };
  return (
    <FormDialog
      open={Boolean(conflict)}
      onOpenChange={(open) => {
        if (!open) dismissVersionConflict();
      }}
      title="Dữ liệu đã thay đổi"
      className="z-[70] max-w-md"
      overlayClassName="z-[60]"
      footer={
        <>
          <Button variant="outline" onClick={() => dismissVersionConflict()}>
            Đóng
          </Button>
          <Button loading={pending} onClick={() => void reload()}>
            Tải lại
          </Button>
        </>
      }
    >
      <p className="text-sm">{conflict?.message ?? VERSION_CONFLICT_MESSAGE}</p>
      {conflict?.entityLabel && (
        <p className="mt-2 text-sm text-muted-foreground">
          Bản ghi: <b>{conflict.entityLabel}</b>
        </p>
      )}
    </FormDialog>
  );
}
