import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useUpsertSetting } from '@/api/endpoints/settings/settings';
import { getListMaintenanceQueryKey } from '@/api/endpoints/vehicles/vehicles';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/shared/Field';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { getErrorMessage } from '@/utils/error';

export function MaintenanceDefaults({ interval, warning }: { interval?: number; warning?: number }) {
  const canEdit = useAuthStore((state) => state.permissions.has('setting:manage'));
  const save = useUpsertSetting();
  const [draft, setDraft] = useState<{ interval: string; warning: string } | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || !canEdit) return;
    const interval_km = Number(draft.interval);
    const warn_km = Number(draft.warning);
    if (warn_km >= interval_km) {
      toast.error('Ngưỡng báo trước phải nhỏ hơn chu kỳ.');
      return;
    }
    save.mutate({ key: 'vehicle.maintenance', data: { value: { interval_km, warn_km } } }, {
      onSuccess: () => {
        setDraft(null);
        void queryClient.invalidateQueries({ queryKey: getListMaintenanceQueryKey() });
        toast.success('Đã lưu cấu hình bảo dưỡng chung.');
      },
      onError: (error) => toast.error(getErrorMessage(error)),
    });
  }

  return (
    <div className="mb-4 flex flex-wrap items-end gap-3">
      {draft && canEdit ? (
        <form className="flex flex-wrap items-end gap-3" onSubmit={submit}>
          <Field label="Chu kỳ chung (km)"><Input required type="number" min={1} value={draft.interval} onChange={(event) => setDraft({ ...draft, interval: event.target.value })} /></Field>
          <Field label="Báo trước (km)"><Input required type="number" min={0} value={draft.warning} onChange={(event) => setDraft({ ...draft, warning: event.target.value })} /></Field>
          <Button type="submit" disabled={save.isPending}>Lưu cấu hình</Button>
          <Button type="button" variant="outline" onClick={() => setDraft(null)}>Hủy</Button>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <span>Chu kỳ chung {interval?.toLocaleString('vi-VN') ?? '—'} km · Báo trước {warning?.toLocaleString('vi-VN') ?? '—'} km</span>
          {canEdit && interval != null && warning != null && <Button type="button" variant="outline" onClick={() => setDraft({ interval: String(interval), warning: String(warning) })}>Sửa cấu hình chung</Button>}
        </div>
      )}
    </div>
  );
}
