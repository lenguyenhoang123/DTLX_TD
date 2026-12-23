import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { hasPermission } from '@/auth/permissions';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { getListVehiclesQueryKey, getGetVehicleQueryKey, moveInspectionStep } from '@/api/endpoints/vehicles/vehicles';
import type { InspectionTransitionRequest, Vehicle } from '@/api/models';
import { cn } from '@/lib/utils';

import { INSPECTION_STEPS, inspectionStepLabel } from './vehicle-meta';

export function InspectionPanel({ vehicle }: { vehicle: Vehicle }) {
  const canInspect = hasPermission(
    useAuthStore((s) => s.permissions),
    'vehicle:inspect',
  );
  const [step, setStep] = useState<number | ''>('');
  const [note, setNote] = useState('');
  const [pending, setPending] = useState(false);
  const current = vehicle.inspection_step ?? 0;

  const submit = async () => {
    if (step === '' || !vehicle.id || pending) return;
    setPending(true);
    try {
      const data: InspectionTransitionRequest = { step, ...(note ? { note } : {}) };
      await moveInspectionStep(vehicle.id, data);
      void queryClient.invalidateQueries({ queryKey: getGetVehicleQueryKey(vehicle.id) });
      void queryClient.invalidateQueries({ queryKey: getListVehiclesQueryKey() });
      toast.success(
        `Đã chuyển bước xét xe: ${inspectionStepLabel(current)} → ${inspectionStepLabel(step)}`,
      );
      setStep('');
      setNote('');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1">
        {INSPECTION_STEPS.map((s, i) => (
          <div key={s.value} className="flex flex-1 items-center gap-1">
            <div
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold',
                s.value < current
                  ? 'border-primary bg-primary text-white'
                  : s.value === current
                    ? 'border-primary bg-primary text-white'
                    : 'border-slate-300 bg-white text-slate-400',
              )}
            >
              {s.value}
            </div>
            {i < INSPECTION_STEPS.length - 1 && (
              <div
                className={cn(
                  'h-0.5 flex-1',
                  s.value < current ? 'bg-primary' : 'bg-slate-200',
                )}
              />
            )}
          </div>
        ))}
      </div>
      <p className="text-sm">
        Trạng thái hiện tại: <strong>{inspectionStepLabel(current)}</strong>
      </p>
      {canInspect ? (
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Chuyển đến trạng thái" className="w-full sm:w-64">
            <Select
              value={step === '' ? '' : String(step)}
              onChange={(e) => setStep(e.target.value === '' ? '' : Number(e.target.value))}
              disabled={pending}
            >
              <option value="">-- Chọn trạng thái --</option>
              {INSPECTION_STEPS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.value} — {s.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Ghi chú (tối đa 500 ký tự)" className="min-w-56 flex-1">
            <Input
              value={note}
              maxLength={500}
              onChange={(e) => setNote(e.target.value)}
              disabled={pending}
            />
          </Field>
          <Button onClick={() => void submit()} disabled={pending || step === ''}>
            {pending ? 'Đang chuyển...' : 'Chuyển bước'}
          </Button>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          Chỉ bộ phận Kỹ thuật hoặc Ban Giám đốc mới có quyền chuyển bước xét xe.
        </p>
      )}
    </div>
  );
}
