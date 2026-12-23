import { Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { useExamHistory, useListExamSessions } from '@/api/endpoints/examination/examination';
import { StatusBadge } from '@/components/features/admin/common';
import { fmtDate } from '@/components/features/admin/format';
import { partLabel, PART_RESULT_LABELS } from '@/components/features/admin/examination/exam-meta';
import { statusLabel } from '@/lib/audit-labels';

const examPartLabel = partLabel;

function examResultLabel(result?: string | null) {
  if (!result) return '—';
  return PART_RESULT_LABELS[result] ?? statusLabel(result) ?? 'Chưa xác định';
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
  const sessions = useListExamSessions({ per_page: 100 });
  const sessionById = new Map(
    (sessions.data?.data ?? []).map((s) => [s.id, s]),
  );
  if (q.isPending) return <Loading label="Đang tải kết quả..." />;
  if (q.isError)
    return (
      <p role="alert" className="p-2 text-sm text-destructive">
        {getErrorMessage(q.error)}
      </p>
    );
  const rows = q.data?.data ?? [];
  if (!rows.length)
    return (
      <p className="p-2 text-sm text-muted-foreground">
        {kind === 'GRADUATION' ? 'Chưa có dữ liệu tốt nghiệp.' :
          kind === 'OFFICIAL_EXAM' ? 'Chưa có dữ liệu sát hạch.' : 'Chưa có dữ liệu tốt nghiệp hoặc sát hạch.'}
      </p>
    );
  const grad = rows.filter((r) => r.session_type === 'GRADUATION');
  const official = rows.filter((r) => r.session_type === 'OFFICIAL_EXAM');
  const renderRow = (c: (typeof rows)[number]) => {
    const sess = c.session_id ? sessionById.get(c.session_id) : undefined;
    const scores = c.scores ?? {};
    const entries = Object.entries(scores);
    const remaining = entries
      .filter(([, v]) => v.result && v.result !== 'PASS')
      .map(([k]) => examPartLabel(k));
    return (
      <div key={c.id} className="border-b py-2 text-sm last:border-none">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            label={examResultLabel(c.result_status)}
            tone={
              c.result_status === 'PASS'
                ? 'good'
                : c.result_status === 'FAIL'
                  ? 'bad'
                  : 'muted'
            }
          />
          {sess?.exam_date && <span>{fmtDate(sess.exam_date)}</span>}
          {sess?.name && (
            <span className="text-muted-foreground">{sess.name}</span>
          )}
          {c.sbd && <span>SBD {c.sbd}</span>}
        </div>
        {entries.length > 0 && (
          <p className="mt-1 text-muted-foreground">
            {entries
              .map(([k, v]) =>
                `${examPartLabel(k)}: ${v.score ?? '—'} (${examResultLabel(v.result)})`,
              )
              .join(' · ')}
          </p>
        )}
        {remaining.length > 0 && (
          <p className="mt-1 text-warning">
            Phần còn phải thi: {remaining.join(', ')}
          </p>
        )}
        {(c.fee_amount ?? 0) > 0 && (
          <p className="mt-1 text-muted-foreground">
            Lệ phí thi lại: phải nộp {(c.fee_amount ?? 0).toLocaleString('vi-VN')}đ · đã nộp{' '}
            {(c.fee_paid ?? 0).toLocaleString('vi-VN')}đ
          </p>
        )}
      </div>
    );
  };
  // ORM-062 — tổng hợp phí thi lại của riêng HV trong hồ sơ.
  const feeDue = official.reduce((s, c) => s + (c.fee_amount ?? 0), 0);
  const feePaid = official.reduce((s, c) => s + (c.fee_paid ?? 0), 0);
  return (
    <div className="space-y-3">
      {kind !== 'OFFICIAL_EXAM' && (
        <div>
          <h4 className="text-sm font-semibold">Tốt nghiệp</h4>
          {grad.length ? (
            grad.map(renderRow)
          ) : (
            <p className="text-sm text-muted-foreground">Chưa có dữ liệu tốt nghiệp.</p>
          )}
        </div>
      )}
      {kind !== 'GRADUATION' && (
        <div>
          <h4 className="text-sm font-semibold">Sát hạch</h4>
          {official.length ? (
            official.map(renderRow)
          ) : (
            <p className="text-sm text-muted-foreground">Chưa có dữ liệu sát hạch.</p>
          )}
          {official.length > 0 && (
            <p className="mt-1 text-sm">
              Tiền thi lại: phải nộp <b>{feeDue.toLocaleString('vi-VN')}đ</b> · đã nộp{' '}
              <b>{feePaid.toLocaleString('vi-VN')}đ</b>
              {feeDue > feePaid && (
                <span className="text-warning">
                  {' '}
                  — còn thiếu {(feeDue - feePaid).toLocaleString('vi-VN')}đ
                </span>
              )}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
