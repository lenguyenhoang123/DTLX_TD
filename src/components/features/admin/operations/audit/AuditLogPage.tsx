import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCheck, Download, Eye, RotateCcw, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { DetailRow, StatusBadge } from '@/components/features/admin/common';
import { useAuthStore } from '@/stores/auth';
import { useOrgModel } from '@/auth/org-meta';
import { canAccessUserPage } from '@/auth/permissions';
import { queryClient } from '@/lib/query-client';
import { getErrorMessage } from '@/utils/error';
import { saveBlob } from '@/lib/download';
import { rememberRevealed } from '@/lib/audit-reveal';
import { performRestore } from '@/lib/audit-restore';
import { auditDisplayText, auditPayloadRows, visibleChanges } from '@/lib/audit-payload';
import {
  useGetAuditLogFilters,
  useListAuditLogs,
  useRestoreRecord,
  useReviewAuditLogs,
  useRevealAuditLog,
  exportAuditLogs,
} from '@/api/endpoints/settings/settings';
import type { AuditLogEntry } from '@/api/models';
import {
  actionLabel,
  formatVietnamDateTime,
  roleLabel,
  sourceLabel,
  tableLabel,
} from '@/lib/audit-labels';
import {
  changeSentence,
  entryActor,
  entryRecord,
  entrySource,
  entryTarget,
  entryTime,
  hasMaskedChange,
} from '@/lib/audit-timeline';
import {
  auditApiParams,
  auditFiltersFromSearch,
  auditFilterCount,
  type AuditFilterKey,
} from '@/lib/audit-filters';
import { auditRecordPath, auditRecordTarget } from '@/lib/audit-record-link';

type RestoreEntityType = Parameters<ReturnType<typeof useRestoreRecord>['mutateAsync']>[0]['entityType'];

const MAX_LINES = 3;

function ChangeSummary({ entry, full = false }: { entry: AuditLogEntry; full?: boolean }) {
  // Xoá thì mọi ô đều về trống: chỉ cần nói là đã xoá, chi tiết nằm ở "Xem".
  const hideRows = !full && (entry.action ?? '').toUpperCase() === 'DELETE';
  const rows = hideRows ? [] : visibleChanges(entry, full);
  const shown = full ? rows : rows.slice(0, MAX_LINES);
  const source = entrySource(entry);
  return (
    <div className="w-80 max-w-full space-y-0.5 text-sm">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-medium">{actionLabel(entry.action)}</span>
        {entry.important && <StatusBadge label="Quan trọng" tone="warn" />}
        {source && <StatusBadge label={source} tone="muted" />}
      </div>
      {shown.map((row, index) => (
        <p key={index} className={full ? 'break-words' : 'line-clamp-2 break-words'}>
          {changeSentence(row)}
        </p>
      ))}
      {rows.length > shown.length && (
        <p className="text-xs text-muted-foreground">… và {rows.length - shown.length} ô khác</p>
      )}
      {entry.reason && (
        <p className="line-clamp-2 break-words text-xs text-muted-foreground">
          Lý do: {auditDisplayText(entry.reason)}
        </p>
      )}
    </div>
  );
}

