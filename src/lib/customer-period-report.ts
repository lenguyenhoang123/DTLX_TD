import type { PeriodFinanceReport200Data } from '@/api/models';

type Report = NonNullable<PeriodFinanceReport200Data>;

export function customerPeriodMonths(report: Report, period: string) {
  if (!/^(year|q[1-4]|m(?:[1-9]|1[0-2]))$/.test(period)) throw new Error('Kỳ báo cáo không hợp lệ.');
  // The API's month buckets are ordered from January to December.
  // Fail closed on a partial/quarterly response; do not report missing months as zero.
  if (report.granularity !== 'month' || report.periods.length !== 12) throw new Error('Chưa có đủ 12 tháng dữ liệu.');
  const start = period === 'year' ? 0 : period[0] === 'q' ? (Number(period.slice(1))-1)*3 : Number(period.slice(1))-1;
  const end = period === 'year' ? 12 : start + (period[0] === 'q' ? 3 : 1);
  return report.periods.slice(start, end);
}

export function customerPeriodTotals(report: Report, period: string) {
  const selected = customerPeriodMonths(report, period);
  const result = selected.reduce((r,p)=>{
    if (![p.revenue,p.expense,p.pass_through_in,p.pass_through_out].every(Number.isSafeInteger)) throw new Error('Số liệu báo cáo không hợp lệ.');
    r.revenue += p.revenue; r.expense += p.expense; r.passIn += p.pass_through_in; r.passOut += p.pass_through_out; return r;
  },{revenue:0,expense:0,passIn:0,passOut:0});
  return {...result,net:result.revenue-result.expense};
}
