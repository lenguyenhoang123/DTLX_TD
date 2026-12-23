import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { getListMaintenanceQueryKey, useBulkUpdateOdometer, useListMaintenance } from '@/api/endpoints/vehicles/vehicles';
import type { BulkUpdateOdometer200DataItemsItem, ListMaintenance200DataItemsItem } from '@/api/models';

import { fmtKm } from './maintenance-meta';

// Cập nhật km nhiều xe (CN-F03 §5). Semantics BE: từng dòng tx riêng
// — dialog nhập km cho từng xe được tick và hiển thị kết quả theo
// dòng (không âm thầm bỏ qua lỗi).
export function BulkOdometerDialog({
  onClose,
}: {
  onClose: () => void;
}) {
  const update = useBulkUpdateOdometer();
  const [km, setKm] = useState<Record<string, string>>({});
  const [picked, setPicked] = useState<Record<string, ListMaintenance200DataItemsItem>>({});
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const query = useListMaintenance({ page, per_page: 20, sort: 'plate_number', search: search.trim() || undefined });
  const candidates = query.data?.data?.items ?? [];
  const total = query.data?.data?.total ?? 0;
  const [recordedAt, setRecordedAt] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [note, setNote] = useState('');
  const [results, setResults] = useState<
    BulkUpdateOdometer200DataItemsItem[] | null
  >(null);

  const chosen = useMemo(() => Object.values(picked), [picked]);
  const valid = useMemo(
    () =>
      chosen.filter((r) => {
        const raw = km[r.vehicle_id ?? '']?.trim() ?? '';
        if (!/^\d+$/.test(raw)) return false;
        // Không cho giảm km qua cập nhật thường (BE vẫn chặn — FE
        // báo sớm).
        if (r.current_km != null && Number(raw) < r.current_km)
          return false;
        return true;
      }),
    [chosen, km],
  );
  const pending = update.isPending;

  const submit = () => {
    if (pending || !valid.length) return;
    update.mutate(
      {
        data: {
          items: valid.map((r) => ({
            vehicle_id: r.vehicle_id ?? '',
            km: Number(km[r.vehicle_id ?? '']),
          })),
          ...(recordedAt ? { recorded_at: recordedAt } : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
        },
      },
      {
        onSuccess: (resp) => {
          const items = resp.data?.items ?? [];
          setResults(items);
          void queryClient.invalidateQueries({
            queryKey: getListMaintenanceQueryKey(),
          });
          const failed = items.filter((i) => !i.ok).length;
          if (failed === 0) {
            toast.success(`Đã cập nhật km cho ${items.length} xe`);
            onClose();
          } else {
            toast.warning(
              `${items.length - failed}/${items.length} xe cập nhật thành công`,
            );
          }
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      pending={pending}
      title="Cập nhật km nhiều xe"
      description="Mỗi xe cập nhật trong giao dịch riêng — kết quả báo theo dòng; số km mới không được nhỏ hơn số km hiện tại."
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ngày ghi nhận">
            <Input
              type="date"
              value={recordedAt}
              onChange={(e) => setRecordedAt(e.target.value)}
            />
          </Field>
          <Field label="Ghi chú chung">
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Tài xế báo cuối ngày..."
            />
          </Field>
        </div>

        <Field label="Tìm biển số">
          <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </Field>
        {query.isError && <p role="alert">{getErrorMessage(query.error)}</p>}
        <div className="flex items-center justify-between gap-2 text-sm">
          <span>Đã chọn {chosen.length} xe</span>
          <div className="flex gap-2">
            <Button variant="outline" disabled={page <= 1 || query.isFetching} onClick={() => setPage(page - 1)}>Trang trước</Button>
            <Button variant="outline" disabled={page * 20 >= total || query.isFetching} onClick={() => setPage(page + 1)}>Trang sau</Button>
          </div>
        </div>
        <div className="max-h-72 overflow-y-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-card">
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="p-2 font-medium" />
                <th className="p-2 font-medium">Biển số</th>
                <th className="p-2 font-medium">Km hiện tại</th>
                <th className="p-2 font-medium">Km mới</th>
              </tr>
            </thead>
            <tbody>
              {candidates.map((r) => {
                const id = r.vehicle_id ?? '';
                const raw = km[id] ?? '';
                const tooLow =
                  /^\d+$/.test(raw) &&
                  r.current_km != null &&
                  Number(raw) < r.current_km;
                return (
                  <tr key={id} className="border-b last:border-0">
                    <td className="w-8 p-2">
                      <input
                        type="checkbox"
                        aria-label={`Chọn ${r.plate_number}`}
                        checked={!!picked[id]}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setPicked((previous) => {
                            const next = { ...previous };
                            if (checked) next[id] = r;
                            else delete next[id];
                            return next;
                          });
                        }}
                      />
                    </td>
                    <td className="p-2 font-medium">{r.plate_number}</td>
                    <td className="p-2 text-muted-foreground">
                      {fmtKm(r.current_km)}
                    </td>
                    <td className="p-2">
                      <Input
                        inputMode="numeric"
                        className="h-8 w-28"
                        placeholder="km"
                        value={raw}
                        disabled={!picked[id]}
                        onChange={(e) =>
                          setKm((m) => ({ ...m, [id]: e.target.value }))
                        }
                      />
                      {tooLow && (
                        <p className="mt-1 text-xs text-destructive">
                          Không được giảm km
                        </p>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!candidates.length && (
                <tr>
                  <td className="p-4 text-center text-muted-foreground" colSpan={4}>
                    Không có xe trong bộ lọc hiện tại.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {results && (
          <div className="max-h-40 overflow-y-auto rounded-md border p-2 text-xs">
            {results.map((r) => (
              <p
                key={r.vehicle_id}
                className={r.ok ? 'text-success' : 'text-destructive'}
              >
                {r.plate_number || r.vehicle_id}:{' '}
                {r.ok ? 'thành công' : `lỗi — ${r.error}`}
              </p>
            ))}
          </div>
        )}

        <div className="ops-dialog-actions">
          <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
            Đóng
          </Button>
          <Button onClick={submit} disabled={!valid.length} loading={pending}>
            {pending
              ? 'Đang cập nhật...'
              : `Cập nhật ${valid.length || ''} xe`.trim()}
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}
