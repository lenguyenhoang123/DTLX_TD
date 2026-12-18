import { useState } from 'react';
import { usePeriodFinanceReport, useGetBudgetReport } from '@/api/endpoints/finance/finance';
import { useAuthStore } from '@/stores/auth';
import { canAccessUserPage } from '@/auth/permissions';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/shared/Field';
import { Loading } from '@/components/shared/Feedback';
import { CopyTableButton } from '@/components/shared/CopyTableButton';
import { printPages, printTableHtml } from '@/lib/print';
import { fmtMoney } from '@/components/features/admin/format';
import { getErrorMessage } from '@/utils/error';
import { customerPeriodTotals } from '@/lib/customer-period-report';
import '../../governance/school-governance.css';

function YearSelect({year, onChange}: {year:number;onChange:(v:number)=>void}) {
  const now=new Date().getFullYear();
  return <Select value={String(year)} onChange={e=>onChange(Number(e.target.value))} aria-label="Năm báo cáo" className="w-36">
    {Array.from({length:6},(_,i)=>now+1-i).map(y=><option key={y} value={y}>{y}</option>)}
  </Select>;
}

export function SchoolFinanceOverviewPage() {
  const [year,setYear]=useState(new Date().getFullYear());
  const perms=useAuthStore(s=>s.permissions);
  const user=useAuthStore(s=>s.user);
  const canFinance=perms.has('finance:read');
  const canBudget=canAccessUserPage(user,'budgets',perms,'SCHOOL_ATTACHED');
  const report=usePeriodFinanceReport({year,compare_year:year-1,granularity:'month'},{query:{enabled:canFinance}});
  const budget=useGetBudgetReport({year},{query:{enabled:canBudget}});
  const d=canFinance&&report.isSuccess?report.data?.data:undefined;
  const b=canBudget&&budget.isSuccess?budget.data?.data:undefined;
  const metrics=[
    ['Doanh thu năm '+year,d?.operating_revenue,'Không gồm thu hộ'],
    ['Chi phí năm '+year,d?.operating_expense,'Không gồm nộp hộ'],
    ['Chênh lệch thu – chi',d?.operating_net,d&&d.operating_revenue!==0?'Tỷ suất '+Math.round(d.operating_net/d.operating_revenue*100)+'%':''],
    ['Tồn quỹ (gồm tiền thu hộ đang giữ)',d?.cash_balance,''],
    ['Thu hộ đã thu',d?.pass_through_in,d?'Đã nộp lại '+fmtMoney(d.pass_through_out):''],
    ['Thu hộ đang giữ, phải nộp',d?.pass_through_held,''],
    ['Công nợ phải thu',d?.receivable_debt,'Tổng hợp; không hiển thị dữ liệu cá nhân'],
    ['Khoản chi chờ duyệt',undefined,d?'Tổng tiền '+fmtMoney(d.pending_approval_sum)+'; API chưa trả số khoản':''],
  ] as const;
  const periods=d?.periods??[];
  const max=Math.max(1,...periods.flatMap(p=>[p.revenue,p.expense]));
  return <section className="school-fidelity">
    <header className="ops-page-heading"><div><h1>Tổng quan tài chính</h1><p>Số liệu tài chính tổng hợp, chỉ xem. Tiền thu hộ tách riêng, không tính vào doanh thu.</p></div><YearSelect year={year} onChange={setYear}/></header>
    {!canFinance?<p role="alert">Tài khoản chưa được cấp quyền đọc báo cáo tài chính.</p>:report.isPending?<Loading/>:report.isError||!d?<p role="alert">{getErrorMessage(report.error)}</p>:<>
      <div className="school-fidelity-kpis">{metrics.map(([label,value,hint])=><div className="school-fidelity-card school-fidelity-kpi" key={label}><span>{label}</span><strong>{value==null?'—':fmtMoney(value)}</strong><small>{hint}</small></div>)}</div>
      <div className="school-fidelity-pair">
        <section className="school-fidelity-card"><h2>Doanh thu và chi phí theo tháng (không gồm thu hộ)</h2>
          <div className="school-finance-chart" role="img" aria-label="Biểu đồ doanh thu và chi phí theo tháng"><div className="school-finance-legend"><span>Doanh thu</span><span>Chi phí</span></div><div className="school-finance-bars">{periods.map((p,i)=><div key={p.label} title={p.label+': '+fmtMoney(p.revenue)+' / '+fmtMoney(p.expense)}><div className="school-finance-bar-pair"><i style={{height:Math.max(0,p.revenue)/max*100+'%'}}/><i style={{height:Math.max(0,p.expense)/max*100+'%'}}/></div><small>{i+1}</small></div>)}</div></div>
          <details><summary>Bảng số liệu theo tháng</summary><table className="school-finance-table"><thead><tr><th>Tháng</th><th>Doanh thu</th><th>Chi phí</th><th>Chênh lệch</th></tr></thead><tbody>{periods.map(p=><tr key={p.label}><td>{p.label}</td><td>{fmtMoney(p.revenue)}</td><td>{fmtMoney(p.expense)}</td><td>{fmtMoney(p.net_operating)}</td></tr>)}</tbody></table></details>
        </section>
        <section className="school-fidelity-card"><h2>Ngân sách cần chú ý</h2>{!canBudget?<p className="school-fidelity-muted">Tài khoản chưa có quyền mở ngân sách.</p>:budget.isPending?<Loading/>:!b?<p role="alert">Chưa tải được ngân sách.</p>:!b.configured?<p>Chưa lập dự toán năm.</p>:<>{b.lines.filter(l=>l.planned_amount>0).map(l=><div className="school-fidelity-member" key={l.category}><span>{l.label}<small className="block">{l.status_label}</small></span><b>{fmtMoney(l.actual_amount)} / {fmtMoney(l.planned_amount)}</b></div>)}</>}
        </section>
      </div>
    </>}
  </section>;
}

