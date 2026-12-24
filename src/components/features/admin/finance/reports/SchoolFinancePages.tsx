import { useState } from 'react';
import { usePeriodFinanceReport } from '@/api/endpoints/finance/finance';
import { usePublicAdmissionCatalog } from '@/api/admissions';
import { useAuthStore } from '@/stores/auth';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/shared/Field';
import { Loading } from '@/components/shared/Feedback';
import { CopyTableButton } from '@/components/shared/CopyTableButton';
import { printPages } from '@/lib/print';
import { getErrorMessage } from '@/utils/error';
import { customerPeriodMonths, customerPeriodTotals } from '@/lib/customer-period-report';
import { composition, kinds, money } from '../overview/overview-format';
import { vnYear } from '../overview/FinanceMonthlyChart';
import { FinanceReportsPage } from './FinanceReportsPage';
import '../../governance/school-governance.css';

type Report = NonNullable<ReturnType<typeof customerPeriodMonths>[number]>;
type Row = { label: string; value?: string; kind?: 'section' | 'total' };
const headers = ['Nội dung', 'Số tiền'];
const escape = (text: string) => text.replace(/[&<>]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char] ?? char);

function passThroughRows(months: Report[], field: 'collected' | 'remitted'): Row[] {
  const amounts = new Map<string, number>();
  for (const month of months) {
    for (const item of month.pass_through_items ?? []) {
      const label = kinds[item.kind] ?? kinds.OTHER;
      amounts.set(label, (amounts.get(label) ?? 0) + item[field]);
    }
  }
  return [...amounts].filter(([, amount]) => amount !== 0).sort((a, b) => b[1] - a[1])
    .map(([label, amount]) => ({ label, value: money(amount) }));
}

function section(label: string, rows: Row[], total: number): Row[] {
  return [{ label, kind: 'section' }, ...rows, { label: 'Cộng', value: money(total), kind: 'total' }];
}

function reportRows(report: Parameters<typeof customerPeriodTotals>[0], period: string): Row[] {
  const totals = customerPeriodTotals(report, period);
  const months = customerPeriodMonths(report, period);
  const category = (key: 'revenue_by_category' | 'expense_by_category', total: number) =>
    composition(months, key, total).map(({ label, amount }) => ({ label, value: money(amount) }));
  return [
    ...section('I. Doanh thu', category('revenue_by_category', totals.revenue), totals.revenue),
    ...section('II. Chi phí', category('expense_by_category', totals.expense), totals.expense),
    { label: 'III. Chênh lệch thu – chi', value: money(totals.net), kind: 'total' },
    ...section('IV. Tiền thu hộ đã thu', passThroughRows(months, 'collected'), totals.passIn),
    ...section('V. Tiền thu hộ đã nộp lại', passThroughRows(months, 'remitted'), totals.passOut),
    { label: 'VI. Công nợ phải thu từ nhà đầu tư (tính đến ngày lập)', value: money(report.receivable_debt), kind: 'total' },
  ];
}

export function SchoolFinanceReportPage() {
  const [year, setYear] = useState(vnYear);
  const [period, setPeriod] = useState('year');
  const [showComparison, setShowComparison] = useState(false);
  const perms = useAuthStore(s => s.permissions);
  const canRead = perms.has('finance:read');
  const canExport = ['data:export', 'board:report_download', 'owner:report_download'].some(p => perms.has(p));
  const query = usePeriodFinanceReport({ year, compare_year: year - 1, granularity: 'month' }, { query: { enabled: canRead && !showComparison } });
  const center = usePublicAdmissionCatalog().data?.data?.center;
  const names = [center?.parent_org, center?.name].flatMap(name => typeof name === 'string' && name.trim() ? [name.trim()] : []);
  const report = canRead && query.isSuccess ? query.data?.data : undefined;
  let rows: Row[] = [];
  let error = '';
  if (report) {
    try { rows = reportRows(report, period); } catch (cause) { error = getErrorMessage(cause); }
  }
  const label = period === 'year' ? `năm ${year}` : `${period.startsWith('q') ? 'quý' : 'tháng'} ${period.slice(1)}/${year}`;
  const title = `BÁO CÁO THU CHI ${label.toUpperCase()}`;
  const meta = `Đơn vị: đồng · Ngày lập ${new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())}`;
  const exportRows = rows.map(({ label, value }) => [label, value ?? '']);
  const print = () => void printPages(`<div class="print-page"><header style="text-align:center">${names.map(name => `<div>${escape(name)}</div>`).join('')}<h2>${escape(title)}</h2><p>${escape(meta)}</p></header><table class="print-table"><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(({ label, value, kind }) => `<tr${kind ? ' style="font-weight:bold"' : ''}><td>${escape(label)}</td><td style="text-align:right">${escape(value ?? '')}</td></tr>`).join('')}</tbody></table></div>`);
  return <section className="school-fidelity">
    <header className="ops-page-heading"><div><h1>Báo cáo tài chính</h1><p>Báo cáo thu chi theo kỳ để gửi Ban Giám hiệu, Hội đồng trường.</p></div>
      <div className="flex flex-wrap gap-2">
        {canRead && <Button variant="outline" aria-pressed={showComparison} onClick={() => setShowComparison(!showComparison)}>{showComparison ? 'Xem biểu báo cáo' : 'So sánh theo kỳ'}</Button>}
        {!showComparison && <>
          <Select aria-label="Năm báo cáo" className="w-36" value={year} onChange={e => setYear(Number(e.target.value))}>{Array.from({ length: 6 }, (_, i) => vnYear() - i).map(item => <option key={item}>{item}</option>)}</Select>
          <Select aria-label="Kỳ báo cáo" className="w-40" value={period} onChange={e => setPeriod(e.target.value)}><option value="year">Cả năm</option>{[1, 2, 3, 4].map(n => <option key={n} value={`q${n}`}>Quý {n}</option>)}{Array.from({ length: 12 }, (_, i) => i + 1).map(n => <option key={n} value={`m${n}`}>Tháng {n}</option>)}</Select>
          {canExport && rows.length > 0 && <><Button variant="outline" onClick={print}>In báo cáo</Button><CopyTableButton label="Sao chép sang Excel" headers={headers} rows={async () => exportRows} /></>}
        </>}
      </div>
    </header>
    {showComparison ? <FinanceReportsPage /> : !canRead ? <p role="alert">Chưa được cấp quyền đọc báo cáo.</p> : query.isPending ? <Loading /> : !rows.length ? <p role="alert">{error || getErrorMessage(query.error)}</p> : <article className="school-fidelity-card school-finance-paper">
      <header className="mb-4 text-center">{names.map((name, i) => <div key={i}>{name}</div>)}<h2>{title}</h2><p>{meta}</p></header>
      {rows.map(({ label, value, kind }, i) => kind === 'section' ? <h3 className="mt-4" key={i}>{label}</h3> : <div className={`school-fidelity-member ${kind === 'total' ? 'font-bold' : ''}`} key={i}><span>{kind === 'total' && label !== 'Cộng' ? `${label}:` : label}</span><span className="whitespace-nowrap">{value}</span></div>)}
    </article>}
  </section>;
}
