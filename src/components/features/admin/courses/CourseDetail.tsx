import { useState } from 'react';
import { toast } from 'sonner';
import { Loading } from '@/components/shared/Feedback';
import { StudentExportMenu } from '@/components/shared/StudentExportMenu';
import { hasPermission } from '@/auth/permissions';
import { getErrorMessage } from '@/utils/error';
import { useAuthStore } from '@/stores/auth';
import {
  getGetCourseQueryKey,
  getListCoursesQueryKey,
  useAssignCourseOfficialCodes,
  useGetCourse,
} from '@/api/endpoints/courses/courses';
import { getListEnrollmentsQueryKey } from '@/api/endpoints/enrollments/enrollments';
import { getListStudentsQueryKey } from '@/api/endpoints/students/students';
import { queryClient } from '@/lib/query-client';
import { toApiError } from '@/lib/api-error';
import { downloadEnrollmentsExcel } from '@/api/student-exports';
import { cn } from '@/lib/utils';
import { DetailRow, StatusBadge } from '@/components/features/admin/common';
import { fmtDate } from '@/components/features/admin/format';
import { Button } from '@/components/ui/button';
import { useGetRuleVersion } from '@/api/endpoints/settings/settings';
import { RuleVersionDetailDialog } from '@/components/features/admin/settings/rules/RuleVersionDetailDialog';
import { RULE_STATUS_LABELS, RULE_STATUS_TONES } from '@/components/features/admin/settings/rules/rule-meta';
import { REPORT1_LABELS, SNAPSHOT_FIELDS } from '@/components/features/admin/courses/course-meta';
import { SnapshotValue } from '@/components/features/admin/courses/SnapshotValue';
import { PlanTab } from '@/components/features/admin/courses/plan/PlanTab';
import { QuotaTab } from '@/components/features/admin/courses/quota/QuotaTab';
import { Report1Tab } from '@/components/features/admin/courses/report1/Report1Tab';
import { ProgressTab } from '@/components/features/admin/courses/progress/ProgressTab';
import { ImportsTab } from '@/components/features/admin/courses/imports/ImportsTab';
import { RecordHistoryTab } from '@/components/features/admin/operations/audit/RecordHistoryTab';

export type CourseTab = 'info' | 'plan' | 'quota' | 'report1' | 'progress' | 'imports' | 'audit';

