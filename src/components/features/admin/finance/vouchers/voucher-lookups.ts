import { useQuery } from '@tanstack/react-query';
import { listInvestors } from '@/api/endpoints/investors/investors';
import { listCourses } from '@/api/endpoints/courses/courses';
import { fetchLookupPages } from '@/hooks/use-paged-lookups';

/** Tải hết các trang nhà đầu tư / khoá học cho ô chọn (cùng cách với
 * useStudentLookup: fetchLookupPages, không dừng ở trang đầu). */

export function useAllInvestors(enabled = true) {
  return useQuery({
    queryKey: ['/api/v1/investors', 'lookup-all'],
    queryFn: ({ signal }) =>
      fetchLookupPages(
        (page, per_page) => listInvestors({ page, per_page }, undefined, signal),
        signal,
      ),
    enabled,
  });
}

export function useAllCourses(enabled = true) {
  return useQuery({
    queryKey: ['/api/v1/courses', 'lookup-all'],
    queryFn: ({ signal }) =>
      fetchLookupPages(
        (page, per_page) => listCourses({ page, per_page }, undefined, signal),
        signal,
      ),
    enabled,
  });
}
