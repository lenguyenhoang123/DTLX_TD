import { useQuery } from '@tanstack/react-query';
import { Loading } from '@/components/shared/Feedback';
import { maskStudentIdentity } from '@/lib/mask-student-identity';
import { certPreview } from '@/api/endpoints/report2/report2';
import { downloadEnrollmentDocument } from '@/api/endpoints/enrollments/enrollments';
import { fmtDate } from '@/components/features/admin/format';
import type { CertificateView, CertPrintView, Course } from '@/api/models';

/**
 * Xem trước thẻ học viên đi đường trường (mẫu dòng 1477–1478): tối đa 6 thẻ
 * đầu của khoá, ảnh chân dung lấy từ giấy tờ "portrait" nếu đã chụp.
 */
export function CardPreviewStrip({ certs, course }: { certs: CertificateView[]; course?: Course }) {
  const first = certs.slice(0, 6);
  const ids = first.map((c) => c.enrollment_id ?? '').filter(Boolean);
  const previews = useQuery({
    queryKey: ['card-previews', ...ids],
    queryFn: () =>
      Promise.all(
        ids.map(async (id) => {
          const pv = await certPreview(id);
          let photo: string | undefined;
          try {
            const u = await downloadEnrollmentDocument(id, 'portrait');
            photo = u.data?.url;
          } catch {
            photo = undefined;
          }
          return { view: pv.data, photo };
        }),
      ),
    enabled: ids.length > 0,
  });
  if (!ids.length) return null;
  const rows = previews.data ?? [];
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Xem trước thẻ</p>
      {previews.isPending ? (
        <Loading label="Đang tải thẻ..." />
      ) : previews.isError ? (
        <p role="alert">Không tải được bản xem trước thẻ.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
          {rows.map((r, i) => {
            const view = (r.view ?? {}) as CertPrintView;
            return (
              <div key={view.enrollment_id ?? i} className="flex gap-2 rounded-md border p-2">
                {r.photo ? (
                  <img src={r.photo} alt="" className="h-16 w-12 rounded object-cover" />
                ) : (
                  <div className="flex h-16 w-12 items-center justify-center rounded border border-dashed text-[9px] text-muted-foreground">
                    Chưa có ảnh
                  </div>
                )}
                <div className="min-w-0 text-xs">
                  <p className="truncate font-semibold">{view.full_name || '—'}</p>
                  <p className="text-muted-foreground">{view.student_code || '—'}</p>
                  {course?.code && <p>Khoá: {course.code}</p>}
                  {course?.end_date && <p>Hạn học: {fmtDate(course.end_date)}</p>}
                  <p>Hạng: {view.license_class || '—'}</p>
                  <p>CCCD: {maskStudentIdentity(view.cccd_number)}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {certs.length > 6 && (
        <p className="text-xs text-muted-foreground">Xem trước 6 thẻ đầu.</p>
      )}
    </div>
  );
}
