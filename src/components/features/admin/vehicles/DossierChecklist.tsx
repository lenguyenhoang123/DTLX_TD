import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/shared/Field';
import { hasPermission } from '@/auth/permissions';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { getListVehiclesQueryKey, getGetVehicleQueryKey, updateVehicle } from '@/api/endpoints/vehicles/vehicles';
import type { Vehicle } from '@/api/models';
import { StatusBadge } from '@/components/features/admin/common';

// ---------- Dossier checklist ----------
// Checklist hồ sơ phương tiện theo Khoản 2 Điều 9 Nghị định 94/2025/NĐ-CP (HDSD §7.3);
// lưu map[hạng mục]bool trong compliance.dossier_checklist; BE suy ra dossier_complete.

const DEFAULT_VEHICLE_CHECKLIST_ITEMS: readonly string[] = [
  'Giấy đăng ký xe và biển số hợp lệ',
  'Giấy chứng nhận kiểm định ATKT & BVMT còn hạn',
  'Bảo hiểm trách nhiệm dân sự bắt buộc còn hạn',
  'Hệ thống phanh phụ bên ghế giáo viên bảo đảm hiệu quả',
  'Biển "TẬP LÁI" và thiết bị DAT hoạt động đúng quy chuẩn',
];

export function DossierChecklist({ vehicle }: { vehicle: Vehicle }) {
  const permissions = useAuthStore((s) => s.permissions);
  const canManage = hasPermission(permissions, 'vehicle:manage');
  const [pending, setPending] = useState(false);
  const [newItem, setNewItem] = useState('');
  const raw = vehicle.compliance?.dossier_checklist;
  const saved: Record<string, boolean> =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, boolean>) : {};
  const checklist: Record<string, boolean> = {
    ...Object.fromEntries(DEFAULT_VEHICLE_CHECKLIST_ITEMS.map((k) => [k, false])),
    ...saved,
  };
  const defaultSet = new Set<string>(DEFAULT_VEHICLE_CHECKLIST_ITEMS);
  const allChecked = Object.values(checklist).length > 0 && Object.values(checklist).every(Boolean);
  const complete = vehicle.compliance?.dossier_complete === true && allChecked;

  const save = async (next: Record<string, boolean>) => {
    if (!vehicle.id || pending) return;
    setPending(true);
    try {
      await updateVehicle(vehicle.id, { dossier_checklist: next });
      void queryClient.invalidateQueries({ queryKey: getGetVehicleQueryKey(vehicle.id) });
      void queryClient.invalidateQueries({ queryKey: getListVehiclesQueryKey() });
      toast.success('Đã cập nhật checklist hồ sơ');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold">
          Checklist điều kiện xe tập lái (Khoản 2 Điều 9 NĐ 94)
        </h3>
        {complete ? (
          <StatusBadge label="Đủ điều kiện" tone="good" />
        ) : (
          <StatusBadge label="Chưa đủ" tone="warn" />
        )}
      </div>
      <ul className="space-y-1.5">
        {Object.entries(checklist).map(([item, done]) => (
          <li key={item} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={done}
              disabled={!canManage || pending}
              onChange={(e) => void save({ ...checklist, [item]: e.target.checked })}
              className="h-4 w-4 accent-primary"
              aria-label={item}
            />
            <span className={done ? 'text-slate-500 line-through' : ''}>{item}</span>
            {canManage && !defaultSet.has(item) && (
              <button
                type="button"
                aria-label={`Xoá ${item}`}
                disabled={pending}
                onClick={() => {
                  const next = { ...checklist };
                  delete next[item];
                  void save(next);
                }}
                className="ml-auto text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </li>
        ))}
      </ul>
      {canManage && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const name = newItem.trim();
            if (!name) return;
            void save({ ...checklist, [name]: false });
            setNewItem('');
          }}
        >
          <Input
            value={newItem}
            onChange={(e) => setNewItem(e.target.value)}
            placeholder="Tên hạng mục giấy tờ..."
            className="flex-1"
            disabled={pending}
          />
          <Button type="submit" variant="outline" disabled={pending || !newItem.trim()}>
            <Plus className="h-4 w-4" /> Thêm
          </Button>
        </form>
      )}
      {!canManage && Object.keys(checklist).length > 0 && (
        <p className="text-xs text-muted-foreground">Chế độ chỉ xem — cần quyền quản lý phương tiện.</p>
      )}
    </div>
  );
}