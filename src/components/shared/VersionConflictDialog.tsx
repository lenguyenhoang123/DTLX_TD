import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FormDialog } from '@/components/shared/FormDialog';
import {
  getGetSettingQueryKey,
  getListRecordAuditLogsQueryKey,
  getSetting,
  useListRecordAuditLogs,
} from '@/api/endpoints/settings/settings';
import { entryActor, entryTime } from '@/lib/audit-timeline';
import { fmtDateTime } from '@/components/features/admin/format';
import { queryClient } from '@/lib/query-client';
import { toApiError } from '@/lib/api-error';
import { getErrorMessage } from '@/utils/error';
import {
  VERSION_CONFLICT_MESSAGE,
  dismissVersionConflict,
  notifyVersionConflictReload,
  useVersionConflict,
  type VersionConflictInfo,
} from '@/lib/version-conflict';

type RecordType = Parameters<typeof useListRecordAuditLogs>[0];
const RECORD_TYPES = new Set<RecordType>([
  'students', 'enrollments', 'instructors', 'vehicles', 'courses', 'investors',
  'exam_sessions', 'financial_transactions', 'settings', 'org_units',
  'org_unit_members', 'resolutions', 'governance_tasks', 'rule_versions',
]);

function isRecordType(entityType?: string): entityType is RecordType {
  return RECORD_TYPES.has(entityType as RecordType);
}

/** Ai vừa sửa, lúc nào. Người không có quyền xem lịch sử thì không hiện dòng này. */
function LastEditor({ entityType, entityId, conflictId }: {
  entityType: RecordType; entityId: string; conflictId: number;
}) {
  const params = { page: 1, per_page: 10 };
  const history = useListRecordAuditLogs(entityType, entityId, params, {
    query: {
      queryKey: [...getListRecordAuditLogsQueryKey(entityType, entityId, params), conflictId],
      retry: false,
      gcTime: 0,
    },
  });
  const last = history.isFetchedAfterMount && !history.isFetching && history.isSuccess
    ? history.data?.data?.find((row) => row.entity_type === entityType && row.entity_id === entityId)
    : undefined;
  const actor = entryActor(last);
  if (!actor) return null;
  return (
    <p className="mt-2 text-sm">
      Người sửa gần nhất: <b>{actor}</b>, lúc {fmtDateTime(entryTime(last))}.
    </p>
  );
}

function containsRecord(value: unknown, id: string): boolean {
  if (!value || typeof value !== 'object') return false;
  if ('id' in value && value.id === id) return true;
  return Object.values(value).some((item) => containsRecord(item, id));
}

/** Tải dữ liệu mới; ném lỗi khi chưa lấy được bản mới của bản ghi bị trùng. */
async function reloadConflict({ entityId, settingKey }: VersionConflictInfo) {
  // Mục Cài đặt đang mở ở chế độ tạo mới chưa bật query chi tiết nên phải tự tải.
  const setting = settingKey ? await getSetting(settingKey) : undefined;
  const active = queryClient.getQueryCache().findAll({ type: 'active' });
  const related = entityId ? active.filter((query) => containsRecord(query.state.data, entityId)) : [];
  await queryClient.invalidateQueries();
  if (settingKey && setting) {
    const queryKey = getGetSettingQueryKey(settingKey);
    await queryClient.cancelQueries({ queryKey, exact: true });
    queryClient.setQueryData(queryKey, setting);
    return;
  }
  // Chỉ xét query chứa bản ghi; API khác bị từ chối quyền không tính là lỗi.
  for (const query of related.length ? related : active) {
    if (query.state.fetchStatus === 'paused') throw new Error('Không thể kết nối đến máy chủ.');
    const status = query.state.error ? toApiError(query.state.error).status : undefined;
    if (query.state.error && status !== 403 && status !== 404) throw query.state.error;
  }
}

/**
 * Thông báo 409 VERSION_CONFLICT (dữ liệu đã bị người khác sửa) kèm nút
 * Tải lại làm mới dữ liệu đang xem. Gắn ở gốc ứng dụng; không dùng chung
 * với 409 CONFLICT cũ (trùng mã, trùng CCCD…).
 */
export function VersionConflictDialog() {
  const conflict = useVersionConflict();
  const [pending, setPending] = useState(false);
  const reload = async () => {
    const current = conflict;
    if (!current || pending) return;
    setPending(true);
    try {
      await reloadConflict(current);
      // React Query báo dữ liệu mới cho màn hình ở nhịp kế tiếp; chờ nhịp đó để
      // biểu mẫu nhận đúng version vừa tải.
      await new Promise((resolve) => setTimeout(resolve, 0));
      notifyVersionConflictReload(current.entityType, current.entityId, current.settingKey);
      dismissVersionConflict(current.id);
      toast.info('Đã tải dữ liệu mới. Kiểm tra lại rồi sửa tiếp.');
    } catch (error) {
      toast.error(`Không tải được dữ liệu mới: ${getErrorMessage(error)}`);
    } finally {
      setPending(false);
    }
  };
  return (
    <FormDialog
      open={Boolean(conflict)}
      pending={pending}
      onOpenChange={(open) => {
        if (!open && conflict) dismissVersionConflict(conflict.id);
      }}
      title="Dữ liệu đã thay đổi"
      className="z-[70] max-w-md"
      overlayClassName="z-[60]"
      footer={
        <>
          <Button variant="outline" disabled={pending} onClick={() => conflict && dismissVersionConflict(conflict.id)}>
            Đóng
          </Button>
          <Button loading={pending} onClick={() => void reload()}>
            Tải lại
          </Button>
        </>
      }
    >
      <p className="text-sm">{conflict?.message ?? VERSION_CONFLICT_MESSAGE}</p>
      {conflict?.entityId && isRecordType(conflict.entityType) && (
        <LastEditor key={conflict.id} conflictId={conflict.id} entityType={conflict.entityType} entityId={conflict.entityId} />
      )}
      {conflict?.entityLabel && (
        <p className="mt-2 text-sm text-muted-foreground">
          Bản ghi: <b>{conflict.entityLabel}</b>
        </p>
      )}
    </FormDialog>
  );
}
