import { Expiry } from './Expiry';
import { formatPlate } from '../format';
import { useMemo, useState } from 'react';
import { Download, Eye, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Select } from '@/components/shared/Field';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { Can } from '@/auth/PermissionGuard';
import { hasPermission } from '@/auth/permissions';
import { useServerList } from '@/hooks/use-server-list';
import { useDeepLinkParam } from '@/hooks/use-deep-link';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { exportVehicles, getListVehiclesQueryKey, listVehicles, useDeleteVehicle, useListVehicles } from '@/api/endpoints/vehicles/vehicles';
import { useListInvestors } from '@/api/endpoints/investors/investors';
import { DatStatus } from '@/api/models';
import type { Vehicle } from '@/api/models';
import { fetchAllFiltered } from '@/lib/fetch-all';
import { printPages } from '@/lib/print';
import { licensedVehiclesPrint } from './licensed-vehicles-print';
import { StatusBadge } from '@/components/features/admin/common';
import { VehicleImportDialog } from '@/components/features/admin/VehicleImportDialog';

import { OWNERSHIP_LABELS, VEHICLE_STATUS_LABELS, LICENSE_CLASSES, DAT_STATUS_LABELS, inspectionStepLabel, datStatusLabel, fmtVnDate } from './vehicle-meta';
import { useVehicleExpiryWarnDays } from '@/hooks/use-vehicle-expiry-warn-days';

import { VehicleFormDialog } from './VehicleFormDialog';
import { VehicleDetailDialog } from './VehicleDetailDialog';
import { vehicleStatusBadge } from './vehicle-status';
import { useQuery } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { downloadVehicleDocument } from '@/api/endpoints/vehicles/vehicles';
import { DocEntry } from '@/api/models';
import { CarFront } from 'lucide-react';

