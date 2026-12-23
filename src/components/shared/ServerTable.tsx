import { useState, useEffect, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState, Skeleton } from '@/components/shared/Feedback';
import { Pagination } from './Pagination';
import { TableTools, ContextToolbar } from './TableTools';
import { tablePreferenceKey, useTablePreferences } from './table-preferences';
import { getErrorMessage } from '@/utils/error';
import type { PageMeta } from '@/api/models';
import type { SortOrder } from '@/hooks/use-server-list';

export interface ServerColumn<T> {
  id: string;
  header: ReactNode;
  /** Tên cột ở dạng thẻ (điện thoại) khi `header` không phải chữ. */
  label?: string;
  /** Server sort whitelist key — enables the sort toggle button. */
  sortKey?: string;
  cell: (row: T) => ReactNode;
}

interface Props<T> {
  data: T[] | undefined;
  meta?: PageMeta;
  columns: ServerColumn<T>[];
  rowKey: (row: T) => string;
  isPending: boolean;
  isError: boolean;
  error?: unknown;
  onRetry?: () => void;
  // Toolbar
  searchInput: string;
  onSearchInput: (v: string) => void;
  searchPlaceholder?: string;
  hideSearch?: boolean;
  toolbar?: ReactNode;
  preferenceKey?: string;
  contextActions?: (row: T) => ReactNode;
  filterKey?: string;
  onResetFilters?: () => void;
  // Sorting
  sort?: string;
  order?: SortOrder;
  onToggleSort: (key: string) => void;
  // Pagination
  page: number;
  onPage: (n: number) => void;
  perPage: number;
  onPerPage: (n: number) => void;
}

/**
 * Server-driven counterpart of `DataTable` — identical markup/classes
 * (`ops-data-table`...) but pagination/sort/search are owned by the
 * backend via `PageMeta` + whitelist sort keys.
 */
