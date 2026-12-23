import { useQuery } from '@tanstack/react-query';
import { listStudents } from '@/api/endpoints/students/students';
import { listEnrollments } from '@/api/endpoints/enrollments/enrollments';
import type { ListStudentsParams, ListEnrollmentsParams, PageMeta } from '@/api/models';

export const LOOKUP_PAGE_SIZE = 100;

export async function fetchLookupPages<T extends { id?: string }>(
  fetchPage: (page: number, perPage: number) => Promise<{ data?: T[]; meta?: PageMeta }>,
  signal?: AbortSignal,
): Promise<{ data: T[] }> {
  const records = new Map<string, T>();
  let totalPages = 1;
  for (let page = 1; page <= totalPages; page++) {
    signal?.throwIfAborted();
    const result = await fetchPage(page, LOOKUP_PAGE_SIZE);
    signal?.throwIfAborted();
    if (!Array.isArray(result.data)) throw new Error('Không tải được danh sách.');
    const pages = result.meta?.total_pages;
    if (typeof pages !== 'number' || !Number.isSafeInteger(pages) || pages < 0) {
      throw new Error('Không tải được thông tin phân trang.');
    }
    if (result.meta?.page != null && result.meta.page !== page)
      throw new Error('Không tải được trang đã chọn.');
    if (page === 1) totalPages = Math.max(1, pages);
    if (page < totalPages && !result.data.length)
      throw new Error('Danh sách thay đổi trong khi tải. Vui lòng thử lại.');
    for (const row of result.data) if (row.id) records.set(row.id, row);
  }
  return { data: [...records.values()] };
}

type LookupStudentParams = Omit<ListStudentsParams, 'page' | 'per_page'>;
type LookupEnrollmentParams = Omit<ListEnrollmentsParams, 'page' | 'per_page'>;

export function useStudentLookup(params: LookupStudentParams = {}, enabled = true) {
  return useQuery({
    queryKey: ['/api/v1/students', 'lookup-all', params],
    queryFn: ({ signal }) =>
      fetchLookupPages(
        (page, per_page) => listStudents({ ...params, page, per_page }, undefined, signal),
        signal,
      ),
    enabled,
  });
}

export function useEnrollmentLookup(params: LookupEnrollmentParams = {}, enabled = true) {
  return useQuery({
    queryKey: ['/api/v1/enrollments', 'lookup-all', params],
    queryFn: ({ signal }) =>
      fetchLookupPages(
        (page, per_page) => listEnrollments({ ...params, page, per_page }, undefined, signal),
        signal,
      ),
    enabled,
  });
}
