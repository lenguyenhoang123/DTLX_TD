import { useState } from 'react';
import { Drawer } from '@/components/shared/Drawer';
import { Loading } from '@/components/shared/Feedback';
import { Button } from '@/components/ui/button';
import { getErrorMessage } from '@/utils/error';
import { useMaintenanceHistory, useOdometerHistory } from '@/api/endpoints/vehicles/vehicles';
import { fmtDate } from '@/components/features/admin/format';

import { fmtKm, ODOMETER_SOURCE_LABELS } from './maintenance-meta';

// Lịch sử bảo dưỡng + lịch sử ghi km của một xe (CN-F03 §5-6:
// append-only, bảo toàn lịch sử).
export function MaintenanceHistoryDrawer({
  row,
  onClose,
}: {
  row: { vehicle_id?: string; plate_number?: string };
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'records' | 'odometer'>('records');
  const id = row.vehicle_id;
  const records = useMaintenanceHistory(
    id ?? '',
    { per_page: 50, sort: 'performed_at', order: 'desc' },
    { query: { enabled: !!id && tab === 'records' } },
  );
  const logs = useOdometerHistory(
    id ?? '',
    { per_page: 50, sort: 'recorded_at', order: 'desc' },
    { query: { enabled: !!id && tab === 'odometer' } },
  );

  return (
    <Drawer
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Lịch sử — ${row.plate_number ?? ''}`}
      description="Bản ghi bảo dưỡng và các lần ghi số km — dữ liệu chỉ ghi thêm, không sửa/xoá từ giao diện này."
    >
      <div className="mb-4 flex gap-2">
        <Button
          variant={tab === 'records' ? 'soft' : 'outline'}
          size="sm"
          onClick={() => setTab('records')}
        >
          Lần bảo dưỡng
        </Button>
        <Button
          variant={tab === 'odometer' ? 'soft' : 'outline'}
          size="sm"
          onClick={() => setTab('odometer')}
        >
          Lịch sử ghi km
        </Button>
      </div>

      {tab === 'records' &&
        (records.isPending ? (
          <Loading label="Đang tải lịch sử bảo dưỡng..." />
        ) : records.isError ? (
          <p role="alert" className="p-3 text-sm text-destructive">
            {getErrorMessage(records.error)}
          </p>
        ) : !records.data?.data?.length ? (
          <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
            Chưa có lần bảo dưỡng nào được ghi nhận.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="py-2 pr-2 font-medium">Ngày</th>
                <th className="py-2 pr-2 font-medium">Tại km</th>
                <th className="py-2 pr-2 font-medium">Nội dung</th>
                <th className="py-2 pr-2 font-medium">Nơi thực hiện</th>
                <th className="py-2 pr-2 font-medium">Hóa đơn</th>
                <th className="py-2 text-right font-medium">Chi phí</th>
              </tr>
            </thead>
            <tbody>
              {records.data.data.map((r) => (
                <tr key={r.id} className="border-b last:border-0">
                  <td className="py-2 pr-2">{fmtDate(r.performed_at)}</td>
                  <td className="py-2 pr-2">{fmtKm(r.km_at_service)}</td>
                  <td className="py-2 pr-2">{r.work_content}</td>
                  <td className="py-2 pr-2">{r.location || '—'}</td>
                  <td className="py-2 pr-2 text-muted-foreground">
                    {r.invoice_id ? `${r.invoice_id.slice(0, 8)}…` : '—'}
                  </td>
                  <td className="py-2 text-right font-medium">
                    {r.cost != null
                      ? `${r.cost.toLocaleString('vi-VN')}đ`
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}

      {tab === 'odometer' &&
        (logs.isPending ? (
          <Loading label="Đang tải lịch sử ghi km..." />
        ) : logs.isError ? (
          <p role="alert" className="p-3 text-sm text-destructive">
            {getErrorMessage(logs.error)}
          </p>
        ) : !logs.data?.data?.length ? (
          <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
            Chưa có lần ghi km nào.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="py-2 pr-2 font-medium">Ngày ghi</th>
                <th className="py-2 pr-2 font-medium">Km</th>
                <th className="py-2 pr-2 font-medium">Trước đó</th>
                <th className="py-2 pr-2 font-medium">Nguồn</th>
                <th className="py-2 pr-2 font-medium">Lý do / Ghi chú</th>
              </tr>
            </thead>
            <tbody>
              {logs.data.data.map((l) => (
                <tr key={l.id} className="border-b last:border-0">
                  <td className="py-2 pr-2">{fmtDate(l.recorded_at)}</td>
                  <td className="py-2 pr-2 font-medium">
                    {fmtKm(l.km)}
                  </td>
                  <td className="py-2 pr-2 text-muted-foreground">
                    {fmtKm(l.previous_km)}
                  </td>
                  <td className="py-2 pr-2">
                    {l.source
                      ? (ODOMETER_SOURCE_LABELS[l.source] ?? l.source)
                      : '—'}
                  </td>
                  <td className="py-2 pr-2 text-muted-foreground">
                    {[l.reason, l.note].filter(Boolean).join(' · ') ||
                      '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
    </Drawer>
  );
}
