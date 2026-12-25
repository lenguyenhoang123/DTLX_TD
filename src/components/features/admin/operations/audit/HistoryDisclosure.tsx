import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { RecordHistoryTab, type HistoryEntityType } from './RecordHistoryTab';

/**
 * Nút mở Lịch sử ngay trong hộp chi tiết chưa có tab riêng: chỉ gọi API
 * khi người dùng thực sự mở, đóng lại thì không tải.
 */
export function HistoryDisclosure({
  entityType,
  entityId,
  label = 'Lịch sử thay đổi',
  version,
}: {
  entityType: HistoryEntityType;
  entityId?: string;
  label?: string;
  version?: number | string;
}) {
  const [open, setOpen] = useState(false);
  if (!entityId) return null;
  return (
    <div className="border-t pt-3">
      <Button variant="ghost" size="sm" onClick={() => setOpen((value) => !value)}>
        {open ? 'Ẩn' : 'Xem'} {label.toLowerCase()}
      </Button>
      {open && (
        <div className="mt-2">
          <RecordHistoryTab
            key={`${entityType}:${entityId}:${version ?? ''}`}
            entityType={entityType}
            entityId={entityId}
            enabled={open}
          />
        </div>
      )}
    </div>
  );
}
