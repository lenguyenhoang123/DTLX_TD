import { useState } from 'react';
import { Loading } from '@/components/shared/Feedback';
import { Button } from '@/components/ui/button';
import { getErrorMessage } from '@/utils/error';
import { useExamHistory, useGetExamSession } from '@/api/endpoints/examination/examination';
import type { ExamCandidateView } from '@/api/models';
import { isAggregateOnlyRole, isEntityScopedRole } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { StatusBadge } from '@/components/features/admin/common';
import { fmtDate, fmtMoney } from '@/components/features/admin/format';
import {
  orderParts,
  parseParts,
  partLabel,
  PART_RESULT_LABELS,
  RESULT_LABELS,
  RESULT_TONE,
  ruleSnapshotView,
} from '@/components/features/admin/examination/exam-meta';
import { ResultDialog } from '@/components/features/admin/examination/ResultDialog';
import { firstTheoryPass, latestOfficial, remainingText } from './exam-outlook';

const COLUMNS = {
  GRADUATION: ['LT', 'MP', 'SH', 'CC', 'DT'],
  OFFICIAL_EXAM: ['LT', 'MP', 'SH', 'DT'],
} as const;

function columnsOf(rows: ExamCandidateView[], kind: keyof typeof COLUMNS): string[] {
  const used = new Set(
    rows.flatMap((row) => [
      ...parseParts(row.exam_parts),
      ...Object.keys(row.scores ?? {}).filter((key) => !key.startsWith('_')),
      ...Object.keys(row.retained_results ?? {}),
    ]),
  );
  return orderParts([...used], [...COLUMNS[kind]]);
}

function PartCell({ row, part }: { row: ExamCandidateView; part: string }) {
  const score = row.scores?.[part];
  if (score?.result && score.result !== 'NOT_TAKEN') {
    return (
      <StatusBadge
        label={`${score.score ?? '—'} · ${PART_RESULT_LABELS[score.result] ?? 'Chưa xác định'}`}
        tone={score.result === 'PASS' ? 'good' : score.result === 'ABSENT' ? 'warn' : 'bad'}
      />
    );
  }
  if (score?.score != null) return <span>{score.score}</span>;
  if (parseParts(row.exam_parts).includes(part)) return <span className="text-muted-foreground">Chưa thi</span>;
  if (row.retained_results?.[part]?.result === 'PASS') return <span className="text-muted-foreground">Bảo lưu</span>;
  return <span className="text-muted-foreground">—</span>;
}

/** Thang điểm và điểm đạt theo quy tắc đã ghim cho lần thi. */
function Thresholds({ row }: { row?: ExamCandidateView }) {
  const rule = ruleSnapshotView(row?.rule_snapshot ?? undefined);
  const parts = Object.keys(rule?.passScore ?? {});
  if (!rule || !parts.length) return null;
  return (
    <p className="text-xs text-muted-foreground">
      Điểm đạt:{' '}
      {orderParts(parts, rule.partOrder)
        .map((part) => `${partLabel(part)} ${rule.passScore[part]}${rule.maxScore[part] ? `/${rule.maxScore[part]}` : ''}`)
        .join(', ')}
      {rule.legalRef ? `. Theo ${rule.legalRef}` : ''}. Chỉnh ở Cài đặt.
    </p>
  );
}

function ScoreEntry({ candidate, onClose }: { candidate: ExamCandidateView; onClose: () => void }) {
  const session = useGetExamSession(candidate.session_id ?? '');
  if (session.isPending) return <Loading label="Đang mở kỳ thi..." />;
  if (session.isError || !session.data?.data)
    return <p role="alert" className="text-sm text-destructive">{getErrorMessage(session.error)}</p>;
  return <ResultDialog session={session.data.data} candidate={candidate} onClose={onClose} />;
}

