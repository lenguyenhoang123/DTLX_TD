import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/premium-controls';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { FinanceRejectionDialog } from '../FinanceRejectionDialog';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { useServerList } from '@/hooks/use-server-list';
import { useDeepLinkParam } from '@/hooks/use-deep-link';
import { hasPermission } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { queryClient } from '@/lib/query-client';
import { getErrorMessage } from '@/utils/error';
import { StatusBadge } from '@/components/features/admin/common';
import { fmtDate, fmtDateTime, fmtMoney, PAYMENT_METHODS } from '@/components/features/admin/format';
import { PaymentFormDialog } from '@/components/features/admin/finance/payments/PaymentFormDialog';
import { ProofPicker } from '@/components/features/admin/finance/payments/ProofPicker';
import { recordWithProof } from '@/components/features/admin/finance/payments/payment-proof';
import { ALLOWED_DOC_EXT, validateAndPrepareDocumentFile } from '@/components/features/admin/upload';
import { RecordHistoryTab } from '@/components/features/admin/operations/audit/RecordHistoryTab';
import { uploadVoucherProof, useApprovalPreview, useApproveVoucher, useAttachVoucherPaymentProof, useCreateVoucher, useListVouchers, usePayVoucher, useRejectVoucher, voucherProofUrl } from '@/api/endpoints/finance/finance';
import type { ListVouchers200DataItem as VoucherView, ListVouchersParams } from '@/api/models';
type ListVouchersDirection = NonNullable<ListVouchersParams['direction']>;
type CreateVoucherRequestPaymentMethod = string;
import { VOUCHER_CATEGORIES, VOUCHER_FORM_NOTE, VOUCHER_STATUS, voucherCategoryLabel, voucherCreateBody } from '@/components/features/admin/finance/vouchers/voucher-meta';
import { useAllCourses, useAllInvestors } from '@/components/features/admin/finance/vouchers/voucher-lookups';
import { approverRuleText, pendingRuleText } from '@/components/features/admin/finance/approval-rule';
import { TIER_APPROVE_LABEL } from '@/components/features/admin/finance/invoices/invoice-meta';

const TIER_BADGE: Record<string, string> = {
  DIRECTOR: 'Chờ GĐ duyệt',
  PRINCIPAL: 'Chờ Hiệu trưởng duyệt',
  OWNER: 'Cần CSH duyệt',
};

const TIER_NAME: Record<string, string> = {
  DIRECTOR: 'Giám đốc Trung tâm',
  PRINCIPAL: 'Hiệu trưởng',
  OWNER: 'Chủ sở hữu',
};

type VoucherTab = 'create' | 'approval';

