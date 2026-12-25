import { useState } from 'react';
import { toast } from 'sonner';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Loading } from '@/components/shared/Feedback';
import { toApiError } from '@/lib/api-error';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useIfMatchHeader } from '@/lib/if-match';
import { useVersionConflictReloadEpoch } from '@/lib/version-conflict';
import { useAuthStore } from '@/stores/auth';
import { HistoryDisclosure } from '@/components/features/admin/operations/audit/HistoryDisclosure';
import { getGetSettingQueryKey, getListSettingsQueryKey, useGetSetting, useUpsertSetting } from '@/api/endpoints/settings/settings';
import { getLegalFaqQueryKey, getOrgMetaQueryKey } from '@/api/endpoints/health/health';
import { PUBLIC_ADMISSION_CATALOG_KEY } from '@/api/admissions';
import type { SettingKey, SettingResponseData } from '@/api/models';
import { StatusBadge } from '@/components/features/admin/common';
import { fmtDateTime } from '@/components/features/admin/format';
import { panel, type JsonMap, KEY_META, type FormProps } from '@/components/features/admin/settings/settings-meta';
import { canCreateSetting } from '@/components/features/admin/settings/setting-write';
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
import { HolidaysForm } from '@/components/features/admin/settings/forms/HolidaysForm';
import { LegalFaqForm } from '@/components/features/admin/settings/forms/LegalFaqForm';

// Partial: key không có form = key ẩn khỏi UI (xem KEY_META).
const FORM_BY_KEY: Partial<Record<SettingKey, (p: FormProps) => React.ReactNode>> = {
  'center.info': (p) => <CenterInfoForm {...p} />,
  'training.programs': (p) => <TrainingProgramsForm {...p} />,
  'fees.schedule': (p) => <FeeScheduleForm {...p} />,
  'spending.limits': (p) => <SpendingLimitsForm {...p} />,
  'alerts.config': (p) => <AlertsConfigForm {...p} />,
  'calendar.holidays': (p) => <HolidaysForm {...p} />,
  'quota.config': (p) => <QuotaConfigForm {...p} />,
  'exam.config': (p) => <ExamConfigForm {...p} />,
  'documents.rules': (p) => <DocumentsRulesForm {...p} />,
  'quality.targets': (p) => <QualityTargetsForm {...p} />,
  'ekyc.roadmap': (p) => <EkycRoadmapForm {...p} />,
  'legal.faq': (p) => <LegalFaqForm {...p} />,
  'org.model': (p) => <OrgModelForm {...p} />,
};

type CardProps = { settingKey: SettingKey; configured: boolean };

export function SettingCard({ settingKey, configured }: CardProps) {
  const [open, setOpen] = useState(false);
  const detail = useGetSetting(settingKey, {
    query: { enabled: configured && open, retry: false },
  });
  const saved = detail.data?.data;
  const reloadEpoch = useVersionConflictReloadEpoch('settings', saved?.id, settingKey);
  // Form chỉ dựng từ dữ liệu vừa tải: bản nhớ tạm có thể đã cũ.
  const fresh = detail.isFetchedAfterMount;
  const meta = KEY_META[settingKey] ?? {
    title: settingKey,
    description: 'Nhóm cấu hình chưa được khai báo trên giao diện.',
  };

  const detailError = detail.isError ? toApiError(detail.error) : null;
  // 404 = key hợp lệ nhưng chưa cấu hình → trạng thái riêng, không phải lỗi.
  const notConfigured = detailError?.status === 404 || (!configured && !(fresh && saved));
  const panelId = `setting-panel-${settingKey.replace(/[^a-zA-Z0-9_-]/g, '-')}`;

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
          {configured && !fresh && <Loading label="Đang tải cấu hình..." />}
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
          <SettingEditor
            key={`${settingKey}:${reloadEpoch}`}
            settingKey={settingKey}
            title={meta.title}
            saved={notConfigured ? undefined : fresh && saved ? saved : null}
          />
          <div className="mt-4">
            <HistoryDisclosure entityType="settings" entityId={saved?.id} version={saved?.version} />
          </div>
        </div>
      )}
    </section>
  );
}

function SettingEditor({ settingKey, title, saved }: {
  settingKey: SettingKey;
  title: string;
  saved: SettingResponseData | null | undefined;
}) {
  // Giá trị và version phải cùng thuộc bản được mở khi bắt đầu nhập.
  // null: chưa tải xong; undefined: có thể bắt đầu nhập cấu hình mới.
  const [original, setOriginal] = useState(saved);
  if (original === null && saved !== null) setOriginal(saved);
  const value = original?.value;
  const initial = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const [pending, setPending] = useState(false);
  const canManage = useAuthStore((s) =>
    s.permissions.has('setting:manage') ||
    (settingKey === 'legal.faq' && s.permissions.has('legal:faq')),
  );
  const ifMatch = useIfMatchHeader('settings', original?.id, original?.version);
  const upsert = useUpsertSetting({ request: { headers: ifMatch.header } });

  const save = async (value: JsonMap) => {
    if (original === null || pending || !canManage) return;
    setPending(true);
    try {
      if (!ifMatch.header && !(await canCreateSetting(settingKey, title))) return;
      const response = await upsert.mutateAsync({ key: settingKey, data: { value } });
      const queryKey = getGetSettingQueryKey(settingKey);
      await queryClient.cancelQueries({ queryKey, exact: true });
      ifMatch.adopt(response.data?.version, response.data?.id);
      if (response.data) setOriginal(response.data);
      queryClient.setQueryData(queryKey, response);
      void queryClient.invalidateQueries({ queryKey: getListSettingsQueryKey() });
      if (settingKey === 'center.info' || settingKey === 'training.programs') {
        void queryClient.invalidateQueries({ queryKey: PUBLIC_ADMISSION_CATALOG_KEY });
      }
      if (settingKey === 'legal.faq') {
        void queryClient.invalidateQueries({ queryKey: getLegalFaqQueryKey() });
      }
      if (settingKey === 'org.model') {
        void queryClient.invalidateQueries({ queryKey: getOrgMetaQueryKey() });
      }
      toast.success(`Đã lưu cấu hình ${title}`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setPending(false);
    }
  };

  if (original === null) return null;
  return FORM_BY_KEY[settingKey]?.({ initial, onSave: (value) => void save(value), pending, canManage, ifMatch });
}