function EntryDetailDialog({
  entry,
  onClose,
}: {
  entry: AuditLogEntry | null;
  onClose: () => void;
}) {
  const changes = visibleChanges(entry);
  const payload = auditPayloadRows(entry?.payload);
  return (
    <FormDialog
      open={!!entry}
      onOpenChange={(open) => !open && onClose()}
      title={`${actionLabel(entry?.action)} · ${entryTarget(entry).type}`}
      description="Chi tiết dòng nhật ký (chỉ đọc, không sửa/xoá được)."
    >
      <div className="space-y-1 text-sm">
        <DetailRow label="Thời gian">{formatVietnamDateTime(entryTime(entry))}</DetailRow>
        <DetailRow label="Người thực hiện">
          {entryActor(entry) || '—'}
          {entry?.role ? ` · ${roleLabel(entry.role)}` : ''}
        </DetailRow>
        <DetailRow label="Bản ghi">
          {auditDisplayText(entryRecord(entry))}
        </DetailRow>
        {entry?.entity_id && <DetailRow label="Mã bản ghi">{entry.entity_id}</DetailRow>}
        <DetailRow label="Hành động">{actionLabel(entry?.action)}</DetailRow>
        <DetailRow label="Nguồn">{entrySource(entry) || '—'}</DetailRow>
        <DetailRow label="Quan trọng">{entry?.important ? 'Có' : 'Không'}</DetailRow>
        <DetailRow label="Lý do">{auditDisplayText(entry?.reason) || '—'}</DetailRow>
        <DetailRow label="Địa chỉ IP">{entry?.ip ?? entry?.ip_address ?? '—'}</DetailRow>
        <DetailRow label="Thiết bị">
          <span className="break-all text-xs">{entry?.user_agent || '—'}</span>
        </DetailRow>
      </div>
      {changes.length > 0 && (
        <div className="mt-3 rounded-md border p-3">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Đổi gì
          </p>
          <ul className="space-y-1 text-sm">
            {changes.map((row, index) => (
              <li key={index} className="break-words">
                {changeSentence(row)}
              </li>
            ))}
          </ul>
        </div>
      )}
      {!!entry?.events?.length && (
        <div className="mt-3 rounded-md border p-3">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Sự kiện kèm theo
          </p>
          <ul className="space-y-1 text-sm">
            {entry.events.map((event) => (
              <li key={event.id}>
                {actionLabel(event.action)} · {entryActor(event) || 'Hệ thống'} ·{' '}
                {formatVietnamDateTime(entryTime(event))}
              </li>
            ))}
          </ul>
        </div>
      )}
      {payload.length > 0 && (
        <div className="mt-3 rounded-md border p-3">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Thông tin kèm theo
          </p>
          <dl className="space-y-1 text-sm">
            {payload.map((row, index) => (
              <div key={`${row.label}-${index}`} className="grid grid-cols-[minmax(9rem,auto)_1fr] gap-x-3">
                <dt className="text-muted-foreground">{row.label}</dt>
                <dd className="break-words">{row.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </FormDialog>
  );
}

/** Mã kèm nhãn, xếp theo nhãn tiếng Việt để dễ tìm trong ô lọc. */
function byLabel(codes: string[] | undefined, label: (code: string) => string): [string, string][] {
  return (codes ?? [])
    .map((code): [string, string] => [code, label(code)])
    .sort((a, b) => a[1].localeCompare(b[1], 'vi'));
}

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value?: string;
  onChange: (value?: string) => void;
  children: ReactNode;
}) {
  return (
    <Select
      aria-label={label}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value || undefined)}
      className="w-full sm:w-44"
    >
      {children}
    </Select>
  );
}

export function AuditLogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(
    () => auditFiltersFromSearch(searchParams.toString()),
    [searchParams],
  );
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);
  const perPage = Number(searchParams.get('per_page') ?? '20') || 20;
  const search = searchParams.get('search') ?? '';
  const sort = searchParams.get('sort') ?? 'created_at';
  const order = searchParams.get('order') === 'asc' ? 'asc' : 'desc';
  const [searchInput, setSearchInput] = useState(search);
  const user = useAuthStore((s) => s.user);
  const permissions = useAuthStore((s) => s.permissions);
  const canRead = permissions.has('audit:read');
  const orgModel = useOrgModel();
  const options = useGetAuditLogFilters({ query: { enabled: canRead, retry: false } });
  const params = useMemo(
    () =>
      auditApiParams(filters, {
        page,
        perPage,
        search,
        sort,
        order,
      }),
    [filters, page, perPage, search, sort, order],
  );
  const q = useListAuditLogs(params);
  const review = useReviewAuditLogs();
  const reveal = useRevealAuditLog();
  const restore = useRestoreRecord();
  const [detail, setDetail] = useState<AuditLogEntry | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [revealed, setRevealed] = useState<Record<string, AuditLogEntry>>({});
  const [restoreTarget, setRestoreTarget] = useState<AuditLogEntry | null>(null);
  const [exporting, setExporting] = useState(false);

  // Thanh tìm kiếm gõ trước, URL nhận sau 400ms (bộ lọc nằm trên URL).
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput.trim() === search) return;
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          const value = searchInput.trim();
          if (value) next.set('search', value);
          else next.delete('search');
          next.delete('page');
          return next;
        },
        { replace: true },
      );
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput, search, setSearchParams]);

  const updateParam = (key: AuditFilterKey | 'page' | 'per_page', value?: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        if (key !== 'page') next.delete('page');
        return next;
      },
      { replace: true },
    );
  };
  const resetFilters = () => {
    setSearchInput('');
    setSearchParams(new URLSearchParams(), { replace: true });
  };
  const toggleSort = (key: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        const nextOrder = sort === key && order === 'desc' ? 'asc' : 'desc';
        next.set('sort', key);
        next.set('order', nextOrder);
        next.delete('page');
        return next;
      },
      { replace: true },
    );
  };

  const rows = q.data?.data ?? [];
  const pageIds = rows.flatMap((row) => (row.id ? [row.id] : []));
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedSet.has(id));
  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const markReviewed = async (ids: string[]) => {
    if (!ids.length) return;
    try {
      const result = await review.mutateAsync({ data: { ids: ids.slice(0, 200) } });
      toast.success(`Đã đánh dấu ${result.data?.marked ?? ids.length} dòng là đã xem`);
      setSelected([]);
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/audit-logs'] });
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const revealEntry = async (entry: AuditLogEntry) => {
    if (!entry.id) return;
    try {
      const result = await reveal.mutateAsync({ id: entry.id });
      // Chỉ giữ trong state của trang này; không ghi vào cache/localStorage.
      if (result.data) setRevealed((prev) => rememberRevealed(prev, entry.id!, result.data!));
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const confirmRestore = async () => {
    if (!restoreTarget?.entity_type || !restoreTarget.entity_id) return;
    const outcome = await performRestore(() =>
      restore.mutateAsync({
        entityType: restoreTarget.entity_type as RestoreEntityType,
        entityId: restoreTarget.entity_id!,
      }),
    );
    setRestoreTarget(null);
    if (outcome.ok) {
      toast.success('Đã khôi phục bản ghi');
      void queryClient.invalidateQueries();
    } else {
      // 409 kèm câu tiếng Việt của máy chủ: hiện nguyên câu đó.
      toast.error(outcome.message);
    }
  };

  const exportExcel = async () => {
    setExporting(true);
    try {
      const blob = await exportAuditLogs(
        auditApiParams(filters, { search, sort: 'created_at', order: 'desc' }),
      );
      saveBlob(blob, `nhat-ky-${new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })}.xlsx`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setExporting(false);
    }
  };

  const columns: ServerColumn<AuditLogEntry>[] = useMemo(
    () => [
      {
        id: 'select',
        label: 'Chọn',
        header: (
          <input
            type="checkbox"
            aria-label="Chọn cả trang"
            checked={allSelected}
            onChange={() =>
              setSelected(allSelected ? [] : Array.from(new Set([...selected, ...pageIds])))
            }
          />
        ),
        cell: (row) =>
          row.id ? (
            <input
              type="checkbox"
              aria-label={`Chọn dòng ${row.id}`}
              checked={selectedSet.has(row.id)}
              onChange={() => toggle(row.id!)}
            />
          ) : null,
      },
      {
        id: 'time',
        header: 'Thời gian',
        sortKey: 'created_at',
        cell: (row) => (
          <span className="whitespace-nowrap text-sm">
            {formatVietnamDateTime(entryTime(row))}
          </span>
        ),
      },
      {
        id: 'who',
        header: 'Người thực hiện',
        cell: (row) => (
          <div>
            <p className="text-sm font-medium">{entryActor(row) || '—'}</p>
            <p className="text-xs text-muted-foreground">{roleLabel(row.role)}</p>
          </div>
        ),
      },
      {
        id: 'record',
        header: 'Bản ghi',
        cell: (row) => {
          const target = entryTarget(row);
          return (
            <div>
              <p className="text-sm">{target.type}</p>
              {target.name && (
                <p
                  className="max-w-40 truncate text-xs text-muted-foreground"
                  title={auditDisplayText(target.name)}
                >
                  {auditDisplayText(target.name)}
                </p>
              )}
            </div>
          );
        },
      },
      {
        id: 'changes',
        header: 'Đổi gì',
        cell: (row) => {
          const full = row.id ? revealed[row.id] : undefined;
          return <ChangeSummary entry={full ?? row} full={!!full} />;
        },
      },
      {
        id: 'reviewed',
        header: 'Đã xem',
        cell: (row) =>
          row.reviewed_at ? (
            <StatusBadge label="Đã xem" tone="good" />
          ) : (
            <StatusBadge label="Chưa xem" tone="muted" />
          ),
      },
      {
        id: 'rowActions',
        header: 'Thao tác',
        cell: (row) => {
          const target = auditRecordTarget(row.entity_type);
          const openPath =
            target && canAccessUserPage(user, target.page, permissions, orgModel)
              ? auditRecordPath(row.entity_type, row.entity_id)
              : undefined;
          return (
            <div className="flex flex-wrap gap-1.5">
              <Button variant="outline" size="sm" onClick={() => setDetail(row)}>
                <Search size={14} /> Xem
              </Button>
              {openPath && (
                <Button variant="ghost" size="sm" asChild>
                  <Link to={openPath}>Mở hồ sơ</Link>
                </Button>
              )}
              {canRead && row.id && !revealed[row.id] && hasMaskedChange(row) && (
                <Button variant="ghost" size="sm" onClick={() => void revealEntry(row)}>
                  <Eye size={14} /> Xem đủ
                </Button>
              )}
              {row.can_restore && row.entity_id && (
                <Button variant="ghost" size="sm" onClick={() => setRestoreTarget(row)}>
                  <RotateCcw size={14} /> Khôi phục
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allSelected, canRead, orgModel, pageIds, permissions, revealed, selected, selectedSet, user],
  );

  const data = options.data?.data;
  return (
    <section className="space-y-4">
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">Nhật ký hoạt động</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Ai đã sửa gì, lúc nào, vì sao — chỉ đọc, không thể sửa hay xoá.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            loading={exporting}
            onClick={() => void exportExcel()}
          >
            <Download size={14} /> Xuất Excel
          </Button>
          <Button
            variant="soft"
            size="sm"
            disabled={!selected.length}
            loading={review.isPending}
            onClick={() => void markReviewed(selected)}
          >
            <CheckCheck size={14} /> Đánh dấu đã xem ({selected.length})
          </Button>
        </div>
      </header>
      <ServerTable
        data={q.data?.data}
        meta={q.data?.meta}
        columns={columns}
        rowKey={(row) => row.id ?? ''}
        isPending={q.isPending}
        isError={q.isError}
        error={q.error}
        onRetry={() => void q.refetch()}
        searchInput={searchInput}
        onSearchInput={setSearchInput}
        searchPlaceholder="Tìm người, bản ghi, lý do, thao tác..."
        filterKey={searchParams.toString()}
        onResetFilters={resetFilters}
        toolbar={
          <>
            <Input
              aria-label="Từ ngày"
              type="date"
              className="w-full sm:w-40"
              value={filters.from ?? ''}
              onChange={(e) => updateParam('from', e.target.value || undefined)}
            />
            <Input
              aria-label="Đến ngày"
              type="date"
              className="w-full sm:w-40"
              value={filters.to ?? ''}
              onChange={(e) => updateParam('to', e.target.value || undefined)}
            />
            <FilterSelect
              label="Người thực hiện"
              value={filters.actor_id}
              onChange={(value) => updateParam('actor_id', value)}
            >
              <option value="">Mọi người</option>
              {(data?.users ?? []).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect
              label="Vai trò"
              value={filters.role}
              onChange={(value) => updateParam('role', value)}
            >
              <option value="">Mọi vai trò</option>
              {(data?.roles ?? []).map((role) => (
                <option key={role} value={role}>
                  {roleLabel(role)}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect
              label="Loại dữ liệu"
              value={filters.entity_type}
              onChange={(value) => updateParam('entity_type', value)}
            >
              <option value="">Mọi loại dữ liệu</option>
              {byLabel(data?.entity_types, tableLabel).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect
              label="Loại thao tác"
              value={filters.action}
              onChange={(value) => updateParam('action', value)}
            >
              <option value="">Mọi thao tác</option>
              {byLabel(data?.actions, actionLabel).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect
              label="Quan trọng"
              value={filters.important}
              onChange={(value) => updateParam('important', value)}
            >
              <option value="">Mọi mức</option>
              <option value="true">Quan trọng</option>
              <option value="false">Thường</option>
            </FilterSelect>
            <FilterSelect
              label="Nguồn"
              value={filters.source}
              onChange={(value) => updateParam('source', value)}
            >
              <option value="">Mọi nguồn</option>
              {['manual', 'import', 'api', 'public', 'system'].map((source) => (
                <option key={source} value={source}>
                  {sourceLabel(source)}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect
              label="Đã xem"
              value={filters.reviewed}
              onChange={(value) => updateParam('reviewed', value)}
            >
              <option value="">Mọi trạng thái</option>
              <option value="false">Chưa xem</option>
              <option value="true">Đã xem</option>
            </FilterSelect>
            {auditFilterCount(filters) > 0 && (
              <span className="self-center text-xs text-muted-foreground">
                {auditFilterCount(filters)} bộ lọc
              </span>
            )}
          </>
        }
        sort={sort}
        order={order}
        onToggleSort={toggleSort}
        page={page}
        onPage={(value) => updateParam('page', value > 1 ? String(value) : undefined)}
        perPage={perPage}
        onPerPage={(value) => updateParam('per_page', value === 20 ? undefined : String(value))}
      />
      <EntryDetailDialog entry={detail} onClose={() => setDetail(null)} />
      <ConfirmDialog
        open={!!restoreTarget}
        onOpenChange={(open) => !open && setRestoreTarget(null)}
        title="Khôi phục bản ghi"
        description={`Khôi phục “${entryRecord(restoreTarget)}”? Bản ghi sẽ hiện lại ở danh sách nghiệp vụ.`}
        confirmLabel="Khôi phục"
        tone="success"
        pending={restore.isPending}
        onConfirm={() => void confirmRestore()}
      />
    </section>
  );
}
