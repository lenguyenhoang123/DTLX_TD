import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { useServerList } from '@/hooks/use-server-list';
import { useListAuditLogs } from '@/api/endpoints/settings/settings';
import type { AuditLogEntry } from '@/api/models';
import { cn } from '@/lib/utils';
import { DetailRow, StatusBadge } from '@/components/features/admin/common';
import { fmtDateTime } from '@/components/features/admin/format';
import { maskStudentIdentity } from '@/lib/mask-student-identity';

function PayloadDialog({
  entry,
  onClose,
}: {
  entry: AuditLogEntry | null;
  onClose: () => void;
}) {
  const identityLog = entry?.entity_type === 'students' || entry?.entity_type === 'online_admissions';
  return (
    <FormDialog
      open={!!entry}
      onOpenChange={(open) => !open && onClose()}
      title={`${entry?.action ?? ''} — ${entry?.entity_type ?? ''}`}
      description="Chi tiết dữ liệu ghi nhận tại thời điểm phát sinh sự kiện (chỉ đọc)."
    >
      <div className="space-y-2 text-sm">
        <DetailRow label="Thời gian">{fmtDateTime(entry?.created_at)}</DetailRow>
        <DetailRow label="Tác nhân">
          {entry?.actor_name ?? '—'}{' '}
          <span className="text-xs text-muted-foreground">({entry?.actor_id ?? '—'})</span>
        </DetailRow>
        <DetailRow label="Mã đối tượng">{entry?.entity_id ?? '—'}</DetailRow>
        <DetailRow label="IP">{entry?.ip_address ?? '—'}</DetailRow>
        <DetailRow label="Trình duyệt hoặc ứng dụng">
          <span className="break-all text-xs">{entry?.user_agent || '—'}</span>
        </DetailRow>
        <pre
          className={cn(
            'max-h-72 overflow-auto rounded-md border bg-muted/40 p-3 text-xs',
          )}
        >
          {entry?.payload ? JSON.stringify(entry.payload, (key, value: unknown) => (
            identityLog && typeof value === 'string' && ['cccd_number', 'phone', 'student_phone'].includes(key)
              ? maskStudentIdentity(value)
              : value
          ), 2) : '—'}
        </pre>
      </div>
    </FormDialog>
  );
}

export function AuditLogPage() {
  const list = useServerList<{
    entity_type?: string;
    action?: string;
    from?: string;
    to?: string;
  }>({ sort: 'created_at', order: 'desc' });
  const [detail, setDetail] = useState<AuditLogEntry | null>(null);

  const params = useMemo(
    () => ({ ...list.params, per_page: list.perPage }),
    [list.params, list.perPage],
  );
  const q = useListAuditLogs(params);

  const columns: ServerColumn<AuditLogEntry>[] = useMemo(
    () => [
      {
        id: 'time',
        header: 'Thời gian',
        sortKey: 'created_at',
        cell: (a) => (
          <span className="whitespace-nowrap text-sm">{fmtDateTime(a.created_at)}</span>
        ),
      },
      {
        id: 'actor',
        header: 'Tác nhân',
        cell: (a) => (
          <div>
            <p className="text-sm font-medium">{a.actor_name ?? '—'}</p>
            <p className="text-xs text-muted-foreground">{a.actor_id ?? ''}</p>
          </div>
        ),
      },
      {
        id: 'action',
        header: 'Hành động',
        cell: (a) => <StatusBadge label={a.action ?? '—'} tone="muted" />,
      },
      {
        id: 'entity',
        header: 'Đối tượng',
        cell: (a) => (
          <div>
            <p className="text-sm">{a.entity_type}</p>
            <p className="max-w-40 truncate text-xs text-muted-foreground">
              {a.entity_id ?? ''}
            </p>
          </div>
        ),
      },
      {
        id: 'ip',
        header: 'IP',
        cell: (a) => <span className="text-xs">{a.ip_address ?? '—'}</span>,
      },
      {
        id: 'act',
        header: 'Thao tác',
        cell: (a) => (
          <Button variant="outline" size="sm" onClick={() => setDetail(a)}>
            <Search size={14} /> Chi tiết
          </Button>
        ),
      },
    ],
    [],
  );

  return (
    <section className="space-y-4">
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">Nhật ký hoạt động</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Lịch sử toàn bộ thao tác trên hệ thống (chỉ đọc, không thể sửa/xoá), sắp xếp mới nhất trước.
          </p>
        </div>
      </header>
      <ServerTable
        data={q.data?.data}
        meta={q.data?.meta}
        columns={columns}
        rowKey={(a) => a.id ?? ''}
        isPending={q.isPending}
        isError={q.isError}
        error={q.error}
        onRetry={() => void q.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        searchPlaceholder="Tìm hành động, đối tượng, tài khoản..."
        toolbar={
          <>
            <Input
              aria-label="Loại đối tượng"
              placeholder="Đối tượng (vd: students)"
              value={list.filters.entity_type ?? ''}
              onChange={(e) =>
                list.setFilter('entity_type', e.target.value || undefined)
              }
              className="w-44"
            />
            <Input
              aria-label="Hành động"
              placeholder="Hành động (vd: LOGIN)"
              value={list.filters.action ?? ''}
              onChange={(e) =>
                list.setFilter('action', e.target.value || undefined)
              }
              className="w-40"
            />
            <Input
              aria-label="Từ ngày"
              type="date"
              className="w-full sm:w-40"
              value={list.filters.from ?? ''}
              onChange={(e) =>
                list.setFilter('from', e.target.value || undefined)
              }
            />
            <Input
              aria-label="Đến ngày"
              type="date"
              className="w-full sm:w-40"
              value={list.filters.to ?? ''}
              onChange={(e) =>
                list.setFilter('to', e.target.value || undefined)
              }
            />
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
      <PayloadDialog entry={detail} onClose={() => setDetail(null)} />
    </section>
  );
}
