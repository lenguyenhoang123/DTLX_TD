import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useGetBudgetReport, usePeriodFinanceReport } from '@/api/endpoints/finance/finance';
import { useOrgModel } from '@/auth/org-meta';
import { canAccessUserPage, isAggregateOnlyRole, isOrgLevelRole } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/shared/Field';
import { FinanceMonthlyChart, vnYear } from './FinanceMonthlyChart';
import { FinanceOverviewDetails } from './FinanceOverviewDetails';
import { FinanceBreakdown, OverviewTable } from './FinanceBreakdown';
import { comparison, missing, money, number, unavailable } from './overview-format';
import '../../governance/school-governance.css';
import './overview.css';

export function FinanceOverviewPage({ path }: { path: (page: string) => string }) {
  const [year, setYear] = useState(vnYear);
  const user = useAuthStore(s => s.user);
  const perms = useAuthStore(s => s.permissions);
  const model = useOrgModel();
  const aggregate = isAggregateOnlyRole(user?.role);
  const orgLevel = isOrgLevelRole(user?.role);
  const financeDetail = perms.has('owner:finance_detail') || perms.has('board:finance_detail');
  const canRead = perms.has('finance:read') && (aggregate || orgLevel || perms.has('finance:write') || financeDetail);
  const canOpen = (page: string) => canAccessUserPage(user, page, perms, model);
  const canBudget = canRead && canOpen('budgets');
  const canDetails = canRead && (!aggregate || financeDetail);
  const reportQuery = usePeriodFinanceReport({ year, compare_year: year - 1, granularity: 'month' }, { query: { enabled: canRead } });
  const budgetQuery = useGetBudgetReport({ year }, { query: { enabled: canBudget } });
  const report = canRead ? reportQuery.data?.data : undefined;
  const budget = canBudget ? budgetQuery.data?.data : undefined;
  const fallback = !canRead ? unavailable : reportQuery.isPending ? 'Đang tải số liệu…' : missing;
  const lines = budget?.lines.filter(line => ['OVER_BUDGET', 'FASTER_THAN_PLAN', 'SLOWER_THAN_PLAN'].includes(line.status)) ?? [];
  const pendingUrl = `${path('vouchers')}?approval_status=PENDING`;
  const income = report?.operating_revenue;
  const net = report?.operating_net;
  const movement = report?.cash_opening != null && report.cash_closing != null ? report.cash_closing - report.cash_opening : null;
  const metrics = [
    ['Doanh thu', income, comparison(income, report?.compare_revenue)],
    ['Chi phí', report?.operating_expense, comparison(report?.operating_expense, report?.compare_expense)],
    ['Chênh lệch thu – chi', net, `${income && net != null ? `Tỷ suất ${number(net / income * 100)}% · ` : ''}${comparison(net, report?.compare_net)}`],
    ['Công nợ phải thu', report?.receivable_debt, ''],
    ['Thu hộ đang giữ', report?.pass_through_held, ''],
    ['Tồn quỹ cuối năm', report?.cash_closing, movement == null ? missing : `Đầu năm ${money(report?.cash_opening)} · ${movement < 0 ? '↓' : movement > 0 ? '↑' : '→'} ${money(Math.abs(movement))} trong năm`],
  ] as const;
  return <main className="school-fidelity finance-overview space-y-4">
    <header className="ops-page-heading"><h1>Tổng quan tài chính</h1><div className="flex items-center gap-2">
      <Select className="w-36 shrink-0" aria-label="Năm báo cáo" value={String(year)} onChange={e => setYear(Number(e.target.value))}>{Array.from({length: 6}, (_, i) => vnYear() - i).map(item => <option key={item}>{item}</option>)}</Select>
      {canOpen('transactions') ? <Button variant="outline" asChild><Link to={path('transactions')}>Sổ thu chi</Link></Button> : <Button variant="outline" disabled>Sổ thu chi</Button>}
      {canBudget ? <Button variant="outline" asChild><Link to={path('budgets')}>Ngân sách</Link></Button> : <Button variant="outline" disabled>Ngân sách</Button>}
    </div></header>
    <section className="school-fidelity-card flex items-center justify-between gap-3" aria-label="Khoản chi chờ duyệt">
      <strong>{report ? `${number(report.pending_approval_count)} khoản chi chờ duyệt · ${money(report.pending_approval_sum)}` : `Khoản chi chờ duyệt · ${fallback}`}</strong>
      {canOpen('vouchers') ? <Button variant="outline" asChild><Link to={pendingUrl}>Xem</Link></Button> : <Button variant="outline" disabled>Xem</Button>}
    </section>
    <div className="grid grid-cols-3 gap-3">{metrics.map(([label, value, hint]) => <section key={label} className="school-fidelity-card school-fidelity-kpi"><h2>{label}</h2><strong>{report ? money(value) : fallback}</strong>{report && hint && <small>{hint}</small>}</section>)}</div>
    <div className="school-fidelity-pair">
      <section className="school-fidelity-card min-w-0"><h2>Doanh thu và chi phí theo tháng</h2>{report ? <>
        {report.periods.some(period => period.revenue || period.expense) ? <FinanceMonthlyChart showTable={false} year={year} months={report.periods.map((period, index) => ({ month: index + 1, income: period.revenue, expense: period.expense }))} /> : <p>Không có phát sinh</p>}
        <details><summary>Bảng số liệu theo tháng</summary><OverviewTable headings={['Tháng', 'Doanh thu', 'Chi phí', 'Chênh lệch']} rows={report.periods.map(period => [period.label, money(period.revenue), money(period.expense), money(period.net_operating)])} /></details>
      </> : <p>{fallback}</p>}</section>
      <section className="school-fidelity-card min-w-0"><h2>Ngân sách cần chú ý</h2>{!canBudget ? <p>{unavailable}</p> : !budget ? <p>{budgetQuery.isPending ? 'Đang tải số liệu…' : missing}</p> : !budget.configured ? <p>Chưa lập dự toán năm</p> : !lines.length ? <p>Không có khoản cần chú ý</p> : lines.map(line => <div key={`${line.direction}:${line.category}`} className="school-fidelity-member gap-3">
        <div><strong>{line.label}</strong><small className={`block ${line.status === 'OVER_BUDGET' ? 'text-destructive' : line.status === 'SLOWER_THAN_PLAN' ? 'text-warning' : 'text-primary'}`}>{line.status_label} · {number(line.completion_pct)}%</small></div>
        <div className="text-right">{money(line.actual_amount)} / {money(line.planned_amount)}<small className="block">{line.actual_amount > line.planned_amount ? `Vượt ${money(line.actual_amount - line.planned_amount)}` : `Tiến độ dự kiến ${number(line.expected_pct)}%`}</small></div>
      </div>)}</section>
    </div>
    <FinanceBreakdown report={report} fallback={fallback} showNames={!aggregate || financeDetail || perms.has('owner:debt_view') || perms.has('board:debt_view')} />
    <FinanceOverviewDetails key={year} path={path} canOpen={canOpen} year={year} enabled={canDetails} />
  </main>;
}

