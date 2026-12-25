import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ifMatchHeader } from '@/lib/if-match';
import { notifyVersionConflict, useVersionConflictReloadEpoch } from '@/lib/version-conflict';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/shared/Field';
import { Loading } from '@/components/shared/Feedback';
import { hasPermission } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { queryClient } from '@/lib/query-client';
import { toApiError } from '@/lib/api-error';
import { getErrorMessage } from '@/utils/error';
import { fmtMoney } from '@/components/features/admin/format';
import { panel } from '@/components/features/admin/finance/extended-shared';
import { getListSettingsQueryKey, upsertSetting, useGetSetting } from '@/api/endpoints/settings/settings';
import { useGetPayrollRoster } from '@/api/endpoints/finance/finance';
import {
  changedUnitPrices,
  conflictingUnitPrices,
  fmtInsuranceRate,
  mergeUnitPrices,
  unitPriceEntries,
} from './unit-prices';

const SETTING_KEY = 'fees.schedule';

/**
 * C-41: khối "Đơn giá dùng để tính các khoản thu" cuối trang Ngân sách.
 * Chỉ đọc/ghi setting khi có quyền; sửa đơn giá phải có setting:manage.
 */
export function UnitPrices() {
  const perms = useAuthStore((s) => s.permissions);
  const canRead = hasPermission(perms, 'setting:read');
  const canManage = hasPermission(perms, 'setting:manage');
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [originalAmounts, setOriginalAmounts] = useState<Record<string, number>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Thiếu setting:read thì không gọi API nào (enabled=false) và ẩn cả khối.
  const detail = useGetSetting(SETTING_KEY, { query: { enabled: canRead, retry: false } });
  const roster = useGetPayrollRoster({ query: { enabled: canRead, retry: false } });
  const reloadEpoch = useVersionConflictReloadEpoch('settings', detail.data?.data?.id, SETTING_KEY);

  useEffect(() => {
    setDraft({});
    setOriginalAmounts({});
    setError('');
  }, [reloadEpoch]);

  if (!canRead) return null;

  const entries = unitPriceEntries(detail.data?.data?.value);
  const rate = fmtInsuranceRate(roster.data?.data?.employer_insurance_rate);
  const detailError = detail.isError ? toApiError(detail.error) : null;
  const notConfigured = Object.keys(draft).length === 0 &&
    (detailError?.status === 404 || (!detailError && entries.length === 0));

  const onSave = async () => {
    if (saving || !canManage) return;
    const result = changedUnitPrices(entries, draft, originalAmounts);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (Object.keys(result.changed).length === 0) {
      setError('');
      toast.info('Chưa có đơn giá nào thay đổi');
      return;
    }
    setError('');
    setSaving(true);
    try {
      // Lấy bản mới nhất trước khi ghi để không đè thay đổi của người khác.
      const latest = await detail.refetch();
      if (latest.isError || !latest.data) {
        setError('Không tải được biểu phí mới nhất nên chưa lưu. Vui lòng thử lại.');
        return;
      }
      const row = latest.data.data;
      const headers = ifMatchHeader('settings', row?.id, row?.version);
      if (!headers) {
        setError('Không xác định được phiên bản biểu phí mới nhất nên chưa lưu. Vui lòng tải lại.');
        return;
      }
      const conflicts = conflictingUnitPrices(row?.value, result.changed, originalAmounts);
      if (conflicts.length > 0) {
        notifyVersionConflict({ entityType: 'settings', entityId: row?.id, entityLabel: 'Biểu phí', settingKey: SETTING_KEY });
        setError('Đơn giá vừa thay đổi ở nơi khác nên chưa lưu. Vui lòng tải lại biểu phí.');
        return;
      }
      const merged = mergeUnitPrices(row?.value, result.changed);
      if (merged.missing.length > 0) {
        setError('Biểu phí vừa thay đổi ở nơi khác nên chưa lưu. Vui lòng tải lại trang.');
        return;
      }
      const response = await upsertSetting(SETTING_KEY, { value: merged.value }, { headers });
      await queryClient.cancelQueries({ queryKey: detail.queryKey, exact: true });
      queryClient.setQueryData(detail.queryKey, response);
      toast.success('Đã lưu đơn giá');
      setDraft({});
      setOriginalAmounts({});
      void queryClient.invalidateQueries({ queryKey: getListSettingsQueryKey() });
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className={panel}>
      <div className="mb-3">
        <h2 className="text-base font-semibold">Đơn giá dùng để tính các khoản thu</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Đơn giá chuẩn của các khoản phí đang áp dụng khi lập phiếu thu; danh mục lấy từ Cài đặt →
          Biểu phí.
        </p>
      </div>

      <div className="mb-4 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
        <span className="text-muted-foreground">Bảo hiểm trung tâm đóng (%)</span>
        <span className="font-semibold tabular-nums">{rate ?? 'Chưa có dữ liệu'}</span>
        <span className="text-xs text-muted-foreground">Sửa ở trang Lương</span>
      </div>

      {detail.isPending ? (
        <Loading label="Đang tải đơn giá..." />
      ) : detailError && detailError.status !== 404 ? (
        <div className="space-y-2 text-sm">
          <p className="text-destructive">{getErrorMessage(detailError)}</p>
          <Button variant="outline" size="sm" onClick={() => void detail.refetch()}>
            Thử lại
          </Button>
        </div>
      ) : notConfigured ? (
        <p className="text-sm text-muted-foreground">Chưa lập biểu phí trong Cài đặt</p>
      ) : (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            {entries.map((entry) =>
              canManage ? (
                <Field key={entry.code} label={entry.label}>
                  <Input
                    type="number"
                    min={0}
                    step={1}
                    inputMode="numeric"
                    disabled={saving}
                    value={draft[entry.code] ?? String(entry.amount)}
                    onChange={(e) => {
                      const value = e.target.value;
                      setOriginalAmounts((originals) =>
                        Object.hasOwn(originals, entry.code) ? originals : { ...originals, [entry.code]: entry.amount },
                      );
                      setDraft((d) => ({ ...d, [entry.code]: value }));
                      setError('');
                    }}
                  />
                </Field>
              ) : (
                <div key={entry.code} className="text-sm">
                  <p className="text-muted-foreground">{entry.label}</p>
                  <p className="font-medium tabular-nums">{fmtMoney(entry.amount)}</p>
                </div>
              ),
            )}
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {canManage && (
            <Button onClick={() => void onSave()} disabled={saving}>
              Lưu đơn giá
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
