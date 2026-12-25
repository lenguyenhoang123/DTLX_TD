import { useMemo } from 'react';
import { useListTrainingClasses } from '@/api/admissions';
import { LICENSE_CLASSES } from './settings-meta';

/** Hạng đang mở trong danh mục, cộng hạng đã có dữ liệu ở cài đặt này. */
export function useSettingClasses(configured: readonly string[]): string[] {
  const catalog = useListTrainingClasses({ active_only: true });
  return useMemo(() => {
    const open = (catalog.data?.data ?? []).map((c) => c.code);
    const all = [...(open.length || catalog.isPending ? open : LICENSE_CLASSES), ...configured];
    return [...new Set(all.map((c) => c.trim().toUpperCase()).filter(Boolean))];
  }, [catalog.data, catalog.isPending, configured]);
}