export function VehiclePhotos({
  vehicleId,
  name,
  photo,
  status,
  }:{
    vehicleId: string;
    name?: string;
    photo?: Partial<DocEntry>;
    status?: string;
  }) {
      const { data: url, isPending } = useQuery({
    queryKey: ['vehicle-photo-url', vehicleId, photo?.file_key],
    queryFn: async () => {
      const res = await downloadVehicleDocument(vehicleId, 'photo', { view: 'inline' });
      return res.data?.url ?? null;
    },
    enabled: !!photo,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const base = 'h-14 w-20 rounded-lg ring-1 ring-slate-200';
  const active = status === 'ACTIVE'; 

  return (
    <span className="relative flex h-14 w-20 flex-none items-left justify-left">
      {photo && isPending ? (
        <span className={cn(base, 'block animate-pulse bg-slate-200')} />
      ) : url ? (
        <img
          src={url}
          alt={name ?? 'Ảnh xe'}
          loading="lazy"
          className={cn(base, 'block bg-white object-cover')}
        />
      ) : (
        <span
          className={cn(
            base,
            'grid place-items-center bg-gradient-to-br from-slate-100 to-slate-200 text-sm font-semibold text-slate-500',
          )}
          aria-hidden
        >
           <CarFront className="h-6 w-6" />
        </span>
      )}
      <span
        aria-hidden
        className={cn(
          'absolute -bottom-px -right-px h-2.5 w-2.5 rounded-full border-2 border-white',
          active ? 'bg-success' : 'bg-slate-400',
        )}
      />
    </span>
  );
  }

// ---------- List page ----------

export default function VehiclesPage() {
  const list = useServerList<{
    status?: string;
    ownership_type?: string;
    license_class?: string;
    investor_id?: string;
    dat_status?: string;
    dossier?: string;
    permit_expiry?: 'expired' | 'soon';
  }>({ perPage: 10, sort: 'permit_expires_at' });
  const { days: expiryWarnDays } = useVehicleExpiryWarnDays();
  const query = useListVehicles({ ...list.params, permit_days: expiryWarnDays });
  const [form, setForm] = useState<Vehicle | 'new' | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  useDeepLinkParam('vehicle', setViewingId);
  const [deleting, setDeleting] = useState<Vehicle | null>(null);
  const del = useDeleteVehicle();
  const permissions = useAuthStore((s) => s.permissions);
  const canInvestorRead = hasPermission(permissions, 'investor:read');
  const investors = useListInvestors(
    { per_page: 100, is_active: true, sort: 'code' },
    { query: { enabled: canInvestorRead } },
  );
  const investorName = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of investors.data?.data ?? []) if (i.id) m.set(i.id, `${i.code}`);
    return m;
  }, [investors.data]);

  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [printing, setPrinting] = useState(false);
  // HDSD §7.1: "In danh sách xe đã cấp giấy phép ở cuối trang" —
  // bản in nội bộ, toàn bộ xe inspection_step=4 trong scope.
  const onPrintLicensed = async () => {
    if (printing) return;
    setPrinting(true);
    try {
      const { rows, truncated } = await fetchAllFiltered((p) =>
        listVehicles({ ...p, inspection_step: 4, sort: 'plate_number', order: 'asc' }),
      );
      if (!rows.length) {
        toast.info('Chưa có xe nào ở bước "Đã cấp giấy phép".');
        return;
      }
      if (truncated) {
        toast.warning('Danh sách vượt 2.000 xe — chỉ in phần đầu.');
      }
      await printPages(
        licensedVehiclesPrint(rows),
      );
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setPrinting(false);
    }
  };
  const onExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const csv = await exportVehicles({
        status: list.filters.status || undefined,
        ownership_type: list.filters.ownership_type || undefined,
        license_class: list.filters.license_class || undefined,
        investor_id: list.filters.investor_id || undefined,
        dat_status: (list.filters.dat_status || undefined) as DatStatus | undefined,
        dossier: list.filters.dossier === 'true' ? true : undefined,
      });
      const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `danh-sach-xe-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Đã xuất danh sách xe (CSV)');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const columns: ServerColumn<Vehicle>[] = useMemo(
    () => [
      {
        id: 'plate',
        header: 'Biển số',
        sortKey: 'plate_number',
        cell: (v) => (
          <div>
            <div className="whitespace-nowrap font-semibold text-slate-800">{formatPlate(v.plate_number)}</div>
            <div className="text-xs text-muted-foreground">{[v.license_class, v.compliance?.brand].filter(Boolean).join(' · ')}</div>
          </div>
        ),
      },
  {
  id: 'picture',
  header: 'Ảnh',
  cell: (v) =>
    v.id ? (
      <VehiclePhotos
        vehicleId={v.id}
        name={v.investor_name}
        photo={v.documents?.photo}
        status={v.status} 
      />
    ) : (
      '—'
    ),
},
      {
        id: 'ownership',
        header: 'Nguồn gốc',
        sortKey: 'ownership_type',
        cell: (v) => (
          <div>
            {v.ownership_type ? OWNERSHIP_LABELS[v.ownership_type] : '—'}
            <div className="text-xs text-muted-foreground">DAT: {datStatusLabel(v.dat_status)}</div>
            {v.ownership_type === 'RENTED' && (
              <div className="text-xs text-muted-foreground">
                Hạn thuê {v.rental_expires_at ? fmtVnDate(v.rental_expires_at) : 'chưa có'}
              </div>
            )}
          </div>
        ),
      },
      {
        id: 'instructors',
        header: 'Giáo viên',
        cell: (v) => (
          <div>
            <div>{v.instructors?.length ?? 0}</div>
            <div className="max-w-28 whitespace-normal text-xs text-muted-foreground">
              {(v.instructors ?? []).map((i) => i.full_name).filter(Boolean).join(', ')}
            </div>
          </div>
        ),
      },
      {
        id: 'quota',
        header: 'Lưu lượng',
        cell: (v) =>
          v.quota_points == null ? '—' : v.quota_points.toLocaleString('vi-VN'),
      },
      {
        id: 'investor',
        header: 'Nhà đầu tư',
        cell: (v) =>
          v.investor_id
            ? (investorName.get(v.investor_id) ??
              ([v.investor_code, v.investor_name].filter(Boolean).join(' · ') ||
                `${v.investor_id.slice(0, 8)}…`))
            : '—',
      },
      {
        id: 'step',
        header: 'Xét xe',
        sortKey: 'inspection_step',
        cell: (v) => <StatusBadge label={inspectionStepLabel(v.inspection_step)} tone="muted" />,
      },
      // ORM-021 ([D] §7.1) — xe hết hạn giấy phép hiện chữ đỏ ngay
      // trong danh sách chính.
      {
        id: 'permit',
        header: 'Hạn giấy phép',
        sortKey: 'permit_expires_at',
        cell: (v) => (
          <div>
            <Expiry date={v.permit_expires_at} days={expiryWarnDays} />
            {v.permit_no && <div className="text-xs text-muted-foreground">{v.permit_no}</div>}
          </div>
        ),
      },
      {
        id: 'inspection',
        header: 'Hạn hồ sơ',
        sortKey: 'inspection_expires_at',
        cell: (v) => <div className="text-xs"><div>Đăng kiểm {fmtVnDate(v.inspection_expires_at)}</div><div>Bảo hiểm {fmtVnDate(v.insurance_expires_at)}</div></div>,
      },
      {
        id: 'status',
        header: 'Trạng thái',
        sortKey: 'status',
        cell: (v) => vehicleStatusBadge(v.status),
      },
      {
        id: 'actions',
        header: 'Thao tác',
        cell: (v) => (
          <div className="flex gap-1">
            <Button
              variant="ghost"
              className="ops-row-action"
              title="Chi tiết"
              aria-label="Chi tiết"
              onClick={() => v.id && setViewingId(v.id)}
            >
              <Eye className="h-4 w-4" />
            </Button>
            <Can permission="vehicle:manage">
              <Button
                variant="ghost"
                className="ops-row-action"
                title="Chỉnh sửa"
                aria-label="Chỉnh sửa"
                onClick={() => setForm(v)}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                className="ops-row-action"
                title="Xoá"
                aria-label="Xoá"
                onClick={() => setDeleting(v)}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </Can>
          </div>
        ),
      },
    ],
    [investorName, expiryWarnDays],
  );

  return (
    <section>
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">Xe tập lái</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Quản lý danh sách xe tập lái, quy trình xét xe 5 bước và hồ sơ giấy tờ đính kèm.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={printing}
            onClick={() => void onPrintLicensed()}
            title="In danh sách xe đã cấp giấy phép — bản in nội bộ"
          >
            <Printer className="h-4 w-4" />
            {printing ? 'Đang in...' : 'In danh sách xe đã cấp GP'}
          </Button>
          <Button
            variant="outline"
            disabled={exporting}
            onClick={() => void onExport()}
            title="Xuất danh sách xe theo bộ lọc hiện tại (CSV)"
          >
            <Download className="h-4 w-4" />
            {exporting ? 'Đang xuất...' : 'Xuất CSV'}
          </Button>
          <Can permission="data:import">
            <Button variant="outline" onClick={() => setImporting(true)}>
              Nhập danh sách xe
            </Button>
          </Can>
          <Can permission="vehicle:manage">
            <Button onClick={() => setForm('new')}>
              <Plus className="h-4 w-4" />
              Thêm xe
            </Button>
          </Can>
        </div>
      </header>
      <div className="[&_td]:!px-2.5 [&_th]:!px-2.5">
      <ServerTable
        data={query.data?.data}
        meta={query.data?.meta}
        columns={columns}
        rowKey={(v) => v.id ?? v.plate_number ?? ''}
        isPending={query.isPending}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        searchPlaceholder="Tìm biển số, IMEI DAT..."
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        onPage={list.setPage}
        perPage={list.perPage}
        onPerPage={list.setPageSize}
        toolbar={
          <>
            <Select
              value={list.filters.status ?? ''}
              onChange={(e) => list.setFilter('status', e.target.value || undefined)}
              aria-label="Lọc trạng thái"
              className="w-40"
            >
              <option value="">Mọi trạng thái</option>
              {Object.entries(VEHICLE_STATUS_LABELS).map(([v, m]) => (
                <option key={v} value={v}>
                  {m.label}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.ownership_type ?? ''}
              onChange={(e) => list.setFilter('ownership_type', e.target.value || undefined)}
              aria-label="Lọc loại sở hữu"
              className="w-44"
            >
              <option value="">Mọi loại sở hữu</option>
              {Object.entries(OWNERSHIP_LABELS).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.license_class ?? ''}
              onChange={(e) => list.setFilter('license_class', e.target.value || undefined)}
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
              value={list.filters.permit_expiry ?? ''}
              onChange={(e) => {
                const value = e.target.value;
                list.setFilter('permit_expiry', value === 'expired' || value === 'soon' ? value : undefined);
              }}
              aria-label="Lọc hạn giấy phép"
              className="w-44"
            >
              <option value="">Mọi hạn giấy phép</option>
              <option value="expired">Hết hạn</option>
              <option value="soon">Sắp hết hạn</option>
            </Select>
            {canInvestorRead && (
              <Select
                value={list.filters.investor_id ?? ''}
                onChange={(e) => list.setFilter('investor_id', e.target.value || undefined)}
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
            <Select
              value={list.filters.dat_status ?? ''}
              onChange={(e) => list.setFilter('dat_status', e.target.value || undefined)}
              aria-label="Lọc trạng thái DAT"
              className="w-44"
            >
              <option value="">Mọi trạng thái DAT</option>
              {Object.entries(DAT_STATUS_LABELS).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.dossier ?? ''}
              onChange={(e) => list.setFilter('dossier', e.target.value || undefined)}
              aria-label="Lọc hồ sơ"
              className="w-40"
            >
              <option value="">Mọi hồ sơ</option>
              <option value="true">Đủ hồ sơ</option>
            </Select>
          </>
        }
      />
      </div>

      {importing && <VehicleImportDialog onClose={() => setImporting(false)} />}
      {form !== null && <VehicleFormDialog vehicle={form} onClose={() => setForm(null)} />}
      {viewingId && (
        <VehicleDetailDialog vehicleId={viewingId} onClose={() => setViewingId(null)} />
      )}

      <ConfirmDialog
        confirmLabel="Xóa xe"
        tone="destructive"
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Xoá xe ${deleting?.plate_number ?? ''}?`}
        description="Không thể xoá xe khi đang được phân công giảng dạy hoặc còn dữ liệu liên quan."
        pending={del.isPending}
        onConfirm={() => {
          if (!deleting?.id || del.isPending) return;
          del.mutate(
            { id: deleting.id },
            {
              onSuccess: () => {
                void queryClient.invalidateQueries({ queryKey: getListVehiclesQueryKey() });
                toast.success('Đã xoá xe');
                setDeleting(null);
              },
              onError: (err) => toast.error(getErrorMessage(err)),
            },
          );
        }}
      />
    </section>
  );
}
