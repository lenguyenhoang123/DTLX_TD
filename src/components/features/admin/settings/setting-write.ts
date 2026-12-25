import { getSetting } from '@/api/endpoints/settings/settings';
import type { SettingKey } from '@/api/models/settingKey';
import { toApiError } from '@/lib/api-error';
import { notifyVersionConflict } from '@/lib/version-conflict';

/** Khi chưa có If-Match, chỉ cho lưu nếu máy chủ vẫn trả 404. */
export async function canCreateSetting(settingKey: SettingKey, entityLabel: string): Promise<boolean> {
  try {
    const response = await getSetting(settingKey);
    notifyVersionConflict({ entityType: 'settings', entityId: response.data?.id, entityLabel, settingKey });
    return false;
  } catch (error) {
    if (toApiError(error).status === 404) return true;
    throw error;
  }
}
