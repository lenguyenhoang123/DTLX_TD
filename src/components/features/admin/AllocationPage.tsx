import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChartNoAxesColumnIncreasing } from 'lucide-react';
import { Field, Select } from '@/components/shared/Field';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { useGetCourse, useListCourses } from '@/api/endpoints/courses/courses';
import { QuotaTab } from './courses/quota/QuotaTab';
import { AllocationInstructors } from './AllocationInstructors';
import {
  readUrlCourseId,
  resolveAllocationCourseId,
} from './courses/quota/allocation-course-selection';

/**
 * Phân bổ lưu lượng — chọn khoá rồi preview/chốt bằng dữ liệu thật
 * (điểm NĐT từ GV PRACTICE/BOTH + xe còn hạn đúng hạng; hệ số từ
 * quota.config — chưa cấu hình thì báo rõ, không giả lập hệ số 1).
 */
export default function AllocationPage() {
  const [searchParams] = useSearchParams();
  // null = người dùng chưa tự chọn; chuỗi rỗng là đã chủ động bỏ chọn.
  const [manualCourseId, setManualCourseId] = useState<string | null>(null);
  const courses = useListCourses({ per_page: 100 });
  const courseId = resolveAllocationCourseId({
    manualCourseId,
    urlCourseId: readUrlCourseId(searchParams),
    courses: courses.data?.data ?? [],
  });
  const course = useGetCourse(courseId, { query: { enabled: !!courseId } });

  return (
    <section className="space-y-4">
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">Phân bổ lưu lượng</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tính điểm lưu lượng dựa trên giáo viên thực hành đang hoạt động và xe tập lái đủ điều
            kiện của từng nhà đầu tư theo hạng khoá học.
          </p>
        </div>
        <ChartNoAxesColumnIncreasing className="h-6 w-6 text-muted-foreground" />
      </header>

      <div className="rounded-lg border bg-card p-4 sm:p-5">
        <Field label="Khoá học" className="max-w-md">
          <Select value={courseId} onChange={(e) => setManualCourseId(e.target.value)}>
            <option value="">Chọn khoá…</option>
            {(courses.data?.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.name}
                {c.quota_locked ? ' (đã chốt)' : ''}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      {!courseId ? (
        courses.isPending ? (
          <Loading label="Đang tải khoá..." />
        ) : (
          <EmptyState title="Chọn khoá để xem phân bổ" />
        )
      ) : course.isPending ? (
        <Loading label="Đang tải khoá..." />
      ) : course.isError || !course.data?.data ? (
        <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm text-destructive">
          {getErrorMessage(course.error)}
        </p>
      ) : (
        <>
        <div className="rounded-lg border bg-card p-4 sm:p-5">
          <QuotaTab course={course.data.data} />
        </div>
         <AllocationInstructors />
        </>
      )}
    </section>
  );
}
