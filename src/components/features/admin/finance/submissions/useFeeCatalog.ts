import { useMemo } from 'react';
import { useAuthStore } from '@/stores/auth';
import { useGetSetting } from '@/api/endpoints/settings/settings';

export function useFeeCatalog(enabled = true) {
  const canRead = useAuthStore(s => s.permissions.has('setting:read'));
  const q = useGetSetting('fees.schedule', { query: { enabled: enabled && canRead } });
  return useMemo(() => {
    const value = q.data?.data?.value;
    if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
    return Object.entries(value as Record<string, { name?: string; amount?: number }>)
      .map(([code, v]) => ({ code, name: v?.name ?? code, amount: v?.amount ?? 0 }))
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [q.data]);
}
