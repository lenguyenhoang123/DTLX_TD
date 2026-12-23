import { useEffect, useMemo, useState } from 'react';

export type SortOrder = 'asc' | 'desc';

export interface ServerListState<F extends Record<string, unknown>> {
  page: number;
  perPage: number;
  /** Debounced search term sent to the API. */
  search: string;
  /** Raw input value (instant, for the text box). */
  searchInput: string;
  sort?: string;
  order: SortOrder;
  filters: F;
}

export interface ServerListOptions<F extends Record<string, unknown>> {
  perPage?: number;
  sort?: string;
  order?: SortOrder;
  filters?: F;
  debounceMs?: number;
  initialSearch?: string;
  initialPage?: number;
  preferenceKey?: string;
}

/** Query params object for the generated list hooks — pure for tests. */
export function buildListParams<F extends Record<string, unknown>>(
  state: Pick<ServerListState<F>, 'page' | 'perPage' | 'search' | 'sort' | 'order' | 'filters'>,
): Record<string, unknown> {
  return {
    page: state.page,
    per_page: state.perPage,
    ...(state.search ? { search: state.search } : {}),
    ...(state.sort ? { sort: state.sort, order: state.order } : {}),
    ...(state.filters as Record<string, unknown>),
  };
}

/** Click-cycle for column sorting: new key → asc; same key → desc → none. */
export function nextSort(
  sort: string | undefined,
  order: SortOrder,
  key: string,
): { sort?: string; order: SortOrder } {
  if (sort !== key) return { sort: key, order: 'asc' };
  if (order === 'asc') return { sort, order: 'desc' };
  return { order: 'asc' };
}

/**
 * Server-side list state: pagination, debounced search, sorting and
 * filters for the generated list hooks (`page/per_page/search/sort/
 * order` + endpoint-specific filters). Changing search/filters/sort
 * resets the page to 1.
 */
export function useServerList<F extends Record<string, unknown> = Record<string, never>>(
  options?: ServerListOptions<F>,
) {
  const [page, setPage] = useState(options?.initialPage ?? 1);
  const key =
    'dtlx360:server-page-size:v4:' +
    (options?.preferenceKey ??
      (typeof window === 'undefined' ? 'ssr' : window.location.pathname) +
        ':' +
        (options?.sort ?? 'default') +
        ':' +
        Object.keys(options?.filters ?? {}).join('|'));
  const [perPage, setPerPage] = useState(() => {
    try {
      const value = Number(localStorage.getItem(key));
      return [10, 20, 50, 100].includes(value) ? value : (options?.perPage ?? 10);
    } catch {
      return options?.perPage ?? 10;
    }
  });
  const [searchInput, setSearchInput] = useState(options?.initialSearch ?? '');
  const [search, setSearch] = useState(options?.initialSearch ?? '');
  const [sort, setSort] = useState<string | undefined>(options?.sort);
  const [order, setOrder] = useState<SortOrder>(options?.order ?? 'asc');
  const [filters, setFilters] = useState<F>(options?.filters ?? ({} as F));

  const debounceMs = options?.debounceMs ?? 400;
  useEffect(() => {
    if (searchInput === search) return;
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, debounceMs);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput, debounceMs]);

  const state: ServerListState<F> = { page, perPage, search, searchInput, sort, order, filters };

  const params = useMemo(
    () => buildListParams({ page, perPage, search, sort, order, filters }),
    [page, perPage, search, sort, order, filters],
  );

  function toggleSort(key: string) {
    setPage(1);
    const next = nextSort(sort, order, key);
    setSort(next.sort);
    setOrder(next.order);
  }

  function setFilter<K extends keyof F>(key: K, value: F[K] | undefined) {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: value }));
  }

  function setPageSize(n: number) {
    setPerPage(n);
    setPage(1);
    if ([10, 20, 50, 100].includes(n)) {
      try {
        localStorage.setItem(key, String(n));
      } catch {
        /* no storage */
      }
    }
  }

  return {
    ...state,
    params,
    setPage,
    setPageSize,
    setSearchInput,
    toggleSort,
    setFilter,
    resetFilters: () => {
      setFilters(options?.filters ?? ({} as F));
      setSearchInput('');
      setSearch('');
      setPage(1);
    },
  };
}
