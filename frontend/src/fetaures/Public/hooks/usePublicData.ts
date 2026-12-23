import { useCallback, useEffect, useRef, useState } from 'react';
import { normalizeApiError } from '../../../services/api/apiClient';
import type { PaginatedResult } from '../../../types';

export interface PublicListOptions {
  page?: number;
  limit?: number;
  search?: string;
  contentType?: string;
  unit?: string;
  community?: string;
  sort?: string;
  order?: 'asc' | 'desc';
  /** Filters applied on the first render (defaults to none). */
  initialFilters?: Record<string, string>;
}
export interface PublicListState<T> {
  items: T[];
  pagination: PaginatedResult<T>['meta'];
  loading: boolean;
  error: string | null;
  refresh: () => void;
  page: number;
  setPage: (page: number) => void;
  search: string;
  setSearch: (value: string) => void;
  setFilter: (name: string, value: string) => void;
  filters: Record<string, string>;
}

/**
 * Lightweight fetching hook for the public website. The public site has no
 * authenticated session, so it does not need the Redux store.
 */
export function usePublicList<T>(
  fetcher: (params: Record<string, unknown>) => Promise<PaginatedResult<T>>,
  options: PublicListOptions = {},
): PublicListState<T> {
  const [items, setItems] = useState<T[]>([]);
  const [pagination, setPagination] = useState<PaginatedResult<T>['meta']>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(options.page ?? 1);
  const [search, setSearchState] = useState(options.search ?? '');
  const [filters, setFilters] = useState<Record<string, string>>(options.initialFilters ?? {});

  // Callers that keep the page in their own state pass it as `options.page`;
  // follow it, or their pager changes nothing (it used to be read only once).
  const requestedPage = options.page;
  useEffect(() => {
    if (requestedPage !== undefined) setPage(requestedPage);
  }, [requestedPage]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetcher({
        page,
        limit: options.limit ?? 12,
        ...(search ? { search } : {}),
        ...filters,
      });
      setItems(result.items);
      setPagination(result.meta);
    } catch (caught) {
      setError(normalizeApiError(caught).message);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher, page, search, JSON.stringify(filters), options.limit]);

  useEffect(() => {
    void load();
  }, [load]);

  const setSearch = useCallback((value: string) => {
    setSearchState(value);
    setPage(1);
  }, []);

  const setFilter = useCallback((name: string, value: string) => {
    setFilters((current) => ({ ...current, [name]: value }));
    setPage(1);
  }, []);

  return {
    items,
    pagination,
    loading,
    error,
    refresh: () => void load(),
    page,
    setPage,
    search,
    setSearch,
    setFilter,
    filters,
  };
}

/**
 * One-shot fetch for detail pages (content by slug, event, announcement).
 *
 * Fetches on mount and again only when `deps` change (the slug, the id).
 * The loader is read from a ref, so an inline `() => fetchX(id)` is safe:
 * it used to be a dependency, so every render made a new one, which fetched,
 * re-rendered and fetched again without end - each visitor hammered the API
 * until the rate limiter locked them out.
 */
export function usePublicDetail<T>(loader: () => Promise<T>, deps: readonly unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loaderRef = useRef(loader);
  const requestRef = useRef(0);

  useEffect(() => {
    loaderRef.current = loader;
  });

  const reload = useCallback(async () => {
    const request = ++requestRef.current;
    setLoading(true);
    setError(null);
    try {
      const result = await loaderRef.current();
      if (request === requestRef.current) setData(result);
    } catch (caught) {
      if (request === requestRef.current) setError(normalizeApiError(caught).message);
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
    // `deps` is the caller's explicit list of what the request depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload, ...deps]);

  return { data, loading, error, reload };
}
