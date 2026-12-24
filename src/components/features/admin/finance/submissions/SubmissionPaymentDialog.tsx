import { receivingAccount } from './submission-display';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { getErrorMessage } from '@/utils/error';
import type { PaymentRequest } from '@/api/models';
import { PAYMENT_METHODS } from '@/components/features/admin/format';
import { ProofPicker } from '@/components/features/admin/finance/payments/ProofPicker';

export function SubmissionPaymentDialog({
  open,
  onClose,
  title,
  hint,
  showAllowOverpay,

  defaultAmount,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  hint?: string;
  showAllowOverpay?: boolean;


  defaultAmount?: number;
  onSubmit: (v: PaymentRequest, proof?: File) => Promise<void>;
}) {
  const [amount, setAmount] = useState(defaultAmount ? String(defaultAmount) : '');
  const [method, setMethod] = useState<NonNullable<PaymentRequest['payment_method']>>('CASH');
  const [account, setAccount] = useState('unknown');
  const [paidBy, setPaidBy] = useState('');
  const [reference, setReference] = useState('');
  const [paidAt, setPaidAt] = useState('');
  const [note, setNote] = useState('');
  const [allowOverpay, setAllowOverpay] = useState(false);
  const [proof, setProof] = useState<File | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [pending, setPending] = useState(false);
  const submit = async () => {
    const n = Math.round(Number(amount));
    if (!Number.isFinite(n) || n <= 0) {
      toast.error('Nhập số tiền hợp lệ (> 0)');
      return;
    }
    if (preparing) {
      toast.error('Đang xử lý tệp chứng từ, vui lòng chờ.');
      return;
    }
    setPending(true);
    try {
      await onSubmit(
        {
          amount: n,
          ...receivingAccount(method, account),
          payment_method: method,
          paid_by: paidBy || undefined,
          reference: reference || undefined,
          paid_at: paidAt || undefined,
          note: note || undefined,
          ...(showAllowOverpay && allowOverpay ? { allow_overpay: true } : {}),
        },
        proof ?? undefined,
      );
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setPending(false);
    }
  };
  return (
    <FormDialog
      pending={pending}
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={title}
      description={hint}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Số tiền (VNĐ)" required>
          <Input
            type="number"
            min={1}
            step={1}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <Field label="Phương thức">
          <Select value={method} onChange={(e) => setMethod(e.target.value as NonNullable<PaymentRequest['payment_method']>)}>
            {Object.entries(PAYMENT_METHODS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </Field>
        {method !== 'CASH' && <Field label="Tài khoản nhận">
          <Select value={account} onChange={e => setAccount(e.target.value)}>
            <option value="unknown">Chưa xác nhận</option>
            <option value="center">Tài khoản trung tâm</option>
            <option value="other">Tài khoản khác</option>
          </Select>
        </Field>}
        <Field label="Người nộp/nhận">
          <Input value={paidBy} maxLength={150} onChange={(e) => setPaidBy(e.target.value)} />
        </Field>
        <Field label="Ngày thanh toán">
          <Input type="date" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
        </Field>
        <Field label="Mã tham chiếu" hint="Mã giao dịch / số chứng từ (không được trùng trên cùng phiếu)">
          <Input value={reference} maxLength={100} onChange={(e) => setReference(e.target.value)} />
        </Field>
        <Field label="Ghi chú">
          <Input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
      {method !== 'CASH' && account === 'other' && <p role="alert" className="mt-3 text-sm text-warning">Tiền chuyển vào tài khoản không phải của trung tâm. Đề nghị nhà đầu tư chuyển vào tài khoản trung tâm để đối chiếu.</p>}
      {(
        <Field
          label="File minh chứng"
          className="mt-3"
          hint="Ảnh biên nhận / chuyển khoản (tối đa 10 MB; ảnh được thu nhỏ trước khi gửi)"
        >
          <ProofPicker
            value={proof}
            onChange={setProof}
            onBusy={setPreparing}
            disabled={pending}
          />
        </Field>
      )}
      {showAllowOverpay && (
        <label className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={allowOverpay}
            onChange={(e) => setAllowOverpay(e.target.checked)}
          />
          Cho phép thu vượt số phải thu (ghi nhận khoản thu dư để đối trừ hoặc hoàn trả sau)
        </label>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose} disabled={pending}>
          Đóng
        </Button>
        <Button variant="success" onClick={() => void submit()} loading={pending} disabled={preparing}>
          {pending ? 'Đang ghi...' : 'Ghi nhận'}
        </Button>
      </div>
    </FormDialog>
  );
}

// ============================ Phiếu nộp hồ sơ ============================
