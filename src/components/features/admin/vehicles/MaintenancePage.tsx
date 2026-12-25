import { MaintenanceDefaults } from './MaintenanceDefaults';
import { Expiry } from './Expiry';
import { useMemo, useState } from 'react';
import { Gauge, History, Settings2, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/shared/Field';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { Can } from '@/auth/PermissionGuard';
import { hasPermission } from '@/auth/permissions';
import { useServerList } from '@/hooks/use-server-list';
import { useAuthStore } from '@/stores/auth';
import { useListMaintenance } from '@/api/endpoints/vehicles/vehicles';
import { useListInvestors } from '@/api/endpoints/investors/investors';
import type { ListMaintenance200DataItemsItem } from '@/api/models';
import { MetricCard } from '@/components/features/admin/MetricCard';
import { fmtDate, formatPlate } from '@/components/features/admin/format';

import { LICENSE_CLASSES, OWNERSHIP_LABELS } from './vehicle-meta';
import { fmtKm, MAINT_STATE_LABELS, maintStateBadge } from './maintenance-meta';

import { OdometerDialog } from './OdometerDialog';
import { BulkOdometerDialog } from './BulkOdometerDialog';
import { MaintConfigDialog } from './MaintConfigDialog';
import { MaintenanceRecordDialog } from './MaintenanceRecordDialog';
import { CorrectionDialog } from './CorrectionDialog';
import { MaintenanceHistoryDrawer } from './MaintenanceHistoryDrawer';

type MaintRow = ListMaintenance200DataItemsItem;

// CN-F03 — trang Bảo dưỡng phương tiện: KPI trạng thái + bộ lọc +
// bảng + thao tác km/bảo dưỡng/cấu hình/lịch sử/hiệu chỉnh. Trạng
// thái do BE tính — FE chỉ hiển thị.
export default function MaintenancePage() {
  const list = useServerList<{
    status?: string;
    ownership_type?: string;
    license_class?: string;
    investor_id?: string;
    maint_state?: string;
  }>({ perPage: 10, sort: 'priority' });
  const query = useListMaintenance(list.params);
  const rows = query.data?.data?.items ?? [];
  const counts = query.data?.data?.counts;
  const permissions = useAuthStore((s) => s.permissions);
  const canInvestorRead = hasPermission(permissions, 'investor:read');
  const investors = useListInvestors(
    { per_page: 100, is_active: true, sort: 'code' },
    { query: { enabled: canInvestorRead } },
  );

  const [odometer, setOdometer] = useState<MaintRow | null>(null);
  const [record, setRecord] = useState<MaintRow | null>(null);
  const [config, setConfig] = useState<MaintRow | null>(null);
  const [correct, setCorrect] = useState<MaintRow | null>(null);
  const [history, setHistory] = useState<MaintRow | null>(null);
  const [bulk, setBulk] = useState(false);

  const columns: ServerColumn<MaintRow>[] = useMemo(
    () => [
      {
        id: 'plate',
        header: 'Biển số',
        sortKey: 'plate_number',
        cell: (v) => (
          <span className="font-semibold text-slate-800">
            <span className="whitespace-nowrap">{formatPlate(v.plate_number)}</span>
            <span className="block text-xs font-normal text-muted-foreground">{[v.license_class, v.brand].filter(Boolean).join(' · ')}</span>
          </span>
        ),
      },
      {
        id: 'current_km',
        header: 'Km hiện tại',
        sortKey: 'current_km',
        cell: (v) => (
          <div>
            <div>{fmtKm(v.current_km)}</div>
            {v.km_updated_at && <div className="text-xs text-muted-foreground">{fmtDate(v.km_updated_at)}</div>}
          </div>
        ),
      },
      {
        id: 'interval',
        header: 'Chu kỳ BD',
        cell: (v) => (
          <span>
            {fmtKm(v.interval_km)}
            {v.interval_custom && (
              <span className="ml-1 text-xs text-muted-foreground">
                (riêng)
              </span>
            )}
          </span>
        ),
      },
      {
        id: 'last_service',
        header: 'BD gần nhất',
        sortKey: 'last_service_at',
        cell: (v) =>
          v.last_service_km != null
            ? <div>{fmtKm(v.last_service_km)}<div className="text-xs">{fmtDate(v.last_service_at)}</div></div>
            : '—',
      },
      {
        id: 'due_km',
        header: 'Đến hạn ở km',
        cell: (v) => fmtKm(v.due_km),
      },
      {
        id: 'state',
        header: 'Trạng thái BD',
        sortKey: 'maint_state',
        cell: (v) => (
          <div>
            {maintStateBadge(v.state)}
            {v.remaining_km != null && (
              <div className="text-xs text-muted-foreground">{v.remaining_km < 0 ? `Quá ${fmtKm(-v.remaining_km)}` : `${fmtKm(v.remaining_km)} còn lại`}</div>
            )}
          </div>
        ),
      },
      {
        id: 'inspection',
        header: 'Hạn hồ sơ',
        sortKey: 'inspection_expires_at',
        cell: (v) => <div className="text-xs"><div>Đăng kiểm <Expiry date={v.inspection_expires_at} days={30} /></div><div>Bảo hiểm <Expiry date={v.insurance_expires_at} days={30} /></div></div>,
      },
      {
        id: 'service-count',
        header: 'Số lần bảo dưỡng',
        cell: (v) => v.service_count ?? '—',
      },
      {
        id: 'investor',
        header: 'Nhà đầu tư',
        cell: (v) =>
          v.investor_name ||
          (v.ownership_type
            ? OWNERSHIP_LABELS[v.ownership_type]
            : '—'),
      },
    ],
    [],
  );

  return (
    <section>
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">Bảo dưỡng xe</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Theo dõi số km, chu kỳ và lịch sử bảo dưỡng của đội xe —
            trạng thái đến hạn do hệ thống tính.
          </p>
        </div>
        <Can permission="vehicle:maintain">
          <Button variant="outline" onClick={() => setBulk(true)}>
            <Gauge className="h-4 w-4" />
            Cập nhật km nhiều xe
          </Button>
        </Can>
      </header>

      <MaintenanceDefaults interval={query.data?.data?.default_interval_km} warning={query.data?.data?.default_warn_km} />
      <div className="ops-metrics mb-4 grid grid-cols-2 gap-3 sm:grid-cols-6">
        <MetricCard label="Đăng kiểm trong 30 ngày" value={counts?.inspection_soon ?? '—'} />
        <MetricCard label="Tổng phương tiện" value={counts?.total ?? '—'} />
        <MetricCard
          label="Chưa đến hạn"
          value={counts?.not_due ?? '—'}
        />
        <MetricCard
          label="Sắp đến hạn"
          value={counts?.due_soon ?? '—'}
          warn={(counts?.due_soon ?? 0) + (counts?.due ?? 0) > 0}
          hint={
            counts?.due ? `Đến hạn: ${counts.due}` : undefined
          }
        />
        <MetricCard
          label="Quá hạn"
          value={counts?.overdue ?? '—'}
          warn={(counts?.overdue ?? 0) > 0}
        />
        <MetricCard
          label="Chưa đủ dữ liệu"
          value={counts?.insufficient_data ?? '—'}
        />
      </div>

      <div className="[&_td]:!px-2.5 [&_th]:!px-2.5">
      <ServerTable
        data={rows}
        meta={
          query.data?.data
            ? {
                page: list.page,
                per_page: list.perPage,
                total: query.data.data.total ?? 0,
                total_pages: Math.max(
                  1,
                  Math.ceil(
                    (query.data.data.total ?? 0) / list.perPage,
                  ),
                ),
              }
            : undefined
        }
        columns={columns}
        rowKey={(v) => v.vehicle_id ?? v.plate_number ?? ''}
        isPending={query.isPending}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        searchPlaceholder="Tìm biển số..."
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        onPage={list.setPage}
        perPage={list.perPage}
        onPerPage={list.setPageSize}
        contextActions={(v) => (
          <>
            <Can permission="vehicle:maintain">
              <Button size="sm" variant="soft" onClick={() => setOdometer(v)}>
                <Gauge className="h-3.5 w-3.5" />
                Cập nhật km
              </Button>
              <Button size="sm" variant="soft" onClick={() => setRecord(v)}>
                <Wrench className="h-3.5 w-3.5" />
                Ghi bảo dưỡng
              </Button>
            </Can>
            <Can permission="vehicle:manage">
              <Button size="sm" variant="soft" onClick={() => setConfig(v)}>
                <Settings2 className="h-3.5 w-3.5" />
                Chu kỳ
              </Button>
              <Button size="sm" variant="outline" onClick={() => setCorrect(v)}>
                Hiệu chỉnh km
              </Button>
            </Can>
            <Button size="sm" variant="outline" onClick={() => setHistory(v)}>
              <History className="h-3.5 w-3.5" />
              Lịch sử
            </Button>
          </>
        )}
        toolbar={
          <>
            <Select
              value={list.filters.maint_state ?? ''}
              onChange={(e) =>
                list.setFilter('maint_state', e.target.value || undefined)
              }
              aria-label="Lọc trạng thái bảo dưỡng"
              className="w-44"
            >
              <option value="">Mọi trạng thái BD</option>
              {Object.entries(MAINT_STATE_LABELS).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.license_class ?? ''}
              onChange={(e) =>
                list.setFilter('license_class', e.target.value || undefined)
              }
              aria-label="Lọc hạng đào tạo"
              className="w-32"
            >
              <option value="">Mọi hạng</option>
              {LICENSE_CLASSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.ownership_type ?? ''}
              onChange={(e) =>
                list.setFilter('ownership_type', e.target.value || undefined)
              }
              aria-label="Lọc loại sở hữu"
              className="w-40"
            >
              <option value="">Mọi loại sở hữu</option>
              {Object.entries(OWNERSHIP_LABELS).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </Select>
            {canInvestorRead && (
              <Select
                value={list.filters.investor_id ?? ''}
                onChange={(e) =>
                  list.setFilter('investor_id', e.target.value || undefined)
                }
                aria-label="Lọc nhà đầu tư"
                className="w-44"
              >
                <option value="">Mọi nhà đầu tư</option>
                {(investors.data?.data ?? []).map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.code}
                  </option>
                ))}
              </Select>
            )}
          </>
        }
      />
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        Km đến hạn = km bảo dưỡng gần nhất + chu kỳ. Km còn lại = km đến hạn − km hiện tại.
      </p>

      {odometer && (
        <OdometerDialog row={odometer} onClose={() => setOdometer(null)} />
      )}
      {record && (
        <MaintenanceRecordDialog
          row={record}
          onClose={() => setRecord(null)}
        />
      )}
      {config && (
        <MaintConfigDialog row={config} onClose={() => setConfig(null)} />
      )}
      {correct && (
        <CorrectionDialog row={correct} onClose={() => setCorrect(null)} />
      )}
      {history && (
        <MaintenanceHistoryDrawer
          row={history}
          onClose={() => setHistory(null)}
        />
      )}
      {bulk && (
        <BulkOdometerDialog
          onClose={() => setBulk(false)}
        />
      )}
    </section>
  );
}
