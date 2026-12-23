import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FormDialog } from '@/components/shared/FormDialog';
import { hasPermission, roleScopeKind } from '@/auth/permissions';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { getListYardBookingsQueryKey, uploadYardProof, useCollectYardFee, useGetYardBooking, useRemitYardFee } from '@/api/endpoints/finance/finance';
import type { YardBookingView, YardParticipantView } from '@/api/models';
import { fmtDate, fmtMoney } from '@/components/features/admin/format';
import { SHIFTS } from '@/components/features/admin/scheduling/yard-bookings/yard-meta';
import { PaymentFormDialog } from '@/components/features/admin/finance/payments/PaymentFormDialog';

export function YardDetailDialog({ booking, onClose }: { booking: YardBookingView | null; onClose: () => void }) {
  const q = useGetYardBooking(booking?.schedule_id ?? '', { query: { enabled: !!booking?.schedule_id } });
  const view = q.data?.data ?? booking;
  const collect = useCollectYardFee();
  const remit = useRemitYardFee();
  const [payingPart, setPayingPart] = useState<{ p: YardParticipantView; mode: 'collect' | 'remit' } | null>(null);
  // A03 §12–13: staff dùng finance:write; GV dùng quyền chuyên biệt
  // yard:collect / yard:remit trong scope chính mình (BE vẫn chặn
  // thao tác ngoài scope — FE chỉ hiện nút theo quyền).
  const perms = useAuthStore((s) => s.permissions);
  const canCollect =
    hasPermission(perms, 'finance:write') || hasPermission(perms, 'yard:collect');
  const canRemit =
    hasPermission(perms, 'finance:write') || hasPermission(perms, 'yard:remit');
  // Instructor-scoped (GV hoặc custom role cùng scope) nộp tiền theo
  // luồng "khai báo" chờ xác nhận — không phải ghi nhận trực tiếp.
  const isTeacher = useAuthStore(
    (s) => roleScopeKind(s.user?.role) === 'instructor',
  );
  const canWrite = canCollect || canRemit;
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: getListYardBookingsQueryKey() });
    void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance/practice-yard/summary'] });
    if (booking?.schedule_id)
      void queryClient.invalidateQueries({
        queryKey: [`/api/v1/finance/practice-yard/${booking.schedule_id}`],
      });
    void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance/transactions'] });
  };
  const parts = view?.participants ?? [];
  const totals = {
    expected: parts.reduce((a, p) => a + (p.expected ?? 0), 0),
    collected: parts.reduce((a, p) => a + (p.collected ?? 0), 0),
    remitted: parts.reduce((a, p) => a + (p.remitted ?? 0), 0),
    pending: parts.reduce((a, p) => a + (p.remitted_pending ?? 0), 0),
    stuDebt: parts.reduce((a, p) => a + (p.student_debt ?? 0), 0),
    insDebt: parts.reduce((a, p) => a + (p.instructor_debt ?? 0), 0),
  };
  return (
    <FormDialog
      open={!!booking}
      onOpenChange={(o) => !o && onClose()}
      title={`Tập sân ${view?.course_code ?? ''} — ${fmtDate(view?.start_at)}`}
      description={`${SHIFTS[view?.shift ?? ''] ?? view?.shift ?? ''} · ${view?.hours ?? 0}h · GV ${view?.instructor_name ?? ''} · đơn giá ${fmtMoney(view?.unit_price)}/giờ`}
      className="max-w-4xl"
    >
      <p className="mb-3 text-xs text-muted-foreground">
        3 chặng: HV phải trả → GV thu hộ (GV giữ) → GV nộp trung tâm. GV khai báo
        nộp = chờ kế toán xác nhận (chưa thực thu); chỉ khoản đã xác nhận mới tính
        thực thu.
      </p>
      <div className="ops-data-table">
        <div className="ops-table-scroll">
          <table>
            <thead>
              <tr>
                <th>Học viên</th>
                <th className="text-right">Phải trả</th>
                <th className="text-right">GV đã thu</th>
                <th className="text-right">Đã nộp TT</th>
                <th className="text-right">Chờ XN</th>
                <th className="text-right">Nợ HV</th>
                <th className="text-right">GV còn giữ</th>
                {canWrite && <th className="text-right">Thao tác</th>}
              </tr>
            </thead>
            <tbody>
              {(view?.participants ?? []).map((p) => (
                <tr key={p.participant_id}>
                  <td>
                    {p.student_code} — {p.full_name}
                  </td>
                  <td className="text-right tabular-nums">{fmtMoney(p.expected)}</td>
                  <td className="text-right tabular-nums">{fmtMoney(p.collected)}</td>
                  <td className="text-right tabular-nums">{fmtMoney(p.remitted)}</td>
                  <td className="text-right tabular-nums">
                    <span className={(p.remitted_pending ?? 0) > 0 ? 'font-medium text-blue-700' : ''}>
                      {fmtMoney(p.remitted_pending)}
                    </span>
                  </td>
                  <td className="text-right tabular-nums">
                    <span className={(p.student_debt ?? 0) > 0 ? 'font-medium text-warning' : ''}>
                      {fmtMoney(p.student_debt)}
                    </span>
                  </td>
                  <td className="text-right tabular-nums">
                    <span className={(p.instructor_debt ?? 0) > 0 ? 'font-medium text-blue-700' : ''}>
                      {fmtMoney(p.instructor_debt)}
                    </span>
                  </td>
                  {canWrite && (
                    <td className="text-right">
                  <div className="flex justify-end gap-1">
                    {(p.student_debt ?? 0) > 0 && canCollect && (
                      <Button
                        variant="outline"

                        onClick={() => setPayingPart({ p, mode: 'collect' })}
                      >
                        Thu hộ
                      </Button>
                    )}
                    {(p.instructor_debt ?? 0) > 0 && canRemit && (
                      <Button
                        variant="outline"

                        onClick={() => setPayingPart({ p, mode: 'remit' })}
                      >
                        {isTeacher ? 'Khai báo nộp' : 'Ghi nhận nộp'}
                      </Button>
                    )}
                  </div>
                </td>
              )}
                </tr>
              ))}
              {!(view?.participants ?? []).length && (
                <tr>
                  <td colSpan={8} className="p-3 text-center text-muted-foreground">
                    Chưa có học viên.
                  </td>
                </tr>
              )}
            </tbody>
            {(view?.participants ?? []).length > 0 && (
              <tfoot>
                <tr className="border-t font-semibold">
                  <td>Tổng ({(view?.participants ?? []).length} HV)</td>
                  <td className="text-right tabular-nums">{fmtMoney(totals.expected)}</td>
                  <td className="text-right tabular-nums">{fmtMoney(totals.collected)}</td>
                  <td className="text-right tabular-nums">{fmtMoney(totals.remitted)}</td>
                  <td className="text-right tabular-nums">
                    <span className={totals.pending > 0 ? 'text-blue-700' : ''}>
                      {fmtMoney(totals.pending)}
                    </span>
                  </td>
                  <td className="text-right tabular-nums">
                    <span className={totals.stuDebt > 0 ? 'text-warning' : ''}>
                      {fmtMoney(totals.stuDebt)}
                    </span>
                  </td>
                  <td className="text-right tabular-nums">
                    <span className={totals.insDebt > 0 ? 'text-blue-700' : ''}>
                      {fmtMoney(totals.insDebt)}
                    </span>
                  </td>
                  {canWrite && <td />}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
      <PaymentFormDialog
        // Đổi học viên/chế độ là đổi phiếu: không giữ số tiền và ảnh
        // của lần trước (dialog luôn được mount).
        key={`${payingPart?.p.participant_id ?? 'none'}-${payingPart?.mode ?? ''}`}
        open={!!payingPart}
        onClose={() => setPayingPart(null)}
        title={
          payingPart?.mode === 'collect'
            ? `GV thu hộ — ${payingPart?.p.student_code} (nợ ${fmtMoney(payingPart?.p.student_debt)})`
            : `${isTeacher ? 'Khai báo nộp' : 'Ghi nhận nộp'} trung tâm — ${payingPart?.p.student_code} (GV giữ ${fmtMoney(payingPart?.p.instructor_debt)})`
        }
        showProof
        hint={
          payingPart?.mode === 'collect'
            ? 'Tiền GV thu từ học viên — chưa phải thực thu của trung tâm.'
            : isTeacher
              ? 'Khai báo khoản tiền đã nộp về trung tâm — chờ Kế toán xác nhận thực thu.'
              : 'Ghi nhận trực tiếp — tính vào thực thu của trung tâm ngay.'
        }
        onSubmit={async (v, proof) => {
          if (!payingPart?.p.participant_id) return;
          // 2 bước: upload minh chứng lấy file_key → đính vào entry.
          // Upload fail → không ghi nhận thanh toán.
          let proofKey: string | undefined;
          if (proof) {
            const res = await uploadYardProof(
              payingPart.p.participant_id,
              { file: proof },
            );
            proofKey = res.data?.file_key;
          }
          const mut = payingPart.mode === 'collect' ? collect : remit;
          await mut.mutateAsync({
            id: payingPart.p.participant_id,
            data: { ...v, proof_key: proofKey },
          });
          toast.success(
            payingPart.mode === 'collect'
              ? 'Đã ghi thu hộ'
              : isTeacher
                ? 'Đã khai báo nộp — chờ kế toán xác nhận'
                : 'Đã ghi nộp trung tâm',
          );
          invalidate();
        }}
      />
    </FormDialog>
  );
}