export function EnrollmentExamHistory({
  enrollmentId,
  kind = 'all',
}: {
  enrollmentId: string;
  /** 'all' (mặc định) hiển thị cả hai nhóm; lọc riêng cho tab Tốt nghiệp/Sát hạch. */
  kind?: 'all' | 'GRADUATION' | 'OFFICIAL_EXAM';
}) {
  const q = useExamHistory(enrollmentId, { query: { retry: false } });
  const [entering, setEntering] = useState<ExamCandidateView | null>(null);
  const permissions = useAuthStore((s) => s.permissions);
  const role = useAuthStore((s) => s.user?.role);
  const canEnter = permissions.has('exam:manage') && !isEntityScopedRole(role) && !isAggregateOnlyRole(role);
  if (q.isPending) return <Loading label="Đang tải kết quả..." />;
  if (q.isError)
    return (
      <p role="alert" className="p-2 text-sm text-destructive">
        {getErrorMessage(q.error)}
      </p>
    );
  const all = q.data?.data ?? [];
  const section = (type: 'GRADUATION' | 'OFFICIAL_EXAM') => {
    const rows = all.filter((row) => row.session_type === type);
    const graduation = type === 'GRADUATION';
    if (!rows.length)
      return (
        <p className="p-2 text-sm text-muted-foreground">
          {graduation
            ? 'Chưa có dữ liệu tốt nghiệp. Thêm học viên vào kỳ kiểm tra tốt nghiệp trước, rồi nhập điểm tại đây.'
            : 'Chưa thi sát hạch.'}
        </p>
      );
    const parts = columnsOf(rows, type);
    return (
      <>
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted">
              <tr>
                {['Kỳ', 'Ngày', ...parts.map(partLabel), 'Kết luận', ...(canEnter ? [''] : [])].map((label, index) => (
                  <th key={index} className="whitespace-nowrap p-2">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t">
                  <td className="p-2">
                    {row.session_code ?? '—'}
                    {row.sbd && <div className="text-xs text-muted-foreground">SBD {row.sbd}</div>}
                  </td>
                  <td className="whitespace-nowrap p-2">{fmtDate(row.exam_date)}</td>
                  {parts.map((part) => <td key={part} className="whitespace-nowrap p-2"><PartCell row={row} part={part} /></td>)}
                  <td className="p-2">
                    {row.result_status
                      ? <StatusBadge label={RESULT_LABELS[row.result_status] ?? 'Chưa xác định'} tone={RESULT_TONE[row.result_status] ?? 'muted'} />
                      : <span className="text-muted-foreground">Chưa có kết quả</span>}
                  </td>
                  {canEnter && (
                    <td className="p-2 text-right">
                      <Button variant="outline" size="sm" onClick={() => setEntering(row)}>
                        {row.result_status ? 'Xem điểm' : 'Nhập điểm'}
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Thresholds row={rows[0]} />
      </>
    );
  };
  const official = all.filter((row) => row.session_type === 'OFFICIAL_EXAM');
  const outlook = latestOfficial(all)?.outlook;
  const theoryPass = firstTheoryPass(all);
  const feeDue = official.reduce((sum, row) => sum + (row.fee_amount ?? 0), 0);
  const feePaid = official.reduce((sum, row) => sum + (row.fee_paid ?? 0), 0);
  return (
    <div className="space-y-4">
      {kind !== 'OFFICIAL_EXAM' && (
        <div className="space-y-2">
          <h4 className="text-sm font-semibold">Tốt nghiệp</h4>
          {section('GRADUATION')}
        </div>
      )}
      {kind !== 'GRADUATION' && (
        <div className="space-y-2">
          <h4 className="text-sm font-semibold">Sát hạch</h4>
          {theoryPass && (
            <p className="rounded-md border border-primary/25 bg-primary/5 p-2 text-sm">
              Đạt lý thuyết lần đầu ngày {fmtDate(theoryPass)}.
            </p>
          )}
          {section('OFFICIAL_EXAM')}
          {outlook && (
            <div className="space-y-1 text-sm">
              <p>Còn phải thi: <b>{remainingText(all)}</b></p>
              {Object.entries(outlook.retained_until).map(([part, until]) => (
                <p key={part} className="text-muted-foreground">
                  {partLabel(part)} được bảo lưu đến hết ngày {fmtDate(until)}.
                </p>
              ))}
              {!!outlook.retained_expired.length && (
                <p className="text-warning">Hết hạn bảo lưu: {outlook.retained_expired.map(partLabel).join(', ')}.</p>
              )}
            </div>
          )}
          {feeDue > 0 && (
            <p className="text-sm">
              Lệ phí sát hạch: phải nộp <b>{fmtMoney(feeDue)}</b>, đã nộp <b>{fmtMoney(feePaid)}</b>
              {feeDue > feePaid && <span className="text-warning">, còn thiếu {fmtMoney(feeDue - feePaid)}</span>}
            </p>
          )}
        </div>
      )}
      {entering && <ScoreEntry key={entering.id} candidate={entering} onClose={() => setEntering(null)} />}
    </div>
  );
}
