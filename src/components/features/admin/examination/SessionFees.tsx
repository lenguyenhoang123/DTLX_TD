import { useMemo, useState } from 'react';
import type { ExamFeeRow } from '@/api/models';
import { CopyTableButton } from '@/components/shared/CopyTableButton';
import { Button } from '@/components/ui/button';
import { fmtMoney } from '@/components/features/admin/format';
import { FEE_KINDS, groupFees, parseParts, partLabel } from './exam-meta';

const content = (row: ExamFeeRow) =>
  [FEE_KINDS[row.fee_kind ?? ''] ?? 'Lệ phí', parseParts(row.exam_parts ?? undefined).map(partLabel).join(', ')]
    .filter(Boolean)
    .join(': ');

/** Công nợ lệ phí theo giáo viên và nhà đầu tư, thu từng khoản tại chỗ. */
export function SessionFees({ rows, pending, canCollect, onPay }: {
  rows: readonly ExamFeeRow[];
  pending: boolean;
  canCollect: boolean;
  onPay: (row: ExamFeeRow) => void;
}) {
  const [showPaid, setShowPaid] = useState(false);
  const owing = useMemo(() => rows.filter((row) => (row.debt ?? 0) > 0), [rows]);
  const groups = groupFees(showPaid ? rows : owing);
  const byKind = Object.entries(FEE_KINDS).flatMap(([kind, label]) => {
    const debt = owing.filter((row) => row.fee_kind === kind).reduce((sum, row) => sum + (row.debt ?? 0), 0);
    return debt ? [[label, debt] as const] : [];
  });
  const total = owing.reduce((sum, row) => sum + (row.debt ?? 0), 0);
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[...byKind, ['Tổng còn phải thu', total] as const].map(([label, value]) => (
          <div key={label} className="rounded-md border bg-card p-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-lg font-semibold">{fmtMoney(value)}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <CopyTableButton
          label="Sao chép danh sách chưa đóng theo giáo viên"
          scope="filtered"
          headers={['Giáo viên', 'Nhà đầu tư', 'SBD', 'Học viên', 'Khoản', 'Còn nợ']}
          rows={() =>
            groupFees(owing).flatMap((group) =>
              group.rows.map((row) => [
                row.instructor_name || 'Chưa gán giáo viên',
                row.investor_name ?? '',
                row.sbd ?? '',
                `${row.student_code ?? ''} ${row.full_name ?? ''}`.trim(),
                content(row),
                row.debt ?? 0,
              ]),
            )
          }
        />
        <label className="ui-check-label">
          <input type="checkbox" className="ui-checkbox" checked={showPaid} onChange={(e) => setShowPaid(e.target.checked)} />
          <span>Hiện cả người đã đóng</span>
        </label>
      </div>
      {groups.map((group) => (
        <section key={group.key} className="rounded-lg border bg-card p-4">
          <div className="mb-2 flex justify-between gap-3 font-semibold">
            <h4>{group.label}</h4>
            <span>{fmtMoney(group.debt)}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th className="p-2">SBD</th>
                  <th className="p-2">Học viên</th>
                  <th className="p-2">Khoản</th>
                  <th className="p-2 text-right">Phải thu</th>
                  <th className="p-2 text-right">Đã thu</th>
                  <th className="p-2 text-right">Còn nợ</th>
                  {canCollect && <th className="p-2" />}
                </tr>
              </thead>
              <tbody>
                {group.rows.map((row) => (
                  <tr key={row.candidate_id} className="border-t">
                    <td className="p-2 font-mono">{row.sbd ?? '—'}</td>
                    <td className="p-2">
                      <b>{row.full_name}</b> <span className="text-xs text-muted-foreground">{row.student_code}</span>
                    </td>
                    <td className="p-2">{content(row)}</td>
                    <td className="p-2 text-right">{fmtMoney(row.fee_amount)}</td>
                    <td className="p-2 text-right">{fmtMoney(row.fee_paid)}</td>
                    <td className="p-2 text-right font-semibold">{fmtMoney(row.debt)}</td>
                    {canCollect && (
                      <td className="p-2 text-right">
                        {(row.debt ?? 0) > 0 && (
                          <Button variant="outline" size="sm" onClick={() => onPay(row)}>Đã thu</Button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      {!pending && !groups.length && (
        <p className="rounded-md border bg-card p-4 text-sm text-muted-foreground">
          {rows.length ? 'Đã thu đủ lệ phí của kỳ này.' : 'Chưa có dữ liệu lệ phí.'}
        </p>
      )}
    </div>
  );
}
