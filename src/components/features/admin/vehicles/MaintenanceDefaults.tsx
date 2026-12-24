import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { getSetting, useUpsertSetting } from '@/api/endpoints/settings/settings';
import type { SettingResponseData } from '@/api/models';
import { canCreateSetting } from '@/components/features/admin/settings/setting-write';
import { getListMaintenanceQueryKey } from '@/api/endpoints/vehicles/vehicles';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/shared/Field';
import { toApiError } from '@/lib/api-error';
import { useIfMatchHeader } from '@/lib/if-match';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { useVersionConflictReloadEpoch } from '@/lib/version-conflict';
import { getErrorMessage } from '@/utils/error';

const SETTING_KEY = 'vehicle.maintenance';

export function MaintenanceDefaults({ interval, warning }: { interval?: number; warning?: number }) {
  const reloadEpoch = useVersionConflictReloadEpoch('settings', undefined, SETTING_KEY);
  return <MaintenanceDefaultsEditor key={reloadEpoch} interval={interval} warning={warning} />;
}

function MaintenanceDefaultsEditor({ interval, warning }: { interval?: number; warning?: number }) {
  const canEdit = useAuthStore((state) => state.permissions.has('setting:manage'));
  const [draft, setDraft] = useState<{
    interval: string;
    warning: string;
    original?: SettingResponseData;
  } | null>(null);
  const [checking, setChecking] = useState(false);
  const { header: headers } = useIfMatchHeader(
    'settings', draft?.original?.id, draft?.original?.version, () => setDraft(null),
  );
  const save = useUpsertSetting({ request: { headers } });

  async function startEdit() {
    if (checking || save.isPending) return;
    setChecking(true);
    try {
      // Danh sách bảo dưỡng không trả ID/version; dùng cùng lần GET cho giá trị và khóa.
      const { data: original } = await getSetting(SETTING_KEY);
      setDraft({
        interval: String(original?.value?.interval_km ?? 5000),
        warning: String(original?.value?.warn_km ?? 500),
        original,
      });
    } catch (error) {
      if (toApiError(error).status === 404) {
        setDraft({ interval: '5000', warning: '500' });
      } else {
        toast.error(getErrorMessage(error));
      }
    } finally {
      setChecking(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || !canEdit || checking || save.isPending) return;
    const interval_km = Number(draft.interval);
    const warn_km = Number(draft.warning);
    if (warn_km >= interval_km) {
      toast.error('Ngưỡng báo trước phải nhỏ hơn chu kỳ.');
      return;
    }
    setChecking(true);
    try {
      if (!headers && !(await canCreateSetting(SETTING_KEY, 'Cấu hình bảo dưỡng chung'))) return;
      await save.mutateAsync({ key: SETTING_KEY, data: { value: { interval_km, warn_km } } });
      setDraft(null);
      void queryClient.invalidateQueries({ queryKey: getListMaintenanceQueryKey() });
      toast.success('Đã lưu cấu hình bảo dưỡng chung.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="mb-4 flex flex-wrap items-end gap-3">
      {draft && canEdit ? (
        <form className="flex flex-wrap items-end gap-3" onSubmit={submit}>
          <Field label="Chu kỳ chung (km)"><Input required type="number" min={1} value={draft.interval} onChange={(event) => setDraft({ ...draft, interval: event.target.value })} /></Field>
          <Field label="Báo trước (km)"><Input required type="number" min={0} value={draft.warning} onChange={(event) => setDraft({ ...draft, warning: event.target.value })} /></Field>
          <Button type="submit" disabled={save.isPending || checking}>Lưu cấu hình</Button>
          <Button type="button" variant="outline" disabled={save.isPending || checking} onClick={() => setDraft(null)}>Hủy</Button>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <span>Chu kỳ chung {interval?.toLocaleString('vi-VN') ?? '—'} km · Báo trước {warning?.toLocaleString('vi-VN') ?? '—'} km</span>
          {canEdit && <Button type="button" variant="outline" disabled={checking || save.isPending} onClick={() => void startEdit()}>{checking ? 'Đang tải...' : 'Sửa cấu hình chung'}</Button>}
        </div>
      )}
    </div>
  );
}
