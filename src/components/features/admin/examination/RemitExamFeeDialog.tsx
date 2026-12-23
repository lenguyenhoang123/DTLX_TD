import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useRemitExamFee } from '@/api/endpoints/finance/finance';
import type { ExamFeeRemitView, ExamSession } from '@/api/models';

export function RemitExamFeeDialog({
  session,
  collected,
  onClose,
  onDone,
}: {
  session: ExamSession | null;
  collected: number;
  onClose: () => void;
  onDone: (v: ExamFeeRemitView) => void;
}) {
  const [amount, setAmount] = useState('');
  const [receiver, setReceiver] = useState('');
  const [method, setMethod] = useState('TRANSFER');
  const [ref, setRef] = useState('');
  const [note, setNote] = useState('');
  const remit = useRemitExamFee();

  const submit = async () => {
    if (!session?.id || !amount || !receiver) return;
    try {
      const out = await remit.mutateAsync({
        data: {
          session_id: session.id,
          amount: Number(amount),
          receiver,
          payment_method: method as 'TRANSFER',
          reference: ref || undefined,
          note: note || undefined,
        },
      });
      toast.success('Đã ghi nộp lệ phí cho cơ quan');
      if (out.data) onDone(out.data);
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance'] });
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <FormDialog
      open={!!session}
      onOpenChange={(o) => !o && onClose()}
      title={`Nộp lệ phí cơ quan — ${session?.code ?? ''}`}
      description="Khoản TT đã thu hộ của kỳ nộp cho cơ quan quản lý — KHÔNG phải chi vận hành; tổng nộp không vượt đã thu hộ."
      className="max-w-md"
    >
      <p className="mb-3 text-sm">
        Kỳ đã thu hộ <b>{collected.toLocaleString('vi-VN')}đ</b>
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Số tiền nộp (đ)" required>
          <Input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Cơ quan nhận" required hint="Sở GTVT / Tổng cục Đường bộ…">
          <Input value={receiver} onChange={(e) => setReceiver(e.target.value)} />
        </Field>
        <Field label="Hình thức">
          <Select value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="TRANSFER">Chuyển khoản</option>
            <option value="CASH">Tiền mặt</option>
          </Select>
        </Field>
        <Field label="Số chứng từ" hint="Mã này không được trùng. Hệ thống sẽ thông báo khi trùng.">
          <Input value={ref} onChange={(e) => setRef(e.target.value)} />
        </Field>
        <Field label="Ghi chú" className="col-span-2">
          <Input value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          Đóng
        </Button>
        <Button onClick={() => void submit()} disabled={remit.isPending || !amount || !receiver}>
          {remit.isPending ? 'Đang ghi...' : 'Ghi nộp cơ quan'}
        </Button>
      </div>
    </FormDialog>
  );
}

// ============================ Session detail ==========================
