import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Loading } from '@/components/shared/Feedback';
import { toApiError } from '@/lib/api-error';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { useGetSetting, useUpsertSetting } from '@/api/endpoints/settings/settings';
import { getLegalFaqQueryKey, getOrgMetaQueryKey } from '@/api/endpoints/health/health';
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
import { EkycRoadmapForm } from '@/components/features/admin/settings/forms/EkycRoadmapForm';
import { OrgModelForm } from '@/components/features/admin/settings/forms/OrgModelForm';
import { LegalFaqForm } from '@/components/features/admin/settings/forms/LegalFaqForm';

// Partial: key không có form = key ẩn khỏi UI (xem KEY_META).
const FORM_BY_KEY: Partial<Record<SettingKey, (p: FormProps) => React.ReactNode>> = {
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
  'legal.faq': (p) => <LegalFaqForm {...p} />,
  'org.model': (p) => <OrgModelForm {...p} />,
};

export function SettingCard({ settingKey, configured }: { settingKey: SettingKey; configured: boolean }) {
  const [open, setOpen] = useState(false);
  // CN-I05: key legal.faq chấp nhận quyền riêng legal:faq bên cạnh
  // setting:manage — các key khác vẫn bắt buộc setting:manage.
  const canManage = useAuthStore(
    (s) =>
      s.permissions.has('setting:manage') ||
      (settingKey === 'legal.faq' && s.permissions.has('legal:faq')),
  );
  const detail = useGetSetting(settingKey, {
    query: { enabled: configured && open, retry: false },
  });
  const upsert = useUpsertSetting();
  const meta = KEY_META[settingKey] ?? {
    title: settingKey,
    description: 'Nhóm cấu hình chưa được khai báo trên giao diện.',
  };

  const detailError = detail.isError ? toApiError(detail.error) : null;
  // 404 = key hợp lệ nhưng chưa cấu hình → trạng thái riêng, không phải lỗi.
  const notConfigured = !configured || detailError?.status === 404;
  const panelId = `setting-panel-${settingKey.replace(/[^a-zA-Z0-9_-]/g, '-')}`;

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
          if (settingKey === 'center.info' || settingKey === 'training.programs') {
            void queryClient.invalidateQueries({ queryKey: PUBLIC_ADMISSION_CATALOG_KEY });
          }
          if (settingKey === 'legal.faq') {
            // Panel FAQ trên trang Văn bản & giải đáp đọc qua
            // GET /documents/faq — key khác namespace /settings.
            void queryClient.invalidateQueries({
              queryKey: getLegalFaqQueryKey(),
            });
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
      <header>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2 text-lg font-semibold">
              {meta.title}
              {notConfigured ? (
                <StatusBadge label="Chưa cấu hình" tone="warn" />
              ) : (
                <StatusBadge label="Đã cấu hình" tone="good" />
              )}
            </span>
            <span className="mt-0.5 block text-sm font-normal text-muted-foreground">
              {meta.description}
            </span>
          </span>
          {open ? (
            <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-muted-foreground" />
          )}
        </button>
      </header>

      {open && (
        <div id={panelId} className="mt-4 border-t pt-4">
          {configured && detail.isPending && <Loading label="Đang tải cấu hình..." />}
          {detailError && detailError.status !== 404 && (
            <div role="alert" className="flex items-center justify-between gap-3 text-sm">
              <p className="text-destructive">{getErrorMessage(detailError)}</p>
              <Button variant="outline" onClick={() => detail.refetch()}>
                Thử lại
              </Button>
            </div>
          )}
          {detail.data?.data?.updated_at && (
            <p className="mb-3 text-xs text-muted-foreground">
              Cập nhật lần cuối: {fmtDateTime(detail.data.data.updated_at)}
              {detail.data.data.description ? ` — ${detail.data.data.description}` : ''}
            </p>
          )}
          {(notConfigured || detail.data) &&
            FORM_BY_KEY[settingKey]?.({
              initial,
              onSave: save,
              pending: upsert.isPending,
              canManage,
            })}
        </div>
      )}
    </section>
  );
}
