import { describe, expect, it, vi } from 'vitest';
import { fetchLookupPages } from '@/hooks/use-paged-lookups';

describe('paged lookup', () => {
  it('reads every page at the contract limit, preserving order and deduplicating ids', async () => {
    const fetch = vi.fn(async (page: number) => ({
      data: page === 1 ? [{ id: '1' }, { id: '2' }] : [{ id: '2' }, { id: '3' }],
      meta: { page, total_pages: 2 },
    }));
    expect(await fetchLookupPages(fetch)).toEqual({
      data: [{ id: '1' }, { id: '2' }, { id: '3' }],
    });
    expect(fetch.mock.calls).toEqual([
      [1, 100],
      [2, 100],
    ]);
  });
  it('returns an empty list when the API reports zero pages', async () => {
    expect(
      await fetchLookupPages(async () => ({ data: [], meta: { page: 1, total_pages: 0 } })),
    ).toEqual({ data: [] });
  });
  it('fails rather than silently truncating when metadata or a later page is invalid', async () => {
    await expect(fetchLookupPages(async () => ({ data: [{ id: '1' }] }))).rejects.toThrow(
      'phân trang',
    );
    await expect(
      fetchLookupPages(async (page) => ({
        data: page === 1 ? [{ id: '1' }] : [],
        meta: { page: 1, total_pages: 2 },
      })),
    ).rejects.toThrow('trang đã chọn');
  });
  it('honors cancellation before requesting another page', async () => {
    const controller = new AbortController();
    const fetch = vi.fn(async () => {
      controller.abort();
      return { data: [{ id: '1' }], meta: { total_pages: 2 } };
    });
    await expect(fetchLookupPages(fetch, controller.signal)).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
