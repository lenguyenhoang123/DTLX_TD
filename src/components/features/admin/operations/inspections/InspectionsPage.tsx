import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/shared/Field';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { CopyTableButton } from '@/components/shared/CopyTableButton';
import { hasPermission } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { useServerList } from '@/hooks/use-server-list';
import { useVehicleExpiryWarnDays } from '@/hooks/use-vehicle-expiry-warn-days';
import { fetchAllFiltered } from '@/lib/fetch-all';
import { formatPlate } from '@/components/features/admin/format';
import { queryClient } from '@/lib/query-client';
import { ifMatchHeader } from '@/lib/if-match';
import {
  getGetVehicleQueryKey,
  getListVehiclesQueryKey,
  listVehicles,
  moveInspectionStep,
  updateVehicle,
  useListVehicles,
} from '@/api/endpoints/vehicles/vehicles';
import type { Vehicle } from '@/api/models';
import { OWNERSHIP_LABELS } from '@/components/features/admin/vehicles/vehicle-meta';
import { Expiry } from '@/components/features/admin/vehicles/Expiry';
import { ownerSubmissions, savedChecklist } from '@/components/features/admin/vehicles/dossier';
import { INSPECTION_STEPS } from '@/components/features/admin/operations/inspections/inspection-meta';
import {
  brandOf,
  investorOf,
  inspectionModeParams,
  performStepChange,
  REGISTRATION_COPY_HEADERS,
  registrationCopyRows,
  stepErrorMessage,
  type InspectionMode,
} from '@/components/features/admin/operations/inspections/inspection-logic';
import { VehiclePapersDialog } from '@/components/features/admin/operations/inspections/VehiclePapersDialog';
import { PermitDialog } from '@/components/features/admin/operations/inspections/PermitDialog';

export function InspectionsPage() {
  const { days, ready } = useVehicleExpiryWarnDays();
  if (!ready) {
    return (
      <section className="space-y-4">
        <header className="ops-page-heading">
          <div>
            <h1 className="text-2xl font-semibold">Xét xe – giấy phép xe tập lái</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Đang tải ngưỡng cảnh báo giấy tờ xe…
            </p>
          </div>
        </header>
      </section>
    );
  }
  return <InspectionsList warnDays={days} />;
}

type ListFilters = {
  inspection_step?: number;
  status?: string;
  ownership_type?: string;
};

const MODE_OPTIONS: { value: InspectionMode; label: (warnDays: number) => string }[] = [
  { value: 'queue', label: (d) => `Xe cần xét (hạn ≤ ${d} ngày hoặc đang xét)` },
  { value: 'expired', label: () => 'Giấy phép đã hết hạn' },
  { value: 'soon', label: (d) => `Giấy phép sắp hết hạn ≤ ${d} ngày` },
  { value: 'all', label: () => 'Mọi xe' },
];

