import { useEffect, useMemo, useState } from 'react';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { Can } from '@/auth/PermissionGuard';
import { useServerList } from '@/hooks/use-server-list';
import { useDeepLinkParam } from '@/hooks/use-deep-link';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useDeleteInvestor, useGetInvestor, useListInvestors } from '@/api/endpoints/investors/investors';
import type { Investor } from '@/api/models';
import { StatusBadge } from '@/components/features/admin/common';
import { fmtDate } from '@/components/features/admin/format';

import { InvestorFormDialog } from './InvestorFormDialog';
import { InvestorDetail } from './InvestorDetail';

export default function InvestorsPage() {
  const list = useServerList<{ is_active?: boolean }>({ perPage: 10, sort: 'code' });
  const query = useListInvestors(list.params);
  const [form, setForm] = useState<Investor | 'new' | null>(null);
  const [viewing, setViewing] = useState<Investor | null>(null);
  const [viewingId, setViewingId] = useState('');
  useDeepLinkParam('investor', setViewingId);
  const deepInvestor = useGetInvestor(viewingId, { query: { enabled: !!viewingId } });
  useEffect(() => {
    const found = deepInvestor.data?.data;
    if (!found) return;
    setViewing(found);
    setViewingId('');
  }, [deepInvestor.data]);
  const [deleting, setDeleting] = useState<Investor | null>(null);
  const del = useDeleteInvestor();

  const columns: ServerColumn<Investor>[] = useMemo(
    () => [
      {
        id: 'code',
        header: 'Mã NĐT',
        sortKey: 'code',
        cell: (i) => <span className="font-semibold text-slate-800">{i.code}</span>,
      },
      { id: 'name', header: 'Họ tên', sortKey: 'full_name', cell: (i) => i.full_name || '—' },
      {
        id: 'phone',
        header: 'Điện thoại',
        cell: (i) => <span className="whitespace-nowrap">{i.phone || '—'}</span>,
      },
      // ORM-017 — bảng NĐT tự cập nhật ([D] §6): số xe, xe hết hạn,
      // số GV, điểm lưu lượng, phần lẻ — BE enrich per page.
      {
        id: 'vehicles',
        header: 'Xe và cảnh báo',
        cell: (i) => (
          <div>
            <div>{i.vehicles_total ?? 0} xe · <span className={(i.vehicles_permit_expired ?? 0) > 0 ? 'text-destructive' : ''}>{i.vehicles_permit_expired ?? 0} hết hạn</span></div>
            <div className="text-xs text-muted-foreground">Cảnh báo: {i.alerts_expiring_vehicles ?? '—'} xe · {i.alerts_expiring_certs ?? '—'} chứng chỉ</div>
          </div>
        ),
      },
      {
        id: 'instructors',
        header: 'Số GV',
        cell: (i) => i.instructors_active ?? 0,
      },
      {
        id: 'points',
        header: 'Điểm lưu lượng',
        cell: (i) => i.quota_points?.toLocaleString('vi-VN') ?? '—',
      },
      {
        id: 'carry',
        header: 'Phần lẻ chuyển khoá',
        sortKey: 'carryover_quota',
        cell: (i) => i.carryover_quota ?? 0,
      },
      {
        id: 'joined',
        header: 'Ngày tham gia',
        sortKey: 'joined_at',
        cell: (i) => fmtDate(i.joined_at),
      },
      {
        id: 'status',
        header: 'Trạng thái',
        cell: (i) =>
          i.is_active ? (
            <StatusBadge label="Hoạt động" tone="good" />
          ) : (
            <StatusBadge label="Ngừng" tone="bad" />
          ),
      },
      {
        id: 'actions',
        header: 'Thao tác',
        cell: (i) => (
          <div className="flex gap-1">
            <Button
              variant="ghost"
              className="ops-row-action"
              title="Chi tiết"
              aria-label="Chi tiết"
              onClick={() => setViewing(i)}
            >
              <Eye className="h-4 w-4" />
            </Button>
            <Can permission="investor:manage">
              <Button
                variant="ghost"
                className="ops-row-action"
                title="Chỉnh sửa"
                aria-label="Chỉnh sửa"
                onClick={() => setForm(i)}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                className="ops-row-action"
                title="Xoá"
                aria-label="Xoá"
                onClick={() => setDeleting(i)}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </Can>
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <section>
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">Nhà đầu tư</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Điểm lưu lượng được tính từ số giáo viên đủ điều kiện theo từng hạng và hệ số của hạng đó.
          </p>
        </div>
        <Can permission="investor:manage">
          <Button onClick={() => setForm('new')}>
            <Plus className="h-4 w-4" />
            Thêm nhà đầu tư
          </Button>
        </Can>
      </header>
      <div className="[&_td]:!px-2.5 [&_th]:!px-2.5">
      <ServerTable
        data={query.data?.data}
        meta={query.data?.meta}
        columns={columns}
        rowKey={(i) => i.id ?? i.code ?? ''}
        isPending={query.isPending}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        searchPlaceholder="Tìm theo mã, tên, điện thoại..."
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        onPage={list.setPage}
        perPage={list.perPage}
        onPerPage={list.setPageSize}
        toolbar={
          <Select
            value={list.filters.is_active === undefined ? '' : String(list.filters.is_active)}
            onChange={(e) =>
              list.setFilter(
                'is_active',
                e.target.value === '' ? undefined : e.target.value === 'true',
              )
            }
            aria-label="Lọc trạng thái"
            className="w-40"
          >
            <option value="">Mọi trạng thái</option>
            <option value="true">Đang hoạt động</option>
            <option value="false">Ngừng</option>
          </Select>
        }
      />
      </div>

      {form !== null && <InvestorFormDialog investor={form} onClose={() => setForm(null)} />}

      <FormDialog
        open={!!viewing}
        onOpenChange={(open) => !open && setViewing(null)}
        title={`Nhà đầu tư ${viewing?.code ?? ''}`}
      >
        {viewing && <InvestorDetail investor={viewing} />}
      </FormDialog>

      <ConfirmDialog
        confirmLabel="Xóa nhà đầu tư"
        tone="destructive"
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Xoá nhà đầu tư ${deleting?.code ?? ''}?`}
        description="Xoá mềm — không xoá được khi còn xe, giáo viên hoặc giao dịch liên quan (409)."
        pending={del.isPending}
        onConfirm={() => {
          if (!deleting?.id || del.isPending) return;
          del.mutate(
            { id: deleting.id },
            {
              onSuccess: () => {
                void queryClient.invalidateQueries({ queryKey: ['/api/v1/investors'] });
                toast.success('Đã xoá nhà đầu tư');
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
