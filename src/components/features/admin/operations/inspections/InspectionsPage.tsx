import { useMemo, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/shared/Field';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { CopyTableButton } from '@/components/shared/CopyTableButton';
import { Can } from '@/auth/PermissionGuard';
import { useServerList } from '@/hooks/use-server-list';
import { useVehicleExpiryWarnDays } from '@/hooks/use-vehicle-expiry-warn-days';
import { fetchAllFiltered } from '@/lib/fetch-all';
import { listVehicles, useListVehicles } from '@/api/endpoints/vehicles/vehicles';
import type { ListVehiclesParams, Vehicle } from '@/api/models';
import { StatusBadge } from '@/components/features/admin/common';
import { fmtDate } from '@/components/features/admin/format';
import { INSPECTION_STEPS, stepLabel } from '@/components/features/admin/operations/inspections/inspection-meta';
import { TransitionDialog } from '@/components/features/admin/operations/inspections/TransitionDialog';

/** Lựa chọn lọc hạn giấy tờ: ngưỡng Cài đặt + 30/60/90, bỏ trùng, tăng dần. */
export function docsExpiringDayOptions(warnDays: number): number[] {
  return [...new Set([warnDays, 30, 60, 90])].sort((a, b) => a - b);
}

export function InspectionsPage() {
  const { days, ready } = useVehicleExpiryWarnDays();
  if (!ready) {
    return (
      <section className="space-y-4">
        <header className="ops-page-heading">
          <div>
            <h1 className="text-2xl font-semibold">Xét xe – giấy phép tập lái</h1>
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

function InspectionsList({ warnDays }: { warnDays: number }) {
  const list = useServerList<{
    inspection_step?: number;
    status?: string;
    ownership_type?: string;
    docs_expiring_days?: number;
  }>({
    sort: 'inspection_step',
    // ORM-023 ([D] §7.2) — xét xe mặc định gom xe có giấy tờ hết /
    // sắp hết hạn trong ngưỡng cảnh báo hạn giấy tờ xe (alerts.config,
    // L12); toggle sang "Mọi xe" nếu cần.
    filters: { docs_expiring_days: warnDays },
  });
  const docsDayOptions = useMemo(() => docsExpiringDayOptions(warnDays), [warnDays]);
  const [transition, setTransition] = useState<Vehicle | null>(null);

  const params = useMemo(
    () => ({ ...list.params, per_page: list.perPage }),
    [list.params, list.perPage],
  );
  const q = useListVehicles(params);

  const columns: ServerColumn<Vehicle>[] = useMemo(
    () => [
      {
        id: 'plate',
        header: 'Biển số',
        sortKey: 'plate_number',
        cell: (v) => (
          <div>
            <p className="font-medium">{v.plate_number}</p>
            <p className="text-xs text-muted-foreground">{v.license_class ?? ''}</p>
          </div>
        ),
      },
      {
        id: 'step',
        header: 'Bước xét xe',
        sortKey: 'inspection_step',
        cell: (v) => (
          <StatusBadge
            label={`${v.inspection_step ?? 0} — ${stepLabel(v.inspection_step)}`}
            tone={v.inspection_step === 4 ? 'good' : v.inspection_step === 0 ? 'muted' : 'warn'}
          />
        ),
      },
      {
        id: 'permit',
        header: 'Hạn giấy phép',
        sortKey: 'permit_expires_at',
        cell: (v) => fmtDate(v.permit_expires_at),
      },
      {
        id: 'inspection',
        header: 'Hạn đăng kiểm',
        sortKey: 'inspection_expires_at',
        cell: (v) => fmtDate(v.inspection_expires_at),
      },
      {
        id: 'act',
        header: 'Thao tác',
        cell: (v) => (
          <Can permission="vehicle:inspect">
            <Button variant="outline" size="sm" onClick={() => setTransition(v)}>
              <ClipboardCheck size={14} /> Chuyển bước
            </Button>
          </Can>
        ),
      },
    ],
    [],
  );

  return (
    <section className="space-y-4">
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">Xét xe – giấy phép tập lái</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Theo dõi và cập nhật tiến độ xét giấy tờ xe theo quy trình 5 bước.
          </p>
        </div>
        {/* HDSD §7.2: "Khi đủ hồ sơ bấm Sao chép danh sách xe đủ hồ
            sơ để làm văn bản đề nghị Sở cấp giấy phép." — lấy toàn
            bộ xe dossier=true trong scope, không chỉ trang hiện tại. */}
        <CopyTableButton
          label="Sao chép danh sách xe đủ hồ sơ"
          scope="filtered"
          headers={['Biển số', 'Hạng', 'Hạn giấy phép', 'Hạn đăng kiểm', 'Bước xét xe']}
          rows={async () => {
            const { rows, truncated } = await fetchAllFiltered((p) =>
              listVehicles({
                ...p,
                dossier: true,
                ...(list.filters.status
                  ? { status: list.filters.status as ListVehiclesParams['status'] }
                  : {}),
                ...(list.filters.ownership_type
                  ? {
                      ownership_type:
                        list.filters.ownership_type as ListVehiclesParams['ownership_type'],
                    }
                  : {}),
                sort: 'plate_number',
                order: 'asc',
              }),
            );
            if (truncated) {
              toast.warning('Danh sách vượt 2.000 xe — chỉ sao chép phần đầu, hãy lọc thêm.');
            }
            return rows.map((v) => [
              v.plate_number ?? '',
              v.license_class ?? '',
              fmtDate(v.permit_expires_at),
              fmtDate(v.inspection_expires_at),
              `${v.inspection_step ?? 0} — ${stepLabel(v.inspection_step)}`,
            ]);
          }}
        />
      </header>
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
            {/* ORM-023 — mặc định theo ngưỡng alerts.config (L12); có
                thể đổi sang "Mọi xe" hoặc khoảng khác. */}
            <Select
              aria-label="Hạn giấy tờ"
              className="w-auto"
              value={
                list.filters.docs_expiring_days === undefined
                  ? ''
                  : String(list.filters.docs_expiring_days)
              }
              onChange={(e) =>
                list.setFilter(
                  'docs_expiring_days',
                  e.target.value === '' ? undefined : Number(e.target.value),
                )
              }
            >
              {docsDayOptions.map((d) => (
                <option key={d} value={d}>
                  Hết/sắp hết hạn ≤{d} ngày
                </option>
              ))}
              <option value="">Mọi xe (không lọc hạn)</option>
            </Select>
            <Select
              aria-label="Bước xét xe"
              className="w-auto"
              value={list.filters.inspection_step === undefined ? '' : String(list.filters.inspection_step)}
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
                  {s.value} — {s.label}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Trạng thái xe"
              className="w-auto"
              value={list.filters.status ?? ''}
              onChange={(e) =>
                list.setFilter('status', e.target.value || undefined)
              }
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
              onChange={(e) =>
                list.setFilter('ownership_type', e.target.value || undefined)
              }
            >
              <option value="">Mọi loại sở hữu</option>
              <option value="CENTER">Xe trung tâm</option>
              <option value="INVESTOR">Xe nhà đầu tư</option>
              <option value="RENTED">Xe thuê</option>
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
      <TransitionDialog vehicle={transition} onClose={() => setTransition(null)} />
    </section>
  );
}

// ==================== Danh sách vi phạm (C08) ====================