export function CourseDetail({ courseId, initialTab = 'info' }: { courseId: string; initialTab?: CourseTab }) {
  const q = useGetCourse(courseId);
  const c = q.data?.data;
  const [tab, setTab] = useState<CourseTab>(initialTab);
  const [ruleOpen, setRuleOpen] = useState(false);
  const permissions = useAuthStore((s) => s.permissions);
  const canReadStudents = hasPermission(permissions, 'student:read');
  const canAssignOfficialCodes = hasPermission(permissions, 'course:manage');
  const assignOfficialCodes = useAssignCourseOfficialCodes({
    mutation: {
      onSuccess: async ({ data }, { id }) => {
        toast.success(
          data
            ? `Đã cấp mã khóa ${data.official_code} và mã cho ${data.students_assigned}/${data.students_total} học viên`
            : 'Đã cấp mã chính thức',
        );
        const relatedResources = [getListStudentsQueryKey()[0], getListEnrollmentsQueryKey()[0]];
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: getGetCourseQueryKey(id) }),
          queryClient.invalidateQueries({ queryKey: getListCoursesQueryKey() }),
          queryClient.invalidateQueries({
            predicate: ({ queryKey: [path] }) =>
              typeof path === 'string' && relatedResources.some(
                (resource) => path === resource || path.startsWith(`${resource}/`),
              ),
          }),
        ]);
      },
      onError: (error) => {
        const apiError = toApiError(error);
        toast.error(apiError.status === 409 ? apiError.message : getErrorMessage(error));
      },
    },
  });
  // Quy tắc nghiệp vụ đã pin lúc tạo khoá (V5.2/V5.3) — hook phải
  // gọi trước mọi early-return.
  const ruleId = q.data?.data?.rule_version_id ?? '';
  const ruleQ = useGetRuleVersion(ruleId, { query: { enabled: !!ruleId } });
  const ruleVersion = ruleQ.data?.data ?? null;
  if (q.isPending) return <Loading label="Đang tải khoá học..." />;
  if (q.isError || !c)
    return (
      <p role="alert" className="p-3 text-sm text-destructive">
        {getErrorMessage(q.error)}
      </p>
    );
  const snapshot = (c.program_snapshot ?? {}) as Record<string, unknown>;
  const tabs: Array<[typeof tab, string, boolean]> = [
    ['info', 'Thông tin & định mức', true],
    ['plan', 'Kế hoạch đào tạo', true],
    ['quota', 'Phân bổ lưu lượng', hasPermission(permissions, 'quota:read')],
    ['report1', 'Báo cáo 1', hasPermission(permissions, 'report:read')],
    ['progress', 'Tiến độ', true],
    ['imports', 'Nhập kết quả từ tệp', hasPermission(permissions, 'data:import')],
    ['audit', 'Lịch sử', true],
  ];
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b">
        <div className="flex flex-wrap gap-1">
          {tabs
            .filter(([, , visible]) => visible)
            .map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={cn(
                  'border-b-2 px-3 py-2 text-sm font-medium',
                  tab === key
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                {label}
              </button>
            ))}
        </div>
        {(canAssignOfficialCodes || (canReadStudents && c.id)) && (
          <div className="mb-1 flex flex-wrap items-center gap-2">
            {canAssignOfficialCodes && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={assignOfficialCodes.isPending}
                onClick={() => assignOfficialCodes.mutate({ id: courseId })}
              >
                {assignOfficialCodes.isPending ? 'Đang cấp mã...' : c.official_code ? 'Cấp mã cho học viên còn thiếu' : 'Cấp mã chính thức'}
              </Button>
            )}
            {canReadStudents && c.id && (
              <StudentExportMenu
                label="Xuất Excel học viên"
                onExport={async (bundle) => {
                  if (!c.id) return;
                  await downloadEnrollmentsExcel({ course_id: c.id }, c.code, bundle);
                }}
              />
            )}
          </div>
        )}
      </div>
      {tab === 'info' && (
        <div>
          <DetailRow label="Mã khoá">{c.code}</DetailRow>
          <DetailRow label="Mã chính thức">{c.official_code || '—'}</DetailRow>
          <DetailRow label="Tên khoá">{c.name}</DetailRow>
          <DetailRow label="Nơi ghi danh / Cơ sở">{c.campus_code || 'Tất cả cơ sở'}</DetailRow>
          <DetailRow label="Hạng đào tạo">
            {c.license_class}
            {typeof snapshot.training_class_name === 'string' &&
            snapshot.training_class_name &&
            snapshot.training_class_name !== c.license_class
              ? ` — ${snapshot.training_class_name}`
              : ''}
          </DetailRow>
          <DetailRow label="Khai giảng → Bế giảng">
            {fmtDate(c.start_date)} → {fmtDate(c.end_date)}
          </DetailRow>
          <DetailRow label="Chỉ tiêu">{c.target_students ?? '—'}</DetailRow>
          <DetailRow label="Trạng thái">
            <StatusBadge
              label={c.status === 'CLOSED' ? 'Đã đóng' : 'Đang mở'}
              tone={c.status === 'CLOSED' ? 'muted' : 'good'}
            />
          </DetailRow>
          <DetailRow label="Báo cáo 1">
            {c.report1_status ? (
              <StatusBadge
                label={REPORT1_LABELS[c.report1_status]?.label ?? c.report1_status}
                tone={REPORT1_LABELS[c.report1_status]?.tone ?? 'muted'}
              />
            ) : (
              'Chưa lập'
            )}
          </DetailRow>
          <DetailRow label="Lưu lượng">
            {c.quota_locked ? (
              <StatusBadge label="Đã chốt" tone="good" />
            ) : (
              'Chưa chốt'
            )}
          </DetailRow>
          <DetailRow label="Quy tắc nghiệp vụ">
            {c.rule_version_id ? (
              ruleVersion ? (
                <span className="inline-flex items-center gap-2">
                  <span className="font-medium">{ruleVersion.version_code}</span>
                  <StatusBadge
                    label={RULE_STATUS_LABELS[ruleVersion.status] ?? ruleVersion.status}
                    tone={RULE_STATUS_TONES[ruleVersion.status] ?? 'muted'}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRuleOpen(true)}
                  >
                    Xem quy tắc
                  </Button>
                </span>
              ) : ruleQ.isPending ? (
                'Đang tải quy tắc…'
              ) : (
                <span className="text-muted-foreground">
                  {c.rule_version_id.slice(0, 8)}… (không tải được)
                </span>
              )
            ) : (
              'Mặc định hệ thống'
            )}
          </DetailRow>
          <h3 className="mb-2 mt-4 text-sm font-semibold">
            Định mức tại thời điểm tạo khoá
          </h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {SNAPSHOT_FIELDS.map(([key, label]) => (
              <div key={key} className="rounded-md border p-2 text-sm">
                <p className="text-xs text-muted-foreground">{label}</p>
                <SnapshotValue value={snapshot[key]} />
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Giá trị 0 là định mức đã khai báo. Mục “Chưa cấu hình” chưa có định mức để đối chiếu.
          </p>
        </div>
      )}
      {tab === 'plan' && <PlanTab course={c} />}
      {tab === 'quota' && <QuotaTab course={c} />}
      {tab === 'report1' && <Report1Tab course={c} />}
      {tab === 'progress' && <ProgressTab course={c} />}
      {tab === 'imports' && <ImportsTab course={c} />}
      {tab === 'audit' && <RecordHistoryTab entityType="courses" entityId={courseId} />}
      {ruleOpen && (
        <RuleVersionDetailDialog
          open={ruleOpen}
          onClose={() => setRuleOpen(false)}
          version={ruleVersion}
          canManage={false}
        />
      )}
    </div>
  );
}
