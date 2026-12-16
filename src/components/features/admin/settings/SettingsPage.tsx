import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/premium-controls';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { useListSettings } from '@/api/endpoints/settings/settings';
import { type SettingKey } from '@/api/models';
import { KEY_META, panel, SETTING_TAB_BY_KEY } from '@/components/features/admin/settings/settings-meta';
import { SettingCard } from '@/components/features/admin/settings/SettingCard';
import { AdmissionCatalogManager } from '@/components/features/admin/students/admissions/AdmissionCatalogConfigDialog';
import { RuleVersionsPanel } from '@/components/features/admin/settings/rules/RuleVersionsPanel';

export default function SettingsPage() {
  const list = useListSettings();
  const [tab, setTab] = useState<'center' | 'admissions' | 'training' | 'exam' | 'finance' | 'rules'>(() =>
    new URLSearchParams(window.location.search).get('tab') === 'admissions'
      ? 'admissions'
      : 'center',
  );
  const items = list.data?.data ?? [];
  const centerInfoMeta = items.find((i) => i.key === 'center.info');
  const knownItems = items.filter((info) => info.key != null && info.key in KEY_META);
  const filteredItems =
    tab === 'admissions' || tab === 'rules'
      ? []
      : knownItems.filter((info) => (SETTING_TAB_BY_KEY[info.key as SettingKey] ?? 'center') === tab);

  return (
    <section className="space-y-4">
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">Cài đặt hệ thống</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Quản lý các nhóm thiết lập chung của hệ thống: thông tin trường / trung tâm, nơi ghi
            danh &amp; hạng tuyển sinh trực tuyến, chương trình đào tạo, biểu phí và ngưỡng vận hành.
          </p>
        </div>
      </header>
      {list.isPending && <Loading label="Đang tải danh sách cấu hình..." />}
      {list.isError && (
        <div role="alert" className={`${panel} flex items-center justify-between`}>
          <p className="text-sm text-destructive">{getErrorMessage(list.error)}</p>
          <Button variant="outline" onClick={() => list.refetch()}>
            Thử lại
          </Button>
        </div>
      )}
      {list.data && (
        <>
          <Tabs
            label="Nhóm cài đặt hệ thống"
            value={tab}
            onChange={setTab}
            items={[
              { value: 'center', label: 'Trung tâm & Định danh' },
              { value: 'admissions', label: 'Tuyển sinh & Nơi ghi danh' },
              { value: 'training', label: 'Đào tạo & Hồ sơ' },
              { value: 'exam', label: 'Thi cử & Cảnh báo' },
              { value: 'finance', label: 'Biểu phí & Hạn mức' },
              { value: 'rules', label: 'Quy tắc nghiệp vụ' },
            ]}
          />

          {tab === 'rules' && <RuleVersionsPanel />}

          {tab === 'admissions' ? (
            <div className="space-y-4">
              <section className={panel}>
                <header className="mb-3">
                  <h2 className="text-lg font-semibold">
                    Nơi ghi danh / Cơ sở &amp; Danh mục hạng mở Tuyển sinh trực tuyến
                  </h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    Khai báo danh sách các trường / điểm ghi danh, sửa địa chỉ &amp; hotline, xoá cơ
                    sở mẫu không dùng và bật/tắt các hạng hiển thị trên cổng{' '}
                    <code>/tuyen-sinh</code>.
                  </p>
                </header>
                <AdmissionCatalogManager defaultSection="campuses" embedded />
              </section>

              <SettingCard
                settingKey="center.info"
                configured={Boolean(centerInfoMeta?.configured)}
              />
            </div>
          ) : (
            <div className="space-y-4">
              {filteredItems.map((info) => (
                <SettingCard
                  key={info.key}
                  settingKey={info.key as SettingKey}
                  configured={!!info.configured}
                />
              ))}
              {!items.length && <EmptyState title="Chưa có key cấu hình nào" />}
              {items.length > 0 && !filteredItems.length && (
                <EmptyState title="Không có mục cấu hình trong nhóm này" />
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