export function SchoolFinanceReportPage() {
  const [year,setYear]=useState(new Date().getFullYear());
  const [period,setPeriod]=useState('year');
  const perms=useAuthStore(s=>s.permissions);
  const canRead=perms.has('finance:read');
  const canExport=perms.has('data:export')||perms.has('board:report_download')||perms.has('owner:report_download');
  const q=usePeriodFinanceReport({year,compare_year:year-1,granularity:'month'},{query:{enabled:canRead}});
  const rep=canRead&&q.isSuccess?q.data?.data:undefined;
  let totals:ReturnType<typeof customerPeriodTotals>|undefined;
  let error='';
  if(rep)try{totals=customerPeriodTotals(rep,period)}catch(e){error=getErrorMessage(e)}
  const label=period==='year'?'năm '+year:(period[0]==='q'?'quý ':'tháng ')+period.slice(1)+'/'+year;
  const rows=totals?[
    ['I. Doanh thu',fmtMoney(totals.revenue)],
    ['II. Chi phí',fmtMoney(totals.expense)],
    ['III. Chênh lệch thu – chi',fmtMoney(totals.net)],
    ['IV. Tiền thu hộ đã thu',fmtMoney(totals.passIn)],
    ['V. Tiền thu hộ đã nộp lại',fmtMoney(totals.passOut)],
  ]:[];
  return <section className="school-fidelity">
    <header className="ops-page-heading"><div><h1>Báo cáo tài chính</h1><p>Báo cáo thu chi theo kỳ để gửi Ban Giám hiệu, Hội đồng trường.</p></div><div className="flex flex-wrap gap-2">
      <YearSelect year={year} onChange={setYear}/>
      <Select className="w-40" aria-label="Kỳ báo cáo" value={period} onChange={e=>setPeriod(e.target.value)}><option value="year">Cả năm</option>{[1,2,3,4].map(n=><option key={'q'+n} value={'q'+n}>Quý {n}</option>)}{Array.from({length:12},(_,i)=>i+1).map(n=><option key={'m'+n} value={'m'+n}>Tháng {n}</option>)}</Select>
      {canExport&&totals&&<><Button variant="outline" onClick={()=>void printPages(printTableHtml({title:'BÁO CÁO THU CHI '+label.toUpperCase(),headers:['Nội dung','Số tiền'],rows,draftNote:'Bản tổng hợp: chưa có chi tiết theo danh mục.'}))}>In báo cáo</Button><CopyTableButton label="Sao chép sang Excel" headers={['Nội dung','Số tiền']} rows={()=>Promise.resolve(rows)}/></>}
    </div></header>
    {!canRead?<p role="alert">Chưa được cấp quyền đọc báo cáo.</p>:q.isPending?<Loading/>:!totals?<p role="alert">{error||getErrorMessage(q.error)}</p>:<article className="school-fidelity-card school-finance-paper">
      <h2 className="text-center">BÁO CÁO THU CHI {label.toUpperCase()}</h2>
      {rows.map(([title,value])=><section key={title}><h3>{title}</h3><div className="school-fidelity-member"><span>Cộng</span><b>{value}</b></div></section>)}
      <h3>VI. Công nợ phải thu từ nhà đầu tư</h3><p className="school-fidelity-muted">Chưa có tổng riêng công nợ nhà đầu tư trong hợp đồng API này.</p>
      <p className="school-fidelity-muted">Bản tổng hợp, chưa có phân rã theo từng danh mục thu/chi như mẫu khách hàng.</p>
    </article>}
  </section>;
}