export function ServerTable<T>({
  data,
  meta,
  columns,
  rowKey,
  isPending,
  isError,
  error,
  onRetry,
  searchInput,
  onSearchInput,
  searchPlaceholder = 'Tìm kiếm...',
  hideSearch = false,
  toolbar,
  preferenceKey,
  contextActions,
  filterKey,
  onResetFilters,
  sort,
  order,
  onToggleSort,
  page,
  onPage,
  perPage,
  onPerPage,
}: Props<T>) {
  const total = meta?.total ?? 0;
  const totalPages = meta?.total_pages ?? 1;
  const rows = data ?? [];
  // Reuse permission-checked callbacks from legacy action-only columns.
  const legacyActions = contextActions ? undefined : columns.find((c) => c.id === 'actions');
  const rowActions = contextActions ?? legacyActions?.cell;
  const dataColumns = legacyActions ? columns.filter((c) => c !== legacyActions) : columns;
  const prefs = useTablePreferences(
    tablePreferenceKey(
      preferenceKey,
      columns.map((c) => c.id),
    ),
    dataColumns.map((c) => c.id),
  );
  const visible = dataColumns.filter((c) => !prefs.value.hidden.includes(c.id));
  const [selection, setSelection] = useState<{
    id: string;
    page: number;
    search: string;
    sort?: string;
    order?: SortOrder;
    filterKey?: string;
  } | null>(null);
  useEffect(() => {
    setSelection(null);
  }, [page, perPage, searchInput, sort, order, filterKey]);
  const selected =
    !isPending &&
    !isError &&
    selection?.page === page &&
    selection.search === searchInput &&
    selection.sort === sort &&
    selection.order === order &&
    selection.filterKey === filterKey
      ? rows.find((row) => rowKey(row) === selection.id)
      : undefined;
  useEffect(() => {
    if (!isPending && !isError && selection && !data?.some((row) => rowKey(row) === selection.id)) {
      setSelection(null);
    }
  }, [data, isPending, isError, rowKey, selection]);
  const select = (row: T) =>
    setSelection((prev) =>
      prev?.id === rowKey(row) && selected
        ? null
        : { id: rowKey(row), page, search: searchInput, sort, order, filterKey },
    );
  return (
    <div className="ops-data-table ui-v4-table" data-layout={prefs.value.layout}>
      <div className="ops-table-toolbar">
        {!hideSearch && <div className="ops-table-search">
          <Search size={17} />
          <Input
            aria-label="Tìm kiếm"
            placeholder={searchPlaceholder}
            value={searchInput}
            onChange={(e) => onSearchInput(e.target.value)}
          />
        </div>}
        <div className="ui-table-toolbar-actions">
          {selected && rowActions && (
            <ContextToolbar onClear={() => setSelection(null)}>
              {rowActions(selected)}
            </ContextToolbar>
          )}
          <TableTools
            columns={dataColumns.map((c) => ({ id: c.id, label: c.header }))}
            preferences={prefs.value}
            onChange={prefs.update}
            onReset={() => {
              prefs.reset();
              setSelection(null);
            }}
          >
            {toolbar}
            {onResetFilters && (
              <Button
                variant="ghost"
                onClick={() => {
                  setSelection(null);
                  onResetFilters();
                }}
              >
                Xóa bộ lọc
              </Button>
            )}
            {dataColumns.some((c) => c.sortKey) && (
              <div className="ui-sort-choice">
                <span className="text-sm font-medium">Sắp xếp</span>
                <div className="flex flex-wrap gap-2">
                  {dataColumns
                    .filter((c) => c.sortKey)
                    .map((c) => (
                      <Button
                        key={c.id}
                        variant={sort === c.sortKey ? 'soft' : 'outline'}
                        size="sm"
                        onClick={() => {
                          setSelection(null);
                          onToggleSort(c.sortKey!);
                        }}
                      >
                        {c.header}
                        {sort === c.sortKey ? (
                          order === 'asc' ? (
                            <ArrowUp size={12} />
                          ) : (
                            <ArrowDown size={12} />
                          )
                        ) : (
                          <ChevronsUpDown size={12} />
                        )}
                      </Button>
                    ))}
                </div>
              </div>
            )}
          </TableTools>
          {!hideSearch && searchInput && (
            <Button variant="ghost" onClick={() => onSearchInput('')}>
              <X size={14} />
              Xoá tìm kiếm
            </Button>
          )}
          <span className="ops-table-count">{total} bản ghi</span>
        </div>
      </div>
      <div
        className="ops-table-scroll"
        role="region"
        aria-label="Bảng dữ liệu, cuộn ngang để xem thêm"
        tabIndex={0}
      >
        <table aria-label="Danh sách bản ghi">
          <thead>
            <tr>
              {visible.map((col) => (
                <th
                  key={col.id}
                  aria-sort={
                    col.sortKey
                      ? sort === col.sortKey
                        ? order === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : 'none'
                      : undefined
                  }
                >
                  {col.sortKey ? (
                    <button type="button" onClick={() => onToggleSort(col.sortKey!)}>
                      {col.header}
                      {sort === col.sortKey && order === 'asc' ? (
                        <ArrowUp size={13} />
                      ) : sort === col.sortKey && order === 'desc' ? (
                        <ArrowDown size={13} />
                      ) : (
                        <ChevronsUpDown size={13} />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody aria-busy={isPending}>
            {isPending &&
              Array.from({ length: 5 }, (_, index) => (
                <tr key={'loading-' + index} aria-hidden="true">
                  {visible.map((col) => (
                    <td key={col.id}>
                      <Skeleton className="h-4 w-full max-w-[140px]" />
                    </td>
                  ))}
                </tr>
              ))}
            {!isPending &&
              !isError &&
              rows.map((row) => (
                <tr
                  key={rowKey(row)}
                  data-selected={(!!rowActions && selected === row) || undefined}
                  data-selectable={!!rowActions || undefined}
                  tabIndex={rowActions ? 0 : undefined}
                  aria-selected={rowActions ? selected === row : undefined}
                  onKeyDown={
                    rowActions
                      ? (e) => {
                          if (
                            e.target === e.currentTarget &&
                            (e.key === 'Enter' || e.key === ' ')
                          ) {
                            e.preventDefault();
                            select(row);
                          }
                        }
                      : undefined
                  }
                  onClick={
                    rowActions
                      ? (e) => {
                          if (
                            !(e.target as HTMLElement).closest(
                              'button,a,input,select,textarea,[role=menuitem]',
                            )
                          )
                            select(row);
                        }
                      : undefined
                  }
                >
                  {visible.map((col) => (
                    <td
                      key={col.id}
                      data-label={col.label ?? (typeof col.header === 'string' ? col.header : col.id)}
                    >
                      {col.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
        {isPending && (
          <p role="status" className="sr-only">
            Đang tải dữ liệu...
          </p>
        )}
        {isError && (
          <div role="alert" className="flex flex-col items-center gap-3 p-8 text-sm">
            <p className="text-destructive">{getErrorMessage(error)}</p>
            {onRetry && (
              <Button variant="outline" onClick={onRetry}>
                Thử lại
              </Button>
            )}
          </div>
        )}
        {!isPending && !isError && !rows.length && (
          <EmptyState title={searchInput ? 'Không tìm thấy kết quả phù hợp' : 'Chưa có bản ghi'} />
        )}
      </div>
      <div className="ops-table-footer">
        <span>
          {rows.length && meta
            ? `${(page - 1) * perPage + 1}–${(page - 1) * perPage + rows.length}`
            : '0'}{' '}
          / {total} bản ghi
        </span>
        <Pagination
          page={page}
          totalPages={totalPages}
          perPage={perPage}
          onPage={(n) => {
            setSelection(null);
            onPage(n);
          }}
          onPerPage={(n) => {
            setSelection(null);
            onPerPage(n);
          }}
          disabled={isPending}
        />
      </div>
    </div>
  );
}