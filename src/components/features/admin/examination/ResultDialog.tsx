import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { Can } from '@/auth/PermissionGuard';
import { useAuthStore } from '@/stores/auth';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useIfMatchHeader } from '@/lib/if-match';
import { useSetExamResult } from '@/api/endpoints/examination/examination';
import type { ExamCandidateView, ExamSession } from '@/api/models';
import { RESULT_LABELS, PART_RESULT_LABELS, partLabel, parseParts, orderParts, ruleSnapshotView, partLockReason } from '@/components/features/admin/examination/exam-meta';
import type { PartOutcomeMap } from '@/components/features/admin/examination/exam-meta';

const ABSENCE_REASONS = ['Bận', 'Bệnh', 'Không liên lạc được', 'Khác'];

export function ResultDialog({
  session,
  candidate,
  onClose,
}: {
  session: ExamSession;
  candidate: ExamCandidateView | null;
  onClose: () => void;
}) {
  const snap = ruleSnapshotView(candidate?.rule_snapshot ?? undefined);
  // Thứ tự thi theo danh mục của quy tắc đã pin, không theo chuỗi exam_parts.
  const parts = orderParts(parseParts(candidate?.exam_parts), snap?.partOrder);
  const [overall, setOverall] = useState<string>(candidate?.result_status ?? 'PASS');
  const [reason, setReason] = useState('');
  const [reasonNote, setReasonNote] = useState('');
  const [rows, setRows] = useState<Record<string, { score: string; result: string }>>(() => {
    const init: Record<string, { score: string; result: string }> = {};
    for (const p of parts) {
      const existing = candidate?.scores?.[p];
      init[p] = {
        score: existing?.score != null ? String(existing.score) : '',
        // Chưa nhập = '' (không mặc định ĐẠT) — tránh ghi đè phần chưa thi.
        result: existing?.result ?? '',
      };
    }
    return init;
  });
  const ifMatch = useIfMatchHeader('exam_candidates', candidate?.id, candidate?.version, onClose);
  const setResult = useSetExamResult({ request: { headers: ifMatch.header } });
  const pending = setResult.isPending;
  const canManage = useAuthStore((s) => s.permissions.has('exam:manage'));
  const editable = session.status === 'OPEN' && canManage;
  const isOfficial = session.session_type === 'OFFICIAL_EXAM';
  const retained = (candidate?.retained_results ?? {}) as PartOutcomeMap;

  // Thi tuần tự: điểm đang sửa (dòng đã nhập) hợp với điểm đã ghi trên
  // hệ thống; phần sau chỉ mở khi phần trước ĐẠT hoặc còn bảo lưu.
  const merged = useMemo<PartOutcomeMap>(() => {
    const m: PartOutcomeMap = { ...(candidate?.scores ?? {}) };
    for (const [part, r] of Object.entries(rows)) {
      if (r.result) m[part] = { ...(m[part] ?? {}), result: r.result };
    }
    return m;
  }, [candidate?.scores, rows]);
  const lockReason = (part: string) =>
    isOfficial ? partLockReason(parts, merged, retained, part) : '';

  const submit = async () => {
    if (!candidate?.id || !session.id || !editable || pending) return;
    const bad = parts.find((p) => lockReason(p) && rows[p]?.result);
    if (bad) {
      toast.error(lockReason(bad));
      return;
    }
    try {
      await setResult.mutateAsync({
        id: session.id,
        cid: candidate.id,
        data: {
          result_status: overall as 'PASS' | 'FAIL' | 'ABSENT',
          reason:
            overall === 'ABSENT'
              ? (reason === 'Khác' ? reasonNote.trim() || reason : reason) || undefined
              : undefined,
          scores: Object.fromEntries(
            Object.entries(rows)
              .filter(([, r]) => r.result !== '')
              .map(([part, r]) => [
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
      if (candidate.enrollment_id)
        void queryClient.invalidateQueries({
          queryKey: [`/api/v1/enrollments/${candidate.enrollment_id}/exam-history`],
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
        <p className="mb-3 text-sm text-warning">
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
            {parts.map((p) => {
              const lock = lockReason(p);
              return (
                <tr key={p} className="border-b last:border-none">
                  <td className="p-2 font-medium">
                    {partLabel(p)}
                    {(snap?.maxScore[p] !== undefined || snap?.passScore[p] !== undefined) && (
                      <span className="ml-1 block text-[11px] font-normal text-muted-foreground">
                        {snap?.maxScore[p] !== undefined ? `tối đa ${snap.maxScore[p]}` : ''}
                        {snap?.passScore[p] !== undefined ? ` · đạt ≥ ${snap.passScore[p]}` : ''}
                      </span>
                    )}
                    {lock && <span className="mt-1 block text-[11px] font-normal text-warning">{lock}</span>}
                  </td>
                  <td className="p-2">
                    <Input
                      type="number"
                      className="w-24"
                      disabled={!editable || !!lock}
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
                      disabled={!editable || !!lock}
                      value={rows[p]?.result ?? ''}
                      onChange={(e) =>
                        setRows((r) => ({ ...r, [p]: { ...r[p], result: e.target.value } }))
                      }
                    >
                      <option value="">— Chưa nhập</option>
                      {Object.entries(PART_RESULT_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </Select>
                  </td>
                </tr>
              );
            })}
            {snap?.notApplicable
              .filter((p) => !parts.includes(p))
              .map((p) => (
                <tr key={`na-${p}`} className="border-b last:border-none opacity-50">
                  <td className="p-2 font-medium">
                    {partLabel(p)}
                  </td>
                  <td colSpan={2} className="p-2 text-xs text-muted-foreground">
                    Không áp dụng cho hạng này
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
            Hệ thống cho ghi kết quả từng phần khi các phần thi trước đã đạt hoặc còn bảo lưu.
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
              <Select disabled={!editable} value={reason} onChange={(e) => setReason(e.target.value)}>
                <option value="">Chọn lý do</option>
                {ABSENCE_REASONS.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </Select>
            </Field>
          )}
          {overall === 'ABSENT' && reason === 'Khác' && (
            <Field label="Lý do khác (ghi rõ)">
              <Input
                disabled={!editable}
                value={reasonNote}
                maxLength={300}
                onChange={(e) => setReasonNote(e.target.value)}
              />
            </Field>
          )}
        </div>
        {!!Object.keys(candidate?.retained_results ?? {}).length && (
          <div className="text-xs text-muted-foreground">
            <b>Bảo lưu hiện có:</b>{' '}
            {Object.entries(candidate?.retained_results ?? {})
              .filter(([k]) => !k.startsWith('_'))
              .map(([k, v]) => `${partLabel(k)} (${(v.result && PART_RESULT_LABELS[v.result]) || 'Chưa xác định'})`)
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
