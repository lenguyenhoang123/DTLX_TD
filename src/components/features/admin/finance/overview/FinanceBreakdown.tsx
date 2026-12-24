import type { PeriodFinanceReport200Data as Report } from '@/api/models';
import { composition, kinds, missing, money, number } from './overview-format';

export function OverviewTable({ headings, rows }: { headings: string[]; rows: string[][] }) {
  if (!rows.length) return <p>Không có phát sinh</p>;
  return <div className="ops-mini-table overflow-x-auto"><table className="w-full"><thead><tr>{headings.map((label, i) => <th key={label} className={i ? 'p-2 text-right' : 'p-2 text-left'}>{label}</th>)}</tr></thead><tbody>
    {rows.map((row, i) => <tr className="border-t" key={i}>{row.map((value, j) => <td key={j} className={j ? 'p-2 text-right tabular-nums' : 'p-2'}>{value}</td>)}</tr>)}
  </tbody></table></div>;
}

export function FinanceBreakdown({ report, fallback, showNames }: { report?: Report; fallback: string; showNames: boolean }) {
  return <>
    <section className="school-fidelity-card"><h2>Công nợ phải thu theo nhà đầu tư</h2>{report ? <>
      <p className="mb-3">{number(report.receivable_debtor_count)} nhà đầu tư còn nợ · {money(report.receivable_debt)}</p>
      {showNames && report.receivables_by_investor && <OverviewTable headings={['Nhà đầu tư', 'Còn nợ']} rows={report.receivables_by_investor.map(row => [row.investor_id ? [row.investor_code, row.full_name].filter(Boolean).join(' — ') || missing : 'Chưa gắn nhà đầu tư', money(row.amount)])} />}
    </> : <p>{fallback}</p>}</section>
    <div className="school-fidelity-pair">{(['revenue_by_category', 'expense_by_category'] as const).map(key => {
      const revenue = key === 'revenue_by_category';
      const total = revenue ? report?.operating_revenue : report?.operating_expense;
      return <section key={key} className="school-fidelity-card min-w-0"><h2>{revenue ? 'Cơ cấu doanh thu' : 'Cơ cấu chi phí'}</h2>{report && total != null ? <OverviewTable headings={['Nhóm', 'Số tiền', 'Tỷ trọng']} rows={total === 0 ? [] : composition(report.periods, key, total).map(({label, amount, share}) => [label, money(amount), share == null ? missing : `${number(share)}%`])} /> : <p>{fallback}</p>}</section>;
    })}</div>
    <section className="school-fidelity-card"><h2>Thu hộ và nộp hộ</h2>{report?.pass_through_items ? <OverviewTable headings={['Khoản', 'Đã thu', 'Đã nộp', 'Đang giữ']} rows={report.pass_through_items.map(row => [kinds[row.kind] ?? 'Khoản thu hộ khác', money(row.collected), money(row.remitted), money(row.held)])} /> : <p>{fallback}</p>}</section>
    <section className="school-fidelity-card"><h2>Hoạt động</h2>{report?.activity ? <dl className="grid grid-cols-5 gap-3">
      {[
        ['Đang học', number(report.activity.students_in_training)], ['Chờ sát hạch', number(report.activity.waiting_exam)], ['Đang thi lại', number(report.activity.retake)],
        ['Tỷ lệ đạt kỳ gần nhất', report.activity.latest_pass_rate == null ? missing : `${number(report.activity.latest_pass_rate)}%`],
        ['Lưu lượng theo giáo viên', report.activity.flow_used == null || report.activity.flow_allowed == null ? missing : `${number(report.activity.flow_used)} / ${number(report.activity.flow_allowed)}`],
      ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd className="text-lg font-semibold">{value}</dd></div>)}
    </dl> : <p>{fallback}</p>}</section>
  </>;
}
