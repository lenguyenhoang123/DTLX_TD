import { feeLabel, slipItems, slipOptions } from './submission-display';
import { useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { getErrorMessage } from '@/utils/error';
import { workflowStepLabel } from '@/lib/workflow-steps';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { linkedEntityCollection } from '@/auth/permissions';
import { useCreateSubmission, useListEligibleEnrollments, usePreviewSubmission } from '@/api/endpoints/finance/finance';
import { useListCourses } from '@/api/endpoints/courses/courses';
import { getDashboardMeQueryKey } from '@/api/endpoints/dashboard/dashboard';
import { useListInvestors } from '@/api/endpoints/investors/investors';
import type { SubmissionFeeItemInput } from '@/api/models';
import { fmtMoney } from '@/components/features/admin/format';
import { canConfirmSubmission, submissionRequestKey, validSubmissionRequest, type ConfirmedSubmissionPreview } from '@/components/features/admin/submission-preview';
import { useFeeCatalog } from '@/components/features/admin/finance/submissions/useFeeCatalog';

interface SubmissionForm {
  investor_id: string;
  course_id: string;
  enrollment_ids: Set<string>;
  fee_items: SubmissionFeeItemInput[];
  note: string;
}

export function SubmissionCreateDialog({
  onClose,
  scopedCourses,
  investorLabel,
}: {
  onClose: () => void;
  scopedCourses?: { id: string; label: string }[];
  investorLabel?: string;
}) {
  const user = useAuthStore((s) => s.user);
  const isInvestor = linkedEntityCollection(user?.role) === 'investors';
  const fixedInvestor = isInvestor ? (user?.linked_entity_id ?? '') : '';
  const permissions = useAuthStore((s) => s.permissions);
  const allowed = permissions.has('finance:write') && (!isInvestor || !!fixedInvestor);
  const [form, setForm] = useState<SubmissionForm>({
    investor_id: fixedInvestor,
    course_id: '',
    enrollment_ids: new Set(),
    fee_items: [],
    note: '',
  });
  const [snapshot, setSnapshot] = useState<ConfirmedSubmissionPreview | null>(null);
  const inFlight = useRef(false);
  const investors = useListInvestors(
    { per_page: 100, is_active: true },
    { query: { enabled: allowed && !isInvestor && permissions.has('investor:read') } },
  );
  const courses = useListCourses(
    { per_page: 100 },
    { query: { enabled: allowed && permissions.has('course:read') && !scopedCourses } },
  );
  const courseOptions =
    scopedCourses ?? (courses.data?.data ?? []).flatMap((c) =>
      c.id ? [{ id: c.id, label: `${c.code ?? c.id}${c.license_class ? ` · ${c.license_class}` : ''}` }] : [],
    );
  const fees = useFeeCatalog();
  const classOf = (id: string) => (courses.data?.data ?? []).find((c) => c.id === id)?.license_class ?? undefined;
  const eligible = useListEligibleEnrollments(
    { investor_id: form.investor_id, course_id: form.course_id },
    { query: { enabled: allowed && !!form.investor_id && !!form.course_id } },
  );
  const previewMut = usePreviewSubmission();
  const create = useCreateSubmission();
  const pending = create.isPending || previewMut.isPending;
  const payload = () => ({
    investor_id: form.investor_id,
    course_id: form.course_id,
    enrollment_ids: [...form.enrollment_ids],
    fee_items: form.fee_items.length ? form.fee_items : undefined,
    note: form.note || undefined,
  });
  const currentPayload = payload();
  const preview =
    snapshot?.requestKey === submissionRequestKey(currentPayload) ? snapshot.result : null;
  const validScope =
    allowed &&
    (!isInvestor ||
      (form.investor_id === fixedInvestor && courseOptions.some((c) => c.id === form.course_id)));
  const canPreview = validScope && validSubmissionRequest(currentPayload);
  const canCreate = validScope && canConfirmSubmission(currentPayload, snapshot);
  const blocked = new Map(
    (preview?.blocked_enrollments ?? []).map((b) => [b.enrollment_id ?? '', b.reason ?? '']),
  );
  const validIds = (preview?.enrollment_ids ?? []).filter((id) => !blocked.has(id));

  const onPreview = async () => {
    if (pending || inFlight.current || !canPreview) return;
    inFlight.current = true;
    setSnapshot(null);
    const data = payload();
    try {
      const r = await previewMut.mutateAsync({ data });
      setSnapshot(r.data ? { requestKey: submissionRequestKey(data), result: r.data } : null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      inFlight.current = false;
    }
  };
  const onCreate = async () => {
    if (pending || inFlight.current || !canCreate) return;
    inFlight.current = true;
    try {
      await create.mutateAsync({ data: payload() });
      toast.success('Đã tạo phiếu nộp hồ sơ');
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance/submissions'] });
      void queryClient.invalidateQueries({ queryKey: getDashboardMeQueryKey() });
      onClose();
    } catch (err) {
      setSnapshot(null);
      toast.error(getErrorMessage(err));
    } finally {
      inFlight.current = false;
    }
  };
  const toggleEnr = (id?: string) => {
    if (!id) return;
    setForm((f) => {
      const next = new Set(f.enrollment_ids);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { ...f, enrollment_ids: next };
    });
    setSnapshot(null);
  };

  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && !pending && !inFlight.current && onClose()}
      pending={pending}
      title="Lập phiếu nộp hồ sơ"
      description="Chọn hồ sơ của nhà đầu tư trong khóa và các khoản thu theo biểu phí. Tổng tiền do hệ thống tính trước khi xác nhận."
      className="max-w-4xl"
    >
      <fieldset disabled={pending || !allowed}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nhà đầu tư" required>
            {fixedInvestor ? (
              <Input value={investorLabel || user?.full_name || fixedInvestor} disabled />
            ) : (
              <Select
                value={form.investor_id}
                onChange={(e) => {
                  setForm((f) => ({
                    ...f,
                    investor_id: e.target.value,
                    enrollment_ids: new Set(),
                  }));
                  setSnapshot(null);
                }}
              >
                <option value="">— Chọn nhà đầu tư —</option>
                {(investors.data?.data ?? []).map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.code} — {i.full_name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Khóa học" required>
            <Select
              value={form.course_id}
              onChange={(e) => {
                const course_id = e.target.value;
                setForm((f) => ({
                  ...f,
                  course_id,
                  enrollment_ids: new Set(),
                  // Điền sẵn biểu phí của hạng; khoản tự thêm thì giữ nguyên.
                  fee_items: f.fee_items.every((x) => x.fee_code.startsWith('PHIEU_'))
                    ? slipItems(fees, classOf(course_id))
                    : f.fee_items,
                }));
                setSnapshot(null);
              }}
            >
              <option value="">— Chọn khóa —</option>
              {courseOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {form.investor_id && form.course_id && (
          <div className="mt-4">
            <p className="mb-2 text-sm font-medium">
              Học viên đủ điều kiện ({eligible.data?.data?.length ?? 0})
            </p>
            <div className="max-h-44 overflow-y-auto rounded-md border p-2">
              {eligible.isPending && <p className="p-2 text-sm">Đang tải...</p>}
              {eligible.isError && (
                <p className="p-2 text-sm text-destructive">{getErrorMessage(eligible.error)}</p>
              )}
              {(eligible.data?.data ?? []).map((e) => (
                <label key={e.enrollment_id} className="flex items-center gap-2 px-1 py-1 text-sm">
                  <input
                    type="checkbox"
                    checked={form.enrollment_ids.has(e.enrollment_id ?? '')}
                    onChange={() => toggleEnr(e.enrollment_id)}
                  />
                  {e.student_code} — {e.full_name}
                  <span className="text-xs text-muted-foreground">{workflowStepLabel(e.workflow_step)}</span>
                </label>
              ))}
              {eligible.isSuccess && !(eligible.data?.data ?? []).length && (
                <p className="p-2 text-sm text-muted-foreground">
                  Không có hồ sơ nào đủ điều kiện — mọi học viên đã nằm trong phiếu còn hiệu lực.
                </p>
              )}
            </div>
          </div>
        )}

        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-medium">Khoản thu theo biểu phí</p>
            <Button
              variant="outline"

              onClick={() => {
                setForm((f) => ({
                  ...f,
                  fee_items: [...f.fee_items, { fee_code: '', quantity: 0 }],
                }));
                setSnapshot(null);
              }}
            >
              <Plus size={14} /> Thêm khoản
            </Button>
          </div>
          {!form.fee_items.length && (
            <p className="text-xs text-muted-foreground">
              Để trống, hệ thống áp phí nộp hồ sơ theo số hồ sơ trong biểu phí mặc định.
            </p>
          )}
          {form.fee_items.map((item, i) => (
            <div key={i} className="mb-2.5 grid grid-cols-1 items-start gap-2.5 sm:grid-cols-12">
              <Field label="Khoản phí" required className="sm:col-span-5">
                <Select
                  value={item.fee_code}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      fee_items: f.fee_items.map((x, j) =>
                        j === i ? { ...x, fee_code: e.target.value } : x,
                      ),
                    }))
                  }
                >
                  <option value="">— Chọn khoản phí —</option>
                  {slipOptions(fees, classOf(form.course_id)).map((f) => (
                    <option key={f.code} value={f.code}>
                      {feeLabel(f.code, f.name, fees)} ({fmtMoney(f.amount)})
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Số lượng" hint="0 = theo đầu hồ sơ" className="sm:col-span-3">
                <Input
                  type="number"
                  min={0}
                  step={1}
                  value={item.quantity ?? 0}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      fee_items: f.fee_items.map((x, j) =>
                        j === i
                          ? { ...x, quantity: Math.max(0, Math.round(Number(e.target.value))) }
                          : x,
                      ),
                    }))
                  }
                />
              </Field>
              <Field label="Ghi chú" className="sm:col-span-3">
                <Input
                  value={item.note ?? ''}
                  maxLength={300}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      fee_items: f.fee_items.map((x, j) =>
                        j === i ? { ...x, note: e.target.value || undefined } : x,
                      ),
                    }))
                  }
                />
              </Field>
              <Button
                variant="outline"
                size="icon"
                className="sm:col-span-1 sm:mt-6"
                onClick={() => {
                  setForm((f) => ({ ...f, fee_items: f.fee_items.filter((_, j) => j !== i) }));
                  setSnapshot(null);
                }}
              >
                Xoá
              </Button>
            </div>
          ))}
          {!fees.length && form.fee_items.length > 0 && (
            <p className="text-xs text-warning">
              Biểu phí trung tâm chưa được cấu hình — vui lòng thiết lập tại mục Cài đặt trước khi lập phiếu thu.
            </p>
          )}
        </div>

        <Field label="Ghi chú phiếu" className="mt-3">
          <Input
            value={form.note}
            maxLength={500}
            onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
          />
        </Field>
      </fieldset>
      {preview && (
        <div className="mt-4 rounded-md border bg-slate-50 p-3 text-sm">
          <p className="font-medium">
            Tổng phải thu: {fmtMoney(preview.total_expected)} · {validIds.length} hồ sơ hợp lệ
            {preview.fee_configured === false && (
              <span className="text-warning"> · biểu phí chưa cấu hình</span>
            )}
          </p>
          {(preview.fee_items ?? []).length > 0 && (
            <div className="ops-mini-table mt-2">
              <table>
              <thead>
                <tr className="border-b text-left">
                  <th className="p-1">Khoản thu</th>
                  <th className="p-1 text-right">Đơn giá</th>
                  <th className="p-1 text-right">SL</th>
                  <th className="p-1 text-right">Thành tiền</th>
                </tr>
              </thead>
              <tbody>
                {(preview.fee_items ?? []).map((f, i) => (
                  <tr key={i} className="border-b last:border-none">
                    <td className="p-1">{feeLabel(f.fee_code, f.fee_name, fees)}</td>
                    <td className="p-1 text-right">{fmtMoney(f.unit_amount)}</td>
                    <td className="p-1 text-right">{f.quantity}</td>
                    <td className="p-1 text-right">{fmtMoney(f.total_amount)}</td>
                  </tr>
                ))}
              </tbody>
              </table>
            </div>
          )}
          {(preview.blocked_enrollments ?? []).length > 0 && (
            <p className="mt-2 text-xs text-warning">
              {(preview.blocked_enrollments ?? []).length} hồ sơ bị chặn:{' '}
              {(preview.blocked_enrollments ?? [])
                .map((b) => `${b.student_code ?? b.enrollment_id} (${b.reason})`)
                .join('; ')}
            </p>
          )}
        </div>
      )}

      {!canCreate && (
        <p className="mt-3 text-xs text-muted-foreground">
          Xem trước tổng tiền hợp lệ và không còn hồ sơ bị chặn trước khi tạo phiếu. Khi thay đổi dữ
          liệu, cần xem trước lại.
        </p>
      )}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={onClose} disabled={pending}>
          Đóng
        </Button>
        <Button
          variant={canCreate ? 'outline' : 'default'}
          loading={previewMut.isPending}
          onClick={() => void onPreview()}
          disabled={pending || !canPreview}
        >
          {previewMut.isPending ? 'Đang tính...' : 'Xem trước tổng tiền'}
        </Button>
        <Button
          variant={canCreate ? 'default' : 'outline'}
          loading={create.isPending}
          onClick={() => void onCreate()}
          disabled={pending || !canCreate}
        >
          {create.isPending ? 'Đang tạo...' : 'Tạo phiếu'}
        </Button>
      </div>
    </FormDialog>
  );
}
