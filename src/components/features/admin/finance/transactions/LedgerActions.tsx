import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FormDialog } from '@/components/shared/FormDialog';
import { Field, Input, Select } from '@/components/shared/Field';
import { adminPagePath } from '@/configs/app-routes';
import { isPageAccessibleForRole } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { ifMatchHeader } from '@/lib/if-match';
import { fetchAllFiltered } from '@/lib/fetch-all';
import { getErrorMessage } from '@/utils/error';
import { editLedgerVoucher, uploadVoucherProof, usePayVoucher, voucherProofUrl, submissionProofUrl, yardProofUrl, invoiceFileUrl } from '@/api/endpoints/finance/finance';
import { listCourses } from '@/api/endpoints/courses/courses';
import { listInvestors } from '@/api/endpoints/investors/investors';
import type { TransactionListRow } from '@/api/models';
import { PaymentFormDialog } from '../payments/PaymentFormDialog';
import { recordWithProof } from '../payments/payment-proof';
import { VOUCHER_CATEGORIES } from '../vouchers/voucher-meta';
import { ledgerEditChanges, ledgerEditDraft, ledgerEditError, ledgerEditReady } from './ledger-edit';

/** Nút nhỏ, bớt đệm để cột Thao tác nằm gọn một hàng. */
const compact = 'px-2';

export function LedgerActions({ row, onChanged, hideEdit = false }: { row: TransactionListRow; onChanged: () => void; hideEdit?: boolean }) {
  const [mode, setMode] = useState<'pay' | 'edit' | null>(null);
  const paying = useRef(false);
  const payment = usePayVoucher();
  const perms = useAuthStore((s) => s.permissions);
  const role = useAuthStore((s) => s.user?.role);
  const verb = row.direction === 'OUT' ? 'chi' : 'thu';
  const page = row.edit_page === 'practice-yard' ? 'yard-bookings' : row.edit_page === 'exam-fees' ? 'candidates' : row.edit_page;
  const id = row.id;
  if (!id) return null;
  return <>
    {row.can_settle && <Button variant="outline" size="sm" className={compact} onClick={() => setMode('pay')}>Xác nhận đã {verb}</Button>}
    {row.can_edit && !hideEdit && <Button variant="outline" size="sm" className={compact} onClick={() => setMode('edit')}>Sửa</Button>}
    {!row.can_edit && page && role && isPageAccessibleForRole(role, perms, page) && <Button variant="outline" size="sm" className={compact} asChild><Link to={adminPagePath(page)}>Trang gốc</Link></Button>}
    {mode === 'edit' && <LedgerEdit row={row} id={id} onClose={() => setMode(null)} onChanged={onChanged} />}
    {mode === 'pay' && <PaymentFormDialog open title={`Xác nhận đã ${verb}`} onClose={() => setMode(null)} showProof onSubmit={async (data, proof) => {
      if (paying.current) return;
      paying.current = true;
      try {
        await recordWithProof(proof, async (file) => (await uploadVoucherProof(id, { file })).data?.file_key,
          async (proofKey) => { await payment.mutateAsync({ id, data: { ...data, proof_key: proofKey } }); });
        toast.success(`Đã ghi nhận ${verb}`);
        onChanged();
      } finally { paying.current = false; }
    }} />}
  </>;
}

/**
 * Tải đủ danh sách cho ô chọn (không chỉ 100 dòng đầu) bằng
 * fetchAllFiltered dùng chung ở các trang khác.
 */
function useAllInvestors() {
  return useQuery({
    queryKey: ['/api/v1/investors', 'ledger-edit'],
    queryFn: ({ signal }) => fetchAllFiltered((page) => listInvestors(page, undefined, signal), Infinity),
  });
}

function useAllCourses() {
  return useQuery({
    queryKey: ['/api/v1/courses', 'ledger-edit'],
    queryFn: ({ signal }) => fetchAllFiltered((page) => listCourses(page, undefined, signal), Infinity),
  });
}