function InspectionsList({ warnDays }: { warnDays: number }) {
  const permissions = useAuthStore((s) => s.permissions);
  const canInspect = hasPermission(permissions, 'vehicle:inspect');
  const canManage = hasPermission(permissions, 'vehicle:manage');
  const list = useServerList<ListFilters>({
    // Hạn giấy phép gần nhất trước (máy chủ lọc + xếp trước khi phân trang).
    sort: 'permit_expires_at',
    order: 'asc',
  });
  const [mode, setMode] = useState<InspectionMode>('queue');
  const [permitVehicle, setPermitVehicle] = useState<Vehicle | null>(null);
  const [papersId, setPapersId] = useState<string | null>(null);

  const params = useMemo(
    () => ({
      ...list.params,
      per_page: list.perPage,
      ...inspectionModeParams(mode, warnDays),
    }),
    [list.params, list.perPage, mode, warnDays],
  );
  const q = useListVehicles(params);
  const counts = q.data?.inspection_counts ?? [0, 0, 0, 0, 0];

  const columns: ServerColumn<Vehicle>[] = useMemo(
    () => [
      {
        id: 'vehicle',
        header: 'Xe',
        sortKey: 'plate_number',
        cell: (v) => (
          <div>
            <p className="whitespace-nowrap font-medium">{formatPlate(v.plate_number)}</p>
            <p className="text-xs text-muted-foreground">
              {[brandOf(v), v.license_class].filter(Boolean).join(' · ') || '—'}
            </p>
          </div>
        ),
      },
      {
        id: 'investor',
        header: 'Nhà đầu tư',
        cell: (v) => investorOf(v),
      },
      {
        id: 'permit',
        header: 'Hết hạn giấy phép',
        sortKey: 'permit_expires_at',
        cell: (v) => <Expiry date={v.permit_expires_at} days={warnDays} />,
      },
      {
        id: 'inspection',
        header: 'Đăng kiểm',
        cell: (v) => <Expiry date={v.inspection_expires_at} days={warnDays} />,
      },
      {
        id: 'insurance',
        header: 'Bảo hiểm',
        cell: (v) => <Expiry date={v.insurance_expires_at} days={warnDays} />,
      },
      {
        id: 'owner-docs',
        header: 'Giấy tờ chủ xe nộp',
        cell: (v) => <OwnerDocsCell vehicle={v} canManage={canManage} />,
      },
      {
        id: 'step',
        header: 'Bước',
        sortKey: 'inspection_step',
        cell: (v) => (
          <StepSelect
            vehicle={v}
            canInspect={canInspect}
            onIssued={(vehicle) => setPermitVehicle(vehicle)}
          />
        ),
      },
      {
        id: 'papers',
        header: 'Giấy tờ',
        cell: (v) => (
          <Button
            variant="outline"
            size="sm"
            disabled={!v.id}
            onClick={() => setPapersId(v.id ?? null)}
          >
            Giấy tờ
          </Button>
        ),
      },
    ],
    [warnDays, canManage, canInspect],
  );

  return (
    <section className="space-y-4">
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">Xét xe – giấy phép xe tập lái</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Xe hết hạn hoặc sắp hết hạn trong {warnDays} ngày: chủ xe đi đăng kiểm, nộp lại giấy
            tờ xe, bảo hiểm còn hạn, phiếu đăng kiểm mới; trung tâm đăng ký với Sở Xây dựng để
            cấp giấy phép xe tập lái.
          </p>
        </div>
        <CopyTableButton
          label="Sao chép danh sách xe đủ hồ sơ"
          scope="filtered"
          headers={REGISTRATION_COPY_HEADERS}
          rows={async () => {
            const { rows, truncated } = await fetchAllFiltered((p) =>
              listVehicles({
                ...p,
                inspection_step: 2,
                sort: 'plate_number',
                order: 'asc',
              }),
            );
            if (truncated) {
              toast.warning(
                'Danh sách vượt 2.000 xe — chỉ sao chép phần đầu, hãy lọc thêm.',
              );
            }
            return registrationCopyRows(rows);
          }}
        />
      </header>

      <div className="grid grid-cols-5 gap-2">
        {INSPECTION_STEPS.map((s, i) => (
          <div key={s.value} className="rounded-lg border bg-card px-3 py-2" data-step={s.value}>
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                {i + 1}
              </span>
              <span className="text-xs font-medium text-muted-foreground">{s.label}</span>
            </div>
            <p className="mt-1 text-xl font-semibold tabular-nums" data-count={counts[s.value] ?? 0}>
              {counts[s.value] ?? 0}
            </p>
          </div>
        ))}
      </div>

      {/* 8 cột vừa bề ngang 1500px, không phải kéo ngang */}
      <div className="[&_td]:!px-2.5 [&_th]:!px-2.5">
        <ServerTable
          data={q.data?.data}
          meta={q.data?.meta}
          columns={columns}
          rowKey={(v) => v.id ?? ''}
          isPending={q.isPending}
          isError={q.isError}
          error={q.error}
          onRetry={() => void q.refetch()}
          searchInput={list.searchInput}
          onSearchInput={list.setSearchInput}
          searchPlaceholder="Tìm biển số / số GP / IMEI..."
          toolbar={
            <>
              <Select
                aria-label="Chế độ xem"
                className="w-auto"
                value={mode}
                onChange={(e) => {
                  setMode(e.target.value as InspectionMode);
                  list.setPage(1);
                }}
              >
                {MODE_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label(warnDays)}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Bước xét xe"
                className="w-auto"
                value={
                  list.filters.inspection_step === undefined
                    ? ''
                    : String(list.filters.inspection_step)
                }
                onChange={(e) =>
                  list.setFilter(
                    'inspection_step',
                    e.target.value === '' ? undefined : Number(e.target.value),
                  )
                }
              >
                <option value="">Tất cả bước</option>
                {INSPECTION_STEPS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Trạng thái xe"
                className="w-auto"
                value={list.filters.status ?? ''}
                onChange={(e) => list.setFilter('status', e.target.value || undefined)}
              >
                <option value="">Mọi trạng thái</option>
                <option value="ACTIVE">Hoạt động</option>
                <option value="MAINTENANCE">Bảo trì</option>
                <option value="INACTIVE">Ngừng</option>
              </Select>
              <Select
                aria-label="Loại sở hữu"
                className="w-auto"
                value={list.filters.ownership_type ?? ''}
                onChange={(e) => list.setFilter('ownership_type', e.target.value || undefined)}
              >
                <option value="">Mọi loại sở hữu</option>
                {Object.entries(OWNERSHIP_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </>
          }
          sort={list.sort}
          order={list.order}
          onToggleSort={list.toggleSort}
          page={list.page}
          onPage={list.setPage}
          perPage={list.perPage}
          onPerPage={list.setPageSize}
        />
      </div>

      <p className="text-xs text-muted-foreground">
        Chọn "Đã cấp giấy phép" để nhập số và hạn giấy phép mới; xe sẽ được tính lại lưu lượng.
      </p>

      {permitVehicle && (
        <PermitDialog vehicle={permitVehicle} onClose={() => setPermitVehicle(null)} />
      )}
      {papersId && (
        <VehiclePapersDialog vehicleId={papersId} onClose={() => setPapersId(null)} />
      )}
    </section>
  );
}

/** Chọn bước ngay trên dòng; máy chủ từ chối thì trả lại giá trị cũ. */
function StepSelect({
  vehicle,
  canInspect,
  onIssued,
}: {
  vehicle: Vehicle;
  canInspect: boolean;
  onIssued: (vehicle: Vehicle) => void;
}) {
  const [override, setOverride] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const current = vehicle.inspection_step ?? 0;
  const value = override ?? current;

  // Dữ liệu máy chủ đã về đúng giá trị vừa lưu: bỏ bản lạc quan để không
  // che thay đổi sau đó của người khác.
  useEffect(() => {
    if (override !== null && current === override) setOverride(null);
  }, [current, override]);

  const change = async (next: number) => {
    if (!vehicle.id || pending || next === value) return;
    setPending(true);
    const result = await performStepChange({
      vehicleId: vehicle.id,
      next,
      save: (id, body) => moveInspectionStep(id, body),
      onOptimistic: setOverride,
      onRevert: () => setOverride(null),
      onSaved: (saved) => {
        void queryClient.invalidateQueries({ queryKey: getListVehiclesQueryKey() });
        void queryClient.invalidateQueries({ queryKey: getGetVehicleQueryKey(vehicle.id!) });
        if (saved === 4) onIssued(vehicle);
      },
    });
    setPending(false);
    if (!result.ok) {
      const message = stepErrorMessage(result.error);
      if (message) toast.error(message);
    }
  };

  return (
    <div className="w-[248px]">
      <Select
        aria-label={`Bước xét xe ${vehicle.plate_number ?? ''}`}
        value={String(value)}
        disabled={!canInspect || pending}
        onChange={(e) => void change(Number(e.target.value))}
      >
        {INSPECTION_STEPS.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </Select>
    </div>
  );
}

/** Bốn giấy tờ chủ xe nộp, tích ngay trên dòng (dữ liệu hồ sơ xe hiện có). */
function OwnerDocsCell({ vehicle, canManage }: { vehicle: Vehicle; canManage: boolean }) {
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const items = ownerSubmissions(vehicle);

  const toggle = async (key: string, checked: boolean) => {
    if (!vehicle.id || pendingKey) return;
    setPendingKey(key);
    try {
      await updateVehicle(
        vehicle.id,
        { dossier_checklist: { ...savedChecklist(vehicle), [key]: checked } },
        { headers: ifMatchHeader('vehicles', vehicle.id, vehicle.version) },
      );
      void queryClient.invalidateQueries({ queryKey: getListVehiclesQueryKey() });
      void queryClient.invalidateQueries({ queryKey: getGetVehicleQueryKey(vehicle.id) });
      toast.success('Đã lưu giấy tờ chủ xe nộp');
    } catch (err) {
      const message = stepErrorMessage(err);
      if (message) toast.error(message);
    } finally {
      setPendingKey(null);
    }
  };

  return (
    <div className="space-y-1 text-[12.5px]">
      {items.map((item) => {
        const checked = item.auto && item.saved !== false;
        return (
          <label key={item.slot} className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={checked}
              disabled={!canManage || !item.auto || pendingKey === item.key}
              onChange={(e) => void toggle(item.key, e.target.checked)}
            />
            <span className={checked ? '' : 'text-muted-foreground'}>
              {item.label}
              {item.hasFile ? ' · có ảnh' : ''}
            </span>
          </label>
        );
      })}
    </div>
  );
}
