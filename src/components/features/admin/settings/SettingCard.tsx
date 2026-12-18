import { useMemo } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Loading } from '@/components/shared/Feedback';
import { toApiError } from '@/lib/api-error';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { useGetSetting, useUpsertSetting } from '@/api/endpoints/settings/settings';
import { getOrgMetaQueryKey } from '@/api/endpoints/health/health';
import { PUBLIC_ADMISSION_CATALOG_KEY } from '@/api/admissions';
import { type SettingKey } from '@/api/models';
import { StatusBadge } from '@/components/features/admin/common';
import { fmtDateTime } from '@/components/features/admin/format';
import { panel, type JsonMap, KEY_META, type FormProps } from '@/components/features/admin/settings/settings-meta';
import { CenterInfoForm } from '@/components/features/admin/settings/forms/CenterInfoForm';
import { TrainingProgramsForm } from '@/components/features/admin/settings/forms/TrainingProgramsForm';
import { FeeScheduleForm } from '@/components/features/admin/settings/forms/FeeScheduleForm';
import { SpendingLimitsForm } from '@/components/features/admin/settings/forms/SpendingLimitsForm';
import { AlertsConfigForm } from '@/components/features/admin/settings/forms/AlertsConfigForm';
import { QuotaConfigForm } from '@/components/features/admin/settings/forms/QuotaConfigForm';
import { ExamConfigForm } from '@/components/features/admin/settings/forms/ExamConfigForm';
import { DocumentsRulesForm } from '@/components/features/admin/settings/forms/DocumentsRulesForm';
import { QualityTargetsForm } from '@/components/features/admin/settings/forms/QualityTargetsForm';
import { InstructorCodeForm } from '@/components/features/admin/settings/forms/InstructorCodeForm';
import { EkycRoadmapForm } from '@/components/features/admin/settings/forms/EkycRoadmapForm';
import { OrgModelForm } from '@/components/features/admin/settings/forms/OrgModelForm';
import { LegalFaqForm } from '@/components/features/admin/settings/forms/LegalFaqForm';

const FORM_BY_KEY: Record<SettingKey, (p: FormProps) => React.ReactNode> = {
  'center.info': (p) => <CenterInfoForm {...p} />,
  'training.programs': (p) => <TrainingProgramsForm {...p} />,
  'fees.schedule': (p) => <FeeScheduleForm {...p} />,
  'spending.limits': (p) => <SpendingLimitsForm {...p} />,
  'alerts.config': (p) => <AlertsConfigForm {...p} />,
  'quota.config': (p) => <QuotaConfigForm {...p} />,
  'exam.config': (p) => <ExamConfigForm {...p} />,
  'documents.rules': (p) => <DocumentsRulesForm {...p} />,
  'quality.targets': (p) => <QualityTargetsForm {...p} />,
  'ekyc.roadmap': (p) => <EkycRoadmapForm {...p} />,
  'instructor.code': (p) => <InstructorCodeForm {...p} />,
  'org.model': (p) => <OrgModelForm {...p} />,
  'legal.faq': (p) => <LegalFaqForm {...p} />,
};

export function SettingCard({ settingKey, configured }: { settingKey: SettingKey; configured: boolean }) {
  // CN-I05: key legal.faq chấp nhận quyền riêng legal:faq bên cạnh
  // setting:manage — các key khác vẫn bắt buộc setting:manage.
  const canManage = useAuthStore(
    (s) =>
      s.permissions.has('setting:manage') ||
      (settingKey === 'legal.faq' && s.permissions.has('legal:faq')),
  );
  const detail = useGetSetting(settingKey, {
    query: { enabled: configured, retry: false },
  });
  const upsert = useUpsertSetting();
  const meta = KEY_META[settingKey] ?? {
    title: settingKey,
    description: 'Nhóm cấu hình chưa được khai báo trên giao diện.',
  };

  const detailError = detail.isError ? toApiError(detail.error) : null;
  // 404 = key hợp lệ nhưng chưa cấu hình → trạng thái riêng, không phải lỗi.
  const notConfigured = !configured || detailError?.status === 404;

  const initial = useMemo<JsonMap>(() => {
    const v = detail.data?.data?.value;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as JsonMap) : {};
  }, [detail.data]);

  const save = (value: JsonMap) => {
    if (upsert.isPending) return;
    upsert.mutate(
      { key: settingKey, data: { value } },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: ['/api/v1/settings'] });
          if (settingKey === 'center.info') {
            void queryClient.invalidateQueries({ queryKey: PUBLIC_ADMISSION_CATALOG_KEY });
          }
          if (settingKey === 'org.model') {
            // V5.1: đổi mô hình tổ chức → role catalog/menus đổi
            // theo — invalidate org meta cho mọi nơi đang đọc.
            void queryClient.invalidateQueries({
              queryKey: getOrgMetaQueryKey(),
            });
          }
          toast.success(`Đã lưu cấu hình ${meta.title}`);
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  return (
    <section className={panel}>
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            {meta.title}
            {notConfigured ? (
              <StatusBadge label="Chưa cấu hình" tone="warn" />
            ) : (
              <StatusBadge label="Đã cấu hình" tone="good" />
            )}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{meta.description}</p>
        </div>
        <code className="rounded bg-slate-100 px-2 py-1 text-xs">{settingKey}</code>
      </header>

      {configured && detail.isPending && <Loading label="Đang tải cấu hình..." />}
      {detailError && detailError.status !== 404 && (
        <div role="alert" className="flex items-center justify-between gap-3 text-sm">
          <p className="text-destructive">{getErrorMessage(detailError)}</p>
          <Button variant="outline" onClick={() => detail.refetch()}>
            Thử lại
          </Button>
        </div>
      )}
      {notConfigured && (
        <p className="mb-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          Key chưa có giá trị trên hệ thống — form bên dưới bắt đầu trống, không điền sẵn dữ liệu
          mẫu.
        </p>
      )}
      {detail.data?.data?.updated_at && (
        <p className="mb-3 text-xs text-muted-foreground">
          Cập nhật lần cuối: {fmtDateTime(detail.data.data.updated_at)}
          {detail.data.data.description ? ` — ${detail.data.data.description}` : ''}
        </p>
      )}
      {(notConfigured || detail.data) &&
        FORM_BY_KEY[settingKey]({
          initial,
          onSave: save,
          pending: upsert.isPending,
          canManage,
        })}
    </section>
  );
}