export function VouchersPage({ approvalOnly = false }: { approvalOnly?: boolean }) {
  const perms = useAuthStore((s) => s.permissions);
  const canWrite = hasPermission(perms, 'finance:write');
  // C-42: Duyệt chi là một tab cho mọi vai trò xem được; ai vào thẳng
  // Duyệt chi (approvalOnly) thì giữ tab đó làm mặc định.
  const [tab, setTab] = useState<VoucherTab>(approvalOnly ? 'approval' : 'create');

  const list = useServerList<{
    direction?: ListVouchersDirection;
    category?: string;
    status?: string;
    from?: string;
    to?: string;
  }>({ perPage: 10, sort: 'created_at', order: 'desc' });

  const approvalMode = tab === 'approval';
  const q = useListVouchers(
    approvalMode ? { ...list.params, direction: 'OUT', for_approval: true } : list.params,
  );
  // C-43: hai ngưỡng duyệt đọc từ cấu hình hạn mức, cùng cách Sổ thu chi.
  const preview = useApprovalPreview(
    { amount: '1' },
    { query: { enabled: approvalMode, retry: false } },
  );
  const approvalHint = [pendingRuleText(preview.data?.data), approverRuleText(preview.data?.data)].filter(Boolean).join(' ');

  const create = useCreateVoucher();
  const approve = useApproveVoucher();
  const reject = useRejectVoucher();
  const pay = usePayVoucher();
  const attach = useAttachVoucherPaymentProof();

  const [openNew, setOpenNew] = useState(false);
  const [paying, setPaying] = useState<VoucherView | null>(null);
  const [rejecting, setRejecting] = useState<VoucherView | null>(null);
  const [historyFor, setHistoryFor] = useState<VoucherView | null>(null);

  const [dir, setDir] = useState<'OUT' | 'IN'>('OUT');
  const [cat, setCat] = useState('UTILITIES');
  const [vNo, setVNo] = useState('');
  const [vDate, setVDate] = useState('');
  const [counterparty, setCounterparty] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<CreateVoucherRequestPaymentMethod>('TRANSFER');
  const [paidBy, setPaidBy] = useState('');
  const [desc, setDesc] = useState('');
  const [collected, setCollected] = useState(true);
  const [investorId, setInvestorId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [payNow, setPayNow] = useState(false);
  const [proof, setProof] = useState<File | null>(null);
  const [proofBusy, setProofBusy] = useState(false);

  const canInvestorRead = hasPermission(perms, 'investor:read');
  const canCourseRead = hasPermission(perms, 'course:read');
  // Liên kết sang các trang lập khoản khác, chỉ hiện khi có quyền đọc.
  const feeLinks = [
    hasPermission(perms, 'finance:read') ? { to: '/payroll', label: 'Lương' } : null,
    hasPermission(perms, 'exam:read') ? { to: '/candidates', label: 'Lệ phí thi' } : null,
    hasPermission(perms, 'submission:read') ? { to: '/submissions', label: 'Phiếu nộp hồ sơ' } : null,
  ].filter((link): link is { to: string; label: string } => link !== null);
  // Tải hết trang khi mở form, chỉ khi vai trò được đọc danh mục tương ứng.
  const investors = useAllInvestors(openNew && canInvestorRead).data?.data ?? [];
  const courses = useAllCourses(openNew && canCourseRead).data?.data ?? [];

  useDeepLinkParam('approval_status', (value) => {
    setTab('approval');
    if (value === 'PENDING') list.setFilter('status', 'PENDING');
  });

  useDeepLinkParam('new', (direction) => {
    if (!canWrite || (direction !== 'IN' && direction !== 'OUT')) return;
    setTab('create');
    setDir(direction);
    setCat(direction === 'OUT' ? 'UTILITIES' : 'OTHER_INCOME');
    setProof(null);
    setOpenNew(true);
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance/vouchers'] });
    void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance/transactions'] });
    void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance/budgets'] });
    void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance/period-report'] });
  };

  // CN-G03 §10 — hành động được phép đọc từ can_approve/can_reject/
  // can_pay của BE (thẩm quyền tầng + SoD đã enforce server-side).

  const columns: ServerColumn<VoucherView>[] = [
    {
      id: 'date',
      header: approvalMode ? 'Ngày' : 'Thời gian',
      sortKey: 'created_at',
      cell: (r) => <span className="whitespace-nowrap">{r.voucher_date ? fmtDate(r.voucher_date) : fmtDateTime(r.created_at)}</span>,
    },
    {
      id: 'dir',
      header: 'Loại phiếu',
      cell: (r) =>
        r.direction === 'IN' ? (
          <StatusBadge label="Phiếu thu" tone="good" />
        ) : (
          <StatusBadge label="Phiếu chi" tone="warn" />
        ),
    },
    {
      id: 'cat',
      header: approvalMode ? 'Khoản chi' : 'Danh mục',
      cell: (r) => voucherCategoryLabel(r.category),
    },
    {
      id: 'desc',
      header: approvalMode ? 'Đối tượng, ghi chú' : 'Số CT / Nội dung',
      cell: (r) => (
        <div>
          {r.voucher_no && <p className="text-xs font-semibold">{r.voucher_no}</p>}
          <p className="text-sm">{r.description || '—'}</p>
          {r.counterparty && <p className="text-xs text-muted-foreground">{r.counterparty}</p>}
          {(r.investor_name || r.course_code) && (
            <p className="text-xs text-muted-foreground">
              {[r.investor_name, r.course_code].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
      ),
    },
    {
      id: 'amt',
      header: 'Số tiền',
      sortKey: 'amount',
      cell: (r) => <span className="whitespace-nowrap font-semibold">{fmtMoney(r.amount)}</span>,
    },
    {
      id: 'paid',
      header: 'Thực thu/chi',
      cell: (r) => <span className="whitespace-nowrap">{fmtMoney(r.paid_amount)}</span>,
    },
    {
      id: 'status',
      header: approvalMode ? 'Tình trạng' : 'Trạng thái',
      cell: (r) => {
        const isFullyDisbursed =
          r.direction === 'OUT' &&
          r.approval_status === 'APPROVED' &&
          r.amount > 0 &&
          r.paid_amount >= r.amount;
        const isPartialDisbursed =
          r.direction === 'OUT' &&
          r.approval_status === 'APPROVED' &&
          r.paid_amount > 0 &&
          r.paid_amount < r.amount;
        const st = isFullyDisbursed
          ? { label: 'Đã thực chi', tone: 'good' as const }
          : isPartialDisbursed
            ? { label: 'Chi một phần', tone: 'warn' as const }
            : VOUCHER_STATUS[r.approval_status ?? ''] ?? {
                label: r.approval_status ?? '—',
                tone: 'muted' as const,
              };
        return (
          <div className="flex flex-col items-start gap-1">
            <StatusBadge label={st.label} tone={st.tone} />
            {!approvalMode && r.approval_status === 'PENDING' && r.required_tier && (
              <StatusBadge
                label={TIER_BADGE[r.required_tier] ?? 'Chờ duyệt'}
                tone={
                  r.required_tier === 'OWNER'
                    ? 'bad'
                    : 'warn'
                }
              />
            )}
            <VoucherDecisionNote row={r} />
          </div>
        );
      },
    },
    {
      id: 'act',
      header: 'Thao tác',
      cell: (r) => (
        <div className="flex flex-wrap gap-1.5">
          {r.can_approve && (
            <Button
              variant="outline"
              size="sm"
              disabled={approve.isPending}
              onClick={() =>
                approve.mutate({ id: r.id }, {
                  onSuccess: () => {
                    toast.success('Đã phê duyệt phiếu chi');
                    invalidate();
                  },
                  onError: (e) => toast.error(getErrorMessage(e)),
                })
              }
            >
              <Check size={14} /> {TIER_APPROVE_LABEL[r.required_tier ?? ''] ?? 'Duyệt'}
            </Button>
          )}
          {r.can_reject && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setRejecting(r);
              }}
            >
              <X size={14} /> Không duyệt
            </Button>
          )}
          {!approvalMode && r.can_pay && (
            <Button variant="outline" size="sm" onClick={() => setPaying(r)}>
              Thực chi
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => setHistoryFor(r)}>
            Lịch sử
          </Button>
        </div>
      ),
    },
  ];

  const approvalColumns: ServerColumn<VoucherView>[] = [
    ...columns.filter(c=>['date','cat','desc','amt'].includes(c.id)),
    {id:'tier',header:'Cấp duyệt',cell:r=>r.required_tier ? (TIER_NAME[r.required_tier]??'—') : '—'},
    ...columns.filter(c=>['status','act'].includes(c.id)),
  ];

  const onCreate = async () => {
    const n = Math.round(Number(amount));
    if (!Number.isFinite(n) || n <= 0) {
      toast.error('Nhập số tiền hợp lệ (> 0)');
      return;
    }
    if (!desc.trim()) {
      toast.error('Nhập nội dung chứng từ');
      return;
    }
    if (proofBusy) {
      toast.error('Đang xử lý tệp chứng từ, vui lòng chờ.');
      return;
    }
    try {
      const created = await create.mutateAsync({ data: voucherCreateBody({
        direction: dir,
        category: cat,
        voucherNo: vNo,
        voucherDate: vDate,
        counterparty,
        amount: n,
        paymentMethod: method,
        paidBy,
        description: desc,
        investorId,
        courseId,
        collected,
        payImmediately: payNow,
      }) });
      const voucher = created.data;
      const paymentCount = (
        (voucher?.details as { payments?: unknown[] } | undefined)?.payments ?? []
      ).length;
      if (proof && voucher?.id) {
        // Có ảnh: đính vào dòng thanh toán vừa tạo (index 0). Phiếu chưa
        // có payment (chờ duyệt) thì để trống, đính sau ở Lịch sử.
        if (paymentCount === 0) {
          toast.warning('Đã lưu phiếu; ảnh chưa được đính vì phiếu chưa ghi nhận thanh toán. Hãy chọn lại ảnh khi ghi thực chi.');
        } else {
          try {
            await recordWithProof(
              proof,
              async (file) => (await uploadVoucherProof(voucher.id, { file })).data?.file_key,
              async (proofKey) => {
                if (!proofKey) throw new Error('Không nhận được mã tệp chứng từ.');
                await attach.mutateAsync({ id: voucher.id, index: 0, data: { proof_key: proofKey } });
              },
            );
            toast.success('Đã lưu phiếu và đính ảnh chứng từ');
          } catch {
            toast.error('Đã lưu phiếu nhưng chưa đính được ảnh; mở Lịch sử để thêm.');
          }
        }
      } else {
        toast.success(dir === 'IN' ? 'Đã ghi nhận phiếu thu' : 'Đã tạo phiếu chi vận hành');
      }
      setOpenNew(false);
      setAmount('');
      setDesc('');
      setVNo('');
      setCounterparty('');
      setInvestorId('');
      setCourseId('');
      setCollected(true);
      setProof(null);
      invalidate();
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };

  return (
    <section className="space-y-4">
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">{approvalMode ? 'Duyệt chi' : 'Thu – chi vận hành'}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {approvalMode ? 'Xem khoản chi và phê duyệt theo thẩm quyền. Kế toán chỉ thực chi sau khi được duyệt.' : 'Quản lý các khoản thu, chi vận hành trung tâm theo quy trình phê duyệt hạn mức.'}
          </p>
        </div>
        {!approvalMode && canWrite && (
          <Button
            onClick={() => {
              setDir('OUT');
              setCat('UTILITIES');
              setInvestorId('');
              setCourseId('');
              setCollected(true);
              setProof(null); setOpenNew(true);
            }}
          >
            <Plus size={16} /> Lập phiếu thu / chi
          </Button>
        )}
      </header>

      <Tabs
        label="Chế độ phiếu"
        value={tab}
        onChange={(next) => {
          setTab(next);
          list.resetFilters();
        }}
        items={[
          { value: 'create', label: 'Lập phiếu' },
          { value: 'approval', label: 'Duyệt chi' },
        ]}
      />

      {approvalMode && approvalHint && (
        <p className="text-sm text-muted-foreground">
          {approvalHint}
        </p>
      )}

      <ServerTable
        data={q.data?.data}
        meta={q.data?.meta}
        columns={approvalMode ? approvalColumns : columns}
        rowKey={(r) => r.id}
        isPending={q.isPending}
        isError={q.isError}
        error={q.error}
        onRetry={() => void q.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        searchPlaceholder="Tìm số chứng từ, nội dung, đối tác..."
        toolbar={
          <>
            {!approvalMode && <Select
              value={list.filters.direction ?? ''}
              onChange={(e) => list.setFilter('direction', (e.target.value || undefined) as ListVouchersDirection | undefined)}
            >
              <option value="">Thu + Chi</option>
              <option value="OUT">Phiếu chi vận hành</option>
              <option value="IN">Phiếu thu khác</option>
            </Select>}
            <Select
              value={list.filters.category ?? ''}
              onChange={(e) => list.setFilter('category', e.target.value || undefined)}
            >
              <option value="">Mọi danh mục</option>
              {Object.entries(VOUCHER_CATEGORIES).map(([k, m]) => (
                <option key={k} value={k}>
                  {m.label}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.status ?? ''}
              onChange={(e) => list.setFilter('status', e.target.value || undefined)}
            >
              <option value="">Mọi trạng thái</option>
              <option value="PENDING">Chờ duyệt</option>
              <option value="APPROVED">Đã duyệt</option>
              <option value="PAID">Đã thu</option>
              <option value="REJECTED">Không duyệt</option>
            </Select>
          </>
        }
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        onPage={list.setPage}
        perPage={list.perPage}
        onPerPage={list.setPageSize}
      />

      <FormDialog
        open={openNew}
        onOpenChange={setOpenNew}
        title="Lập phiếu thu / chi vận hành"
        description="Khoản chi vượt hạn mức tự duyệt sẽ chuyển sang trạng thái Chờ duyệt theo phân cấp Giám đốc / Chủ sở hữu."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Loại phiếu" required>
            <Select
              value={dir}
              onChange={(e) => {
                const next = e.target.value as 'IN' | 'OUT';
                setDir(next);
                setCat(next === 'IN' ? 'SENSOR_YARD' : 'UTILITIES');
              }}
            >
              <option value="OUT">Phiếu chi vận hành</option>
              <option value="IN">Phiếu thu hoạt động khác</option>
            </Select>
          </Field>
          <Field label="Danh mục" required>
            <Select value={cat} onChange={(e) => setCat(e.target.value)}>
              {Object.entries(VOUCHER_CATEGORIES)
                .filter(([, m]) => m.dir === dir)
                .map(([k, m]) => (
                  <option key={k} value={k}>
                    {m.label}
                  </option>
                ))}
            </Select>
          </Field>
          <p className="text-xs text-muted-foreground sm:col-span-2">
            {VOUCHER_FORM_NOTE}
            {feeLinks.length > 0 && (
              <>
                :{' '}
                {feeLinks.map((link, i) => (
                  <span key={link.to}>
                    {i > 0 && ' · '}
                    <Link className="underline" to={link.to}>
                      {link.label}
                    </Link>
                  </span>
                ))}
              </>
            )}
            .
          </p>
          <Field label="Số chứng từ / hóa đơn">
            <Input value={vNo} onChange={(e) => setVNo(e.target.value)} placeholder="VD: PC-2026-01" />
          </Field>
          <Field label="Ngày chứng từ">
            <Input type="date" value={vDate} onChange={(e) => setVDate(e.target.value)} />
          </Field>
          <Field label="Nhà đầu tư">
            <Select value={investorId} onChange={(e) => setInvestorId(e.target.value)}>
              <option value="">—</option>
              {investors.map((inv) =>
                inv.id ? (
                  <option key={inv.id} value={inv.id}>
                    {inv.full_name || inv.code || 'Nhà đầu tư'}
                  </option>
                ) : null,
              )}
            </Select>
          </Field>
          <Field label="Khoá">
            <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
              <option value="">—</option>
              {courses.map((course) =>
                course.id ? (
                  <option key={course.id} value={course.id}>
                    {[course.code, course.name].filter(Boolean).join(' · ') || 'Khoá học'}
                  </option>
                ) : null,
              )}
            </Select>
          </Field>
          <Field label="Số tiền (VNĐ)" required>
            <Input
              type="number"
              min={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="VD: 5000000"
            />
            {dir === 'OUT' && <ApprovalTierHint amount={amount} />}
          </Field>
          {dir === 'IN' && (
            <Field label="Trạng thái">
              <Select
                value={collected ? '1' : '0'}
                onChange={(e) => setCollected(e.target.value === '1')}
              >
                <option value="1">Đã thu</option>
                <option value="0">Chưa thu</option>
              </Select>
            </Field>
          )}
          <Field label="Phương thức">
            <Select value={method} onChange={(e) => setMethod(e.target.value as CreateVoucherRequestPaymentMethod)}>
              {Object.entries(PAYMENT_METHODS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Đối tượng khác">
            <Input
              value={counterparty}
              onChange={(e) => setCounterparty(e.target.value)}
              placeholder="Người nộp, nhà cung cấp…"
            />
          </Field>
          <Field label="Người thực hiện">
            <Input value={paidBy} onChange={(e) => setPaidBy(e.target.value)} />
          </Field>
          <Field label="Ghi chú / nội dung" required className="sm:col-span-2">
            <Input
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Mô tả rõ nội dung thu/chi..."
            />
          </Field>
          {dir === 'OUT' && (
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input
                type="checkbox"
                checked={payNow}
                onChange={(e) => setPayNow(e.target.checked)}
              />
              Ghi nhận đã thực chi ngay nếu nằm trong hạn mức tự duyệt
            </label>
          )}
          {(dir === 'IN' || payNow) && (
            <Field
              label="Ảnh chứng từ"
              className="sm:col-span-2"
              hint="Tối đa 10 MB; ảnh được thu nhỏ trước khi gửi. Ảnh được đính sau khi lập phiếu."
            >
              <ProofPicker
                value={proof}
                onChange={setProof}
                onBusy={setProofBusy}
                disabled={create.isPending}
              />
            </Field>
          )}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setOpenNew(false)}>
            Huỷ
          </Button>
          <Button onClick={() => void onCreate()} disabled={create.isPending || proofBusy}>
            {create.isPending ? 'Đang lưu...' : 'Lưu chứng từ'}
          </Button>
        </div>
      </FormDialog>

      <PaymentFormDialog
        key={paying?.id ?? 'none'}
        open={!!paying}
        onClose={() => setPaying(null)}
        title={`Ghi nhận thực chi — ${paying?.voucher_no || paying?.description || ''}`}
        hint={paying ? `Còn phải chi: ${fmtMoney(paying.outstanding)}` : undefined}
        showProof
        onSubmit={async (v, proof) => {
          if (!paying) return;
          const id = paying.id;
          // Hai bước: tải chứng từ lấy file_key → đính vào entry.
          // Tải lỗi thì ném ra, KHÔNG ghi nhận thực chi.
          await recordWithProof(
            proof,
            async (file) => (await uploadVoucherProof(id, { file })).data?.file_key,
            async (proofKey) => {
              await pay.mutateAsync({ id, data: { ...v, proof_key: proofKey } });
            },
          );
          toast.success('Đã ghi nhận thực chi');
          invalidate();
        }}
      />

      {rejecting && (
        <FinanceRejectionDialog
          title="Không duyệt phiếu chi"
          pending={reject.isPending}
          onClose={() => setRejecting(null)}
          onReject={async (reason) => {
            await reject.mutateAsync({ id: rejecting.id, data: { reason } });
            toast.success('Đã ghi nhận không duyệt phiếu chi');
            setRejecting(null);
            invalidate();
          }}
        />
      )}

      <FormDialog
        open={!!historyFor}
        onOpenChange={(o) => !o && setHistoryFor(null)}
        title={`Lịch sử thay đổi — ${historyFor?.voucher_no || historyFor?.description || ''}`}
      >
        <div className="space-y-4">
          {historyFor && (
            <VoucherPaymentHistory key={historyFor.id} voucher={historyFor} />
          )}
          <RecordHistoryTab
            entityType="financial_transactions"
            entityId={historyFor?.id}
            enabled={!!historyFor}
          />
        </div>
      </FormDialog>
    </section>
  );
}

/** C-44: tên người duyệt / từ chối dưới trạng thái; thiếu tên thì bỏ dòng. */
function VoucherDecisionNote({ row }: { row: VoucherView }) {
  const rejected = row.approval_status === 'REJECTED';
  const name = rejected ? row.rejected_by_name : row.approved_by_name;
  if (!name) return null;
  const rawReason = row.details?.reject_reason;
  const reason = typeof rawReason === 'string' ? rawReason.trim() : '';
  return (
    <span className="text-xs text-muted-foreground">
      {rejected
        ? `Từ chối: ${name}${reason ? ` · ${reason}` : ''}`
        : `Người duyệt: ${name}${row.approved_at ? ` · ${fmtDate(row.approved_at)}` : ''}`}
    </span>
  );
}

/** Hint tầng duyệt dự kiến cho số tiền đang nhập — đọc trực tiếp
 * từ GET /finance/approval-preview (CN-G03), hiển thị khi đã cấu
 * hình hạn mức; chưa cấu hình → cảnh báo cần cấu hình trước. */
function ApprovalTierHint({ amount }: { amount: string }) {
  const n = Number(amount);
  const valid = Number.isFinite(n) && n > 0;
  const q = useApprovalPreview(
    { amount: valid ? String(n) : undefined },
    { query: { enabled: valid } },
  );
  if (!valid || !q.data?.data) return null;
  const d = q.data.data;
  if (!d.configured) {
    return (
      <p className="mt-1 text-xs text-amber-700">
        Chưa cấu hình hạn mức duyệt chi — khoản chi này sẽ không thể phê duyệt cho tới khi quản
        trị thiết lập tại Cài đặt → Hạn mức duyệt chi.
      </p>
    );
  }
  return (
    <p className="mt-1 text-xs text-muted-foreground">
      Tầng duyệt dự kiến:{' '}
      <span className="font-medium text-foreground">
        {TIER_BADGE[d.required_tier ?? ''] ?? '—'}
      </span>
    </p>
  );
}

type VoucherPayment = {
  amount?: number;
  paid_at?: string;
  payment_method?: string;
  reference?: string;
  proof_key?: string;
};

/** Lịch sử thực chi của phiếu: xem ảnh chứng từ, hoặc đính ảnh còn
 * thiếu (dòng tạo ngay khi lập phiếu hay ảnh quên đính) — YC-46. */
function VoucherPaymentHistory({ voucher }: { voucher: VoucherView }) {
  const [view, setView] = useState(voucher);
  const [opening, setOpening] = useState<string | null>(null);
  const [attachIndex, setAttachIndex] = useState<number | null>(null);
  const attach = useAttachVoucherPaymentProof();
  const fileRef = useRef<HTMLInputElement>(null);
  const canWrite = hasPermission(useAuthStore((s) => s.permissions), 'finance:write');
  const payments = (view.details?.payments ?? []) as VoucherPayment[];
  const openProof = async (key: string) => {
    setOpening(key);
    try {
      const res = await voucherProofUrl(view.id, { key });
      const url = res.data?.url;
      if (!url) {
        toast.error('Không mở được chứng từ.');
        return;
      }
      window.open(url, '_blank', 'noopener');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setOpening(null);
    }
  };
  const onPick = async (f: File | null) => {
    if (!f || attachIndex == null) return;
    const index = attachIndex;
    try {
      const prepared = await validateAndPrepareDocumentFile(f);
      if (!prepared.ok) {
        toast.error(prepared.error);
        return;
      }
      let savedKey: string | undefined;
      await recordWithProof(
        prepared.file,
        async (file) => (await uploadVoucherProof(view.id, { file })).data?.file_key,
        async (proofKey) => {
          if (!proofKey) throw new Error('Không nhận được mã tệp chứng từ.');
          savedKey = proofKey;
          await attach.mutateAsync({ id: view.id, index, data: { proof_key: proofKey } });
        },
      );
      // Cập nhật ngay bảng đang mở, không phải đóng rồi mở lại.
      if (savedKey) {
        setView((prev) => {
          const details = { ...(prev.details ?? {}) };
          const rows = [...(((details.payments ?? []) as VoucherPayment[]))];
          rows[index] = { ...rows[index], proof_key: savedKey };
          details.payments = rows;
          return { ...prev, details };
        });
      }
      toast.success('Đã đính chứng từ');
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance/vouchers'] });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };
  return (
    <div>
      <input
        ref={fileRef}
        type="file"
        accept={ALLOWED_DOC_EXT.map((ext) => `.${ext}`).join(',')}
        className="hidden"
        onChange={(e) => {
          void onPick(e.target.files?.[0] ?? null);
          e.target.value = '';
        }}
      />
      <p className="mb-1 font-medium">Lịch sử thanh toán</p>
      {payments.length ? (
        <div className="ops-mini-table">
          <table>
            <thead>
              <tr className="border-b text-left">
                <th className="p-1">Ngày</th>
                <th className="p-1 text-right">Số tiền</th>
                <th className="p-1">Phương thức</th>
                <th className="p-1">Tham chiếu</th>
                <th className="p-1">Chứng từ</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p, i) => (
                <tr key={i} className="border-b last:border-none">
                  <td className="p-1">{fmtDate(p.paid_at)}</td>
                  <td className="p-1 text-right">{fmtMoney(p.amount)}</td>
                  <td className="p-1">{PAYMENT_METHODS[p.payment_method ?? ''] ?? '—'}</td>
                  <td className="p-1">{p.reference ?? '—'}</td>
                  <td className="p-1">
                    {p.proof_key ? (
                      <button
                        type="button"
                        className="text-primary underline"
                        disabled={opening === p.proof_key}
                        onClick={() => void openProof(p.proof_key!)}
                      >
                        Xem chứng từ
                      </button>
                    ) : canWrite ? (
                      <button
                        type="button"
                        className="text-primary underline"
                        disabled={attach.isPending}
                        onClick={() => {
                          setAttachIndex(i);
                          fileRef.current?.click();
                        }}
                      >
                        Thêm chứng từ
                      </button>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Chưa ghi nhận khoản thanh toán nào.</p>
      )}
    </div>
  );
}

// ==================== 2. Lương & Bảo hiểm (/admin/payroll) ====================
