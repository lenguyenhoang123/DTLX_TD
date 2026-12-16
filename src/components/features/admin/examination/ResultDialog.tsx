import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { Can } from '@/auth/PermissionGuard';
import { useAuthStore } from '@/stores/auth';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useSetExamResult } from '@/api/endpoints/examination/examination';
import type { ExamCandidateView, ExamSession } from '@/api/models';
import { RESULT_LABELS, PART_RESULT_LABELS, partLabel, parseParts, ruleSnapshotView } from '@/components/features/admin/examination/exam-meta';

export function ResultDialog({
  session,
  candidate,
  onClose,
}: {
  session: ExamSession;
  candidate: ExamCandidateView | null;
  onClose: () => void;
}) {
  const parts = parseParts(candidate?.exam_parts);
  const snap = ruleSnapshotView(candidate?.rule_snapshot ?? undefined);
  const [overall, setOverall] = useState<string>(candidate?.result_status ?? 'PASS');
  const [reason, setReason] = useState('');
  const [rows, setRows] = useState<Record<string, { score: string; result: string }>>(() => {
    const init: Record<string, { score: string; result: string }> = {};
    for (const p of parts) {
      const existing = candidate?.scores?.[p];
      init[p] = {
        score: existing?.score != null ? String(existing.score) : '',
        result: existing?.result ?? 'PASS',
      };
    }
    return init;
  });
  const setResult = useSetExamResult();
  const pending = setResult.isPending;
  const canManage = useAuthStore((s) => s.permissions.has('exam:manage'));
  const editable = session.status === 'OPEN' && canManage;

  const submit = async () => {
    if (!candidate?.id || !session.id || !editable || pending) return;
    try {
      await setResult.mutateAsync({
        id: session.id,
        cid: candidate.id,
        data: {
          result_status: overall as 'PASS' | 'FAIL' | 'ABSENT',
          reason: overall === 'ABSENT' ? reason || undefined : undefined,
          scores: Object.fromEntries(
            Object.entries(rows).map(([part, r]) => [
              part,
              {
                score: r.score === '' ? undefined : Number(r.score),
                result: r.result as 'PASS' | 'FAIL' | 'ABSENT' | 'NOT_TAKEN',
              },
            ]),
          ),
        },
      });
      toast.success('Đã ghi kết quả');
      void queryClient.invalidateQueries({
        queryKey: [`/api/v1/exam-sessions/${session.id}/candidates`],
      });
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <FormDialog
      open={!!candidate}
      onOpenChange={(o) => !o && onClose()}
      pending={pending}
      title={`Kết quả — ${candidate?.student_code ?? ''} ${candidate?.full_name ?? ''}`}
      className="max-w-2xl"
    >
      {!editable && (
        <p className="mb-3 text-sm text-amber-700">
          Chỉ xem kết quả: kỳ đã đóng hoặc tài khoản không có quyền ghi.
        </p>
      )}
      {snap && (
        <p className="mb-3 text-xs text-muted-foreground">
          Quy tắc áp dụng: <b>{snap.versionCode ?? '—'}</b>
          {snap.effectiveFrom ? ` · hiệu lực từ ${snap.effectiveFrom.slice(0, 10)}` : ''}
          {snap.legalRef ? ` · ${snap.legalRef}` : ''}
          {snap.retentionMonths ? ` · bảo lưu ${snap.retentionMonths} tháng` : ''}
        </p>
      )}
      <div className="space-y-3">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="p-2">Phần thi</th>
              <th className="p-2">Điểm</th>
              <th className="p-2">Kết quả phần</th>
            </tr>
          </thead>
          <tbody>
            {parts.map((p) => (
              <tr key={p} className="border-b last:border-none">
                <td className="p-2 font-medium">
                  {partLabel(p)} <span className="text-xs text-muted-foreground">({p})</span>
                  {(snap?.maxScore[p] !== undefined || snap?.passScore[p] !== undefined) && (
                    <span className="ml-1 block text-[11px] font-normal text-muted-foreground">
                      {snap?.maxScore[p] !== undefined ? `tối đa ${snap.maxScore[p]}` : ''}
                      {snap?.passScore[p] !== undefined ? ` · đạt ≥ ${snap.passScore[p]}` : ''}
                    </span>
                  )}
                </td>
                <td className="p-2">
                  <Input
                    type="number"
                    className="w-24"
                    disabled={!editable}
                    min={0}
                    {...(snap?.maxScore[p] !== undefined ? { max: snap.maxScore[p] } : {})}
                    value={rows[p]?.score ?? ''}
                    onChange={(e) =>
                      setRows((r) => ({ ...r, [p]: { ...r[p], score: e.target.value } }))
                    }
                  />
                </td>
                <td className="p-2">
                  <Select
                    disabled={!editable}
                    value={rows[p]?.result ?? 'PASS'}
                    onChange={(e) =>
                      setRows((r) => ({ ...r, [p]: { ...r[p], result: e.target.value } }))
                    }
                  >
                    {Object.entries(PART_RESULT_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </Select>
                </td>
              </tr>
            ))}
            {snap?.notApplicable
              .filter((p) => !parts.includes(p))
              .map((p) => (
                <tr key={`na-${p}`} className="border-b last:border-none opacity-50">
                  <td className="p-2 font-medium">
                    {partLabel(p)}{' '}
                    <span className="text-xs text-muted-foreground">({p})</span>
                  </td>
                  <td colSpan={2} className="p-2 text-xs text-muted-foreground">
                    Không áp dụng cho hạng này (theo quy tắc {snap.versionCode ?? 'hiện hành'})
                  </td>
                </tr>
              ))}
            {!parts.length && !snap?.notApplicable.length && (
              <tr>
                <td colSpan={3} className="p-3 text-center text-muted-foreground">
                  Thí sinh chưa đăng ký phần thi nào.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {session.session_type === 'OFFICIAL_EXAM' && (
          <p className="text-xs text-muted-foreground">
            Thứ tự thi L→H→Đ theo catalog: một phần chỉ được ghi kết quả khi các phần trước đã
            đạt hoặc còn bảo lưu — hệ thống kiểm tra phía server.
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Kết quả tổng hợp" required>
            <Select
              disabled={!editable}
              value={overall}
              onChange={(e) => setOverall(e.target.value)}
            >
              {Object.entries(RESULT_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </Field>
          {overall === 'ABSENT' && (
            <Field label="Lý do vắng">
              <Input
                disabled={!editable}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Nhập lý do nếu có"
              />
            </Field>
          )}
        </div>
        {!!Object.keys(candidate?.retained_results ?? {}).length && (
          <div className="text-xs text-muted-foreground">
            <b>Bảo lưu hiện có:</b>{' '}
            {Object.entries(candidate?.retained_results ?? {})
              .filter(([k]) => !k.startsWith('_'))
              .map(([k, v]) => `${partLabel(k)} (${v.result})`)
              .join(', ') || '—'}
          </div>
        )}
      </div>
      {editable && (
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Đóng
          </Button>
          <Can permission="exam:manage">
            <Button onClick={submit} loading={pending}>
              {pending ? 'Đang ghi...' : 'Ghi kết quả'}
            </Button>
          </Can>
        </div>
      )}
    </FormDialog>
  );
}

// ============================ Import card (shared pattern) ============