export function LedgerEdit({ row, id, onClose, onChanged }: { row: TransactionListRow; id: string; onClose: () => void; onChanged: () => void }) {
  const saving = useRef(false);
  const [initial] = useState(() => ledgerEditDraft(row));
  const [draft, setDraft] = useState(initial);
  const [reason, setReason] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const investors = useAllInvestors();
  const courses = useAllCourses();
  const match = ifMatchHeader('financial_transactions', id, row.version);
  const amount = Number(draft.amount);
  const changes = ledgerEditChanges(initial, draft);
  const valid = ledgerEditReady({ hasMatch: !!match, reason, amount, conflict, changeCount: Object.keys(changes).length });
  const set = (key: keyof typeof draft, value: string) => setDraft((previous) => ({ ...previous, [key]: value }));
  const investorRows = investors.data?.rows ?? [];
  const courseRows = courses.data?.rows ?? [];
  const save = async () => {
    if (!valid || saving.current) return;
    saving.current = true;
    setPending(true);
    setError('');
    try {
      await editLedgerVoucher(id, changes, { headers: { ...match, 'X-Change-Reason': reason.trim() } });
      toast.success('Đã cập nhật khoản thu chi');
      onChanged();
      onClose();
    } catch (err) {
      const status = (err as { response?: { status?: number }; status?: number })?.response?.status ?? (err as { status?: number })?.status;
      setConflict(status === 409);
      setError(ledgerEditError(status, getErrorMessage(err)));
    } finally { saving.current = false; setPending(false); }
  };
  return <FormDialog open onOpenChange={(open) => !open && onClose()} title="Sửa khoản thu chi" footer={<>
    {conflict && <Button variant="outline" onClick={() => { onChanged(); onClose(); }}>Tải lại</Button>}
    <Button disabled={!valid || pending} onClick={() => void save()}>Lưu thay đổi</Button>
  </>}>
    <div className="grid grid-cols-2 gap-3">
      <Field label="Danh mục"><Select aria-label="Danh mục" value={draft.category} onChange={(e) => set('category', e.target.value)}>
        {!VOUCHER_CATEGORIES[row.category] && <option value={row.category}>Khoản khác</option>}
        {Object.entries(VOUCHER_CATEGORIES).filter(([, item]) => item.dir === row.direction).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}
      </Select></Field>
      <Field label="Đối tượng"><Input aria-label="Đối tượng" value={draft.counterparty} onChange={(e) => set('counterparty', e.target.value)} /></Field>
      <Field label="Nhà đầu tư"><Select aria-label="Nhà đầu tư" value={draft.investor_id} onChange={(e) => set('investor_id', e.target.value)}><option value="">Không liên kết</option>
        {row.investor_id && !investorRows.some((item) => item.id === row.investor_id) && <option value={row.investor_id}>{row.investor_name || 'Nhà đầu tư hiện tại'}</option>}
        {investorRows.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.full_name}</option>)}
      </Select></Field>
      <Field label="Khóa học"><Select aria-label="Khóa học" value={draft.course_id} onChange={(e) => set('course_id', e.target.value)}><option value="">Không liên kết</option>
        {row.course_id && !courseRows.some((item) => item.id === row.course_id) && <option value={row.course_id}>{row.course_code || 'Khóa học hiện tại'}</option>}
        {courseRows.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}
      </Select></Field>
      <Field label="Ghi chú"><Input aria-label="Ghi chú" value={draft.description} onChange={(e) => set('description', e.target.value)} /></Field>
      <Field label="Số tiền"><Input aria-label="Số tiền" type="number" min={1} step={1} value={draft.amount} onChange={(e) => set('amount', e.target.value)} /></Field>
      <Field label="Lý do sửa"><Input aria-label="Lý do sửa" required value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
    </div>
    {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
  </FormDialog>;
}

export function LedgerProof({ row }: { row: TransactionListRow }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const details = row.details;
  const payments = Array.isArray(details?.payments) ? details.payments as { proof_key?: string }[] : [];
  const keys = [...new Set([details?.proof_key, details?.file_key, ...payments.map((entry) => entry.proof_key)].filter((key): key is string => typeof key === 'string' && !!key))];
  const download = async (key: string) => {
    if (!row.id || pending) return;
    setPending(true);
    try {
      let data;
      if (row.tx_type === 'PRACTICE_FEE' && row.ref_id) {
        data = await yardProofUrl(row.ref_id, { key });
      } else if (row.tx_type === 'VEHICLE_INVOICE' && key === details?.file_key) {
        data = await invoiceFileUrl(row.id);
      } else if (row.tx_type === 'SUBMISSION') {
        data = await submissionProofUrl(row.id, { key });
      } else {
        data = await voucherProofUrl(row.id, { key });
      }
      if (!data.data?.url) throw new Error('Không mở được chứng từ.');
      window.open(data.data.url, '_blank', 'noopener');
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setPending(false); }
  };
  return <>
    <Button variant="outline" size="sm" className={compact} aria-label="Xem chứng từ" onClick={() => setOpen(true)}>Xem</Button>
    {open && <FormDialog open onOpenChange={setOpen} title="Chứng từ giao dịch">
      {keys.length ? keys.map((key, index) => <Button key={key} variant="outline" disabled={pending} onClick={() => void download(key)}>Mở chứng từ {index + 1}</Button>) : <p>Không tìm thấy tệp chứng từ.</p>}
    </FormDialog>}
  </>;
}
