import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { hasPermission, isEntityScopedRole } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { usePayExamFee } from '@/api/endpoints/exam-fees/exam-fees';
import type { ExamCandidateView } from '@/api/models';

export function PayFeeDialog({
  candidate,
  onClose,
}: {
  candidate: ExamCandidateView | null;
  onClose: () => void;
}) {
  const debt = (candidate?.fee_amount ?? 0) - (candidate?.fee_paid ?? 0);
  const [amount, setAmount] = useState(debt > 0 ? String(debt) : '');
  const [method, setMethod] = useState('CASH');
  const [ref, setRef] = useState('');
  const pay = usePayExamFee();
  const permissions = useAuthStore((s) => s.permissions);
  const user = useAuthStore((s) => s.user);
  // [BUG-05] Thu lệ phí cần finance:write; tài khoản scoped (INVESTOR)
  // bị BE chặn ghi thu (exam/fees.go PayFee) → ẩn luôn nút.
  const canCollectFee =
    hasPermission(permissions, 'finance:write') && !isEntityScopedRole(user?.role);

  const submit = async () => {
    if (!candidate?.id || !amount) return;
    try {
      await pay.mutateAsync({
        id: candidate.id,
        data: {
          amount: Number(amount),
          payment_method: method,
          reference: ref || undefined,
        },
      });
      toast.success('Đã ghi thu lệ phí');
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/exam-sessions'] });
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <FormDialog
      open={!!candidate}
      onOpenChange={(o) => !o && onClose()}
      pending={pay.isPending}
      title={`Thu lệ phí — ${candidate?.student_code ?? ''} ${candidate?.full_name ?? ''}`}
      className="max-w-md"
    >
      <p className="mb-3 text-sm">
        Phải thu <b>{(candidate?.fee_amount ?? 0).toLocaleString('vi-VN')}đ</b> · đã thu{' '}
        <b>{(candidate?.fee_paid ?? 0).toLocaleString('vi-VN')}đ</b> · còn{' '}
        <b className={debt > 0 ? 'text-destructive' : 'text-success'}>
          {debt.toLocaleString('vi-VN')}đ
        </b>
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Số tiền (đ)" required>
          <Input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Hình thức">
          <Select value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="CASH">Tiền mặt</option>
            <option value="TRANSFER">Chuyển khoản</option>
          </Select>
        </Field>
        <Field label="Số phiếu thu / mã giao dịch" className="col-span-2" hint="Mã này không được trùng. Hệ thống sẽ thông báo khi trùng.">
          <Input value={ref} onChange={(e) => setRef(e.target.value)} />
        </Field>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose} disabled={pay.isPending}>
          Đóng
        </Button>
        {canCollectFee && (
          <Button variant="success" onClick={submit} loading={pay.isPending} disabled={pay.isPending || !amount}>
            {pay.isPending ? 'Đang ghi...' : 'Ghi thu'}
          </Button>
        )}
      </div>
    </FormDialog>
  );
}

// ============================ Remit-to-authority dialog ==============
// A03 §6 — lệ phí sát hạch thu hộ → trung tâm nộp cơ quan quản lý
// (EXAM_FEE_REMIT/OUT). Thu hộ ≠ doanh thu; chỉ kỳ OFFICIAL_EXAM —
// quy tắc nộp lệ phí XTN chưa xác nhận (PENDING).
