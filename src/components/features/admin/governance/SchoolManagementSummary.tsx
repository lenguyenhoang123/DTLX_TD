import { Link } from 'react-router-dom';
import { useDashboardOverview, useDashboardExam } from '@/api/endpoints/dashboard/dashboard';
import { useAlerts, useListOrgUnits, useWorkSummary } from '@/api/endpoints/governance/governance';
import { useListOnlineAdmissions } from '@/api/admissions';
import { useAuthStore } from '@/stores/auth';
import { canAccessUserPage } from '@/auth/permissions';
import { StatusBadge } from '@/components/features/admin/common';
import { SchoolMembers } from './SchoolCouncilSummary';
import { ImportantChangesCard } from '@/components/features/admin/operations/audit/ImportantChangesCard';
import { fmtDate, fmtMoney } from '../format';
import { readSchoolSupervision, latestResultSession } from '@/lib/school-supervision';
import './school-governance.css';

const display=(v: number | string | null | undefined)=>v==null?'—':typeof v==='number'?v.toLocaleString('vi-VN'):v;

function useSchoolManagementFacts() {
  const perms=useAuthStore(s=>s.permissions);
  const canDash=perms.has('dashboard:read');
  const canAdmission=perms.has('admission:read')&&perms.has('student:read');
  const canGovernance=perms.has('task:read')||perms.has('resolution:read')||perms.has('task:update');
  const canWorkSummary=canDash||canGovernance||perms.has('org:read');
  const overview=useDashboardOverview({}, {query:{enabled:canDash}});
  const exam=useDashboardExam({}, {query:{enabled:canDash}});
  const admissions=useListOnlineAdmissions({per_page:1},canAdmission);
  const alerts=useAlerts({query:{enabled:canGovernance}});
  const work=useWorkSummary({query:{enabled:canWorkSummary}});
  const d=canDash&&overview.isSuccess?overview.data?.data:undefined;
  const counts=d?.training?.by_workflow_step as Record<string,number>|undefined;
  const supervision=readSchoolSupervision(d);
  const latest=supervision ? supervision.latest_confirmed_session : latestResultSession(canDash&&exam.isSuccess?exam.data?.data?.pass_rate??[]:[]);
  const summary=canAdmission&&admissions.isSuccess?admissions.data?.data.summary:undefined;
  return {d,counts,latest,supervision,active:supervision?.students_in_training ?? (counts?[1,2,3,4,5].reduce((n,i)=>n+(counts[String(i)]??0),0):undefined),
    waiting:summary?summary.pending+summary.supplemented:undefined,
    overdue:summary?.overdue,
    flow:d?.flow,
    alerts:canGovernance&&alerts.isSuccess?alerts.data?.data:undefined, alertsError:alerts.isError||!canGovernance,
    work:canWorkSummary&&work.isSuccess?work.data?.data:undefined,
    workLoading:canWorkSummary&&work.isLoading, workError:canWorkSummary&&work.isError};
}

function Kpis({items}:{items:ReadonlyArray<readonly [string,number|string|undefined|null,string?]>}) {
  return <div className="school-fidelity-kpis">{items.map(([label,value,hint])=><div key={label} className="school-fidelity-card school-fidelity-kpi"><span>{label}</span><strong>{display(value)}</strong>{hint&&<small>{hint}</small>}</div>)}</div>;
}

type WaitLevel='bad'|'warn';
type WaitItem={level:WaitLevel;text:string;route?:string;query?:string};

function WaitRow({item,path,can}:{item:WaitItem;path:(page:string)=>string;can:(route:string)=>boolean}) {
  return <div className="school-fidelity-member">
    <span style={{display:'flex',gap:8,alignItems:'flex-start'}}>
      <StatusBadge label={item.level==='bad'?'Gấp':'Chú ý'} tone={item.level}/>
      <span>{item.text}</span>
    </span>
    {item.route&&can(item.route)&&<Link to={path(item.route)+(item.query??'')}>Xem</Link>}
  </div>;
}

export function SchoolManagementSummary({path}:{path:(page:string)=>string}) {
  const f=useSchoolManagementFacts();
  const perms=useAuthStore(s=>s.permissions);
  const user=useAuthStore(s=>s.user);
  const org=useListOrgUnits({members:'true'},{query:{enabled:perms.has('org:read')}});
  const can=(route:string)=>canAccessUserPage(user,route,perms,'SCHOOL_ATTACHED');
  const firstAllowed=(...routes:string[])=>routes.find(r=>can(r));
  const ws=f.work;
  const wait:WaitItem[]=[];
  (f.alerts?.resolutions??[]).filter(r=>r.overdue).forEach(r=>wait.push({level:'bad',text:`Nghị quyết quá hạn: ${r.title} · ${fmtDate(r.due_date)}`,route:'school-council'}));
  (f.alerts?.tasks??[]).forEach(t=>wait.push({level:t.overdue?'bad':'warn',text:`${t.title} · ${fmtDate(t.due_date)}${t.overdue?' (quá hạn)':' (sắp hạn)'}`,route:'tasks'}));
  if(f.waiting!=null&&f.waiting>0)wait.push({level:'warn',text:`${f.waiting} hồ sơ online chờ xử lý`,route:'online-admissions'});
  if(f.overdue!=null&&f.overdue>0)wait.push({level:'warn',text:`${f.overdue} hồ sơ online tồn quá 3 ngày`,route:'online-admissions',query:'?overdue=1'});
  if(ws?.report1_to_sign)wait.push({level:'bad',text:`${ws.report1_to_sign} Báo cáo 1 chờ ký duyệt`,route:'courses'});
  if(ws?.spending_pending?.count)wait.push({level:'warn',text:`${ws.spending_pending.count} khoản chi chờ duyệt · ${fmtMoney(ws.spending_pending.amount)}`,route:firstAllowed('vouchers','expenses')});
  if(ws?.vehicles_permit_expired)wait.push({level:'warn',text:`${ws.vehicles_permit_expired} xe đã hết hạn giấy phép tập lái`,route:'inspections'});
  if(ws?.upcoming_exam_unpaid)wait.push({level:'warn',text:`${ws.upcoming_exam_unpaid} thí sinh chưa nộp đủ lệ phí${ws.upcoming_exam?` kỳ ${ws.upcoming_exam.code}`:''}`,route:'exams'});
  if(ws?.upcoming_exam)wait.push({level:'warn',text:`Kỳ sát hạch ${ws.upcoming_exam.code} ngày ${fmtDate(ws.upcoming_exam.date)}: ${ws.upcoming_exam.candidates} thí sinh`,route:'exams'});
  return <div className="school-fidelity">
    <Kpis items={[
      [f.supervision?'Học viên đang đào tạo':'Lượt ghi danh đang đào tạo',f.active,'Từ tiếp nhận đến xét tốt nghiệp'],
      ['Tỷ lệ đạt kỳ gần nhất',f.latest?.pass_rate==null?undefined:Math.round(f.latest.pass_rate)+'%',f.supervision?'Kỳ đã chốt':'Kỳ đã có kết quả'],
      ['Chi chờ duyệt',ws?.spending_pending?.count,ws?.spending_pending?fmtMoney(ws.spending_pending.amount):undefined],
      ['Cảnh báo gấp',ws?.urgent_alerts],
    ]}/>
    <ImportantChangesCard path={path} />
    <div className="school-fidelity-pair">
      <section className="school-fidelity-card"><h2>Việc chờ Ban Giám hiệu</h2>
        {f.alertsError?<p className="school-fidelity-muted">Chưa tải được cảnh báo quản trị.</p>:null}
        {f.workError?<p className="school-fidelity-muted">Chưa tải được số liệu việc chờ.</p>:null}
        {wait.map((item,i)=><WaitRow key={`${item.text}-${i}`} item={item} path={path} can={can}/>)}
        {wait.length===0&&!f.alertsError&&!f.workLoading&&!f.workError&&<p className="school-fidelity-muted">Không có việc chờ xử lý.</p>}
      </section>
      <SchoolMembers title="Thành viên và phân công" units={perms.has('org:read')&&org.isSuccess?org.data?.data:undefined} kind="EXECUTIVE" unavailable={!perms.has('org:read')||!org.isSuccess}/>
    </div>
    <h2>Giao việc cho Trung tâm Đào tạo lái xe</h2>
  </div>;
}

export function SchoolCenterPage({path}:{path:(page:string)=>string}) {
  const f=useSchoolManagementFacts();
  const perms=useAuthStore(s=>s.permissions);
  const user=useAuthStore(s=>s.user);
  const can=(route:string)=>canAccessUserPage(user,route,perms,'SCHOOL_ATTACHED');
  const resources=f.d?.resources;
  const training=f.d?.training;
  const ws=f.work;
  const flow=f.flow;
  const spending=ws?.spending_pending;
  const groups: {title:string;mission:string;rows:ReadonlyArray<readonly [string,number|string|undefined|null,string?,string?]>}[]=[
    {title:'Ban Giám đốc trung tâm',mission:'Điều hành, quản lý và chịu trách nhiệm hoạt động của trung tâm trước Ban Giám hiệu.',rows:[['Cảnh báo gấp',ws?.urgent_alerts,'overview'],['Khoản chi chờ duyệt',spending?`${spending.count} khoản · ${fmtMoney(spending.amount)}`:undefined,'vouchers'],['Lưu lượng sử dụng',flow?`${flow.in_training??0} / ${flow.allowed??'—'}`:undefined,'allocation']]},
    {title:'Bộ phận tuyển sinh',mission:'Tư vấn, tiếp nhận học viên, quản lý nguồn tuyển sinh.',rows:[['Hồ sơ online chờ xử lý',f.waiting,'online-admissions'],['Tồn quá 3 ngày',f.overdue,'online-admissions','?overdue=1'],['Hồ sơ mới 7 ngày',f.supervision?.online_new_7d],['Khoá đang tuyển',ws?.courses_open,'online-admissions'],['Suất còn nhận (khoá chưa chốt)',ws?.slots_remaining,'allocation']]},
    {title:'Bộ phận hồ sơ – đào tạo',mission:'Kiểm tra hồ sơ, lập kế hoạch học, quản lý tiến độ.',rows:[['Báo cáo 1 sắp đến hạn',ws?.report1_due_soon,'courses'],['Học viên thiếu giấy tờ',training?.dossier_incomplete,'alerts'],['Đang học lý thuyết',f.counts?.['3'],'students'],['Đủ điều kiện xét tốt nghiệp',f.counts?.['5'],'workflow']]},
    {title:'Bộ phận giáo viên – kỹ thuật',mission:'Quản lý giáo viên, xe tập lái và thiết bị đào tạo.',rows:[['Giáo viên đang dạy',resources?.instructors_active,'teachers'],['Giấy chứng nhận GV sắp hết hạn',resources?.instructor_certs_expiring,'teachers'],['Xe tập lái',resources?.vehicles_total,'vehicles'],['Xe sắp/đã hết giấy phép',f.supervision?.vehicles_permit_expiring,'inspections'],['Thiết bị DAT cần kiểm tra',ws?.dat_attention,'vehicles']]},
    {title:'Bộ phận thi – sát hạch',mission:'Tổ chức kiểm tra, sát hạch và theo dõi kết quả.',rows:[['Kỳ sát hạch sắp tới',ws?.upcoming_exam?`${ws.upcoming_exam.code} · ${fmtDate(ws.upcoming_exam.date)}`:undefined,'exams'],['Thí sinh chưa nộp đủ lệ phí',ws?.upcoming_exam_unpaid,'exams'],['Đang thi lại',f.counts?.['8'],'candidate-report'],['Tỷ lệ đạt kỳ gần nhất',f.latest?.pass_rate==null?undefined:Math.round(f.latest.pass_rate)+'%','candidate-report']]},
  ];
  return <section className="school-fidelity">
    <header className="ops-page-heading"><div><h1>Điều hành Trung tâm Đào tạo lái xe</h1><p>Việc cần làm của 5 mảng nghiệp vụ. Bấm → để mở trang xử lý.</p></div></header>
    <Kpis items={[['Đang đào tạo',f.active],['Hồ sơ online chờ',f.waiting],['Sát hạch sắp tới',ws?.upcoming_exam?fmtDate(ws.upcoming_exam.date):undefined,ws?.upcoming_exam?`${ws.upcoming_exam.candidates} thí sinh`:undefined],['Tỷ lệ đạt kỳ gần nhất',f.latest?.pass_rate==null?undefined:Math.round(f.latest.pass_rate)+'%']]}/>
    <div className="school-fidelity-pair">{groups.map(g=><section className="school-fidelity-card" key={g.title}><h2>{g.title}</h2><p className="school-fidelity-muted">{g.mission}</p>{g.rows.map(([label,value,route,query])=><div className="school-fidelity-member" key={label}><span>{label}</span><b>{display(value)} {route&&can(route)&&<Link to={path(route)+(query??'')} aria-label={'Mở '+label}>→</Link>}</b></div>)}</section>)}</div>
    <p className="school-fidelity-muted">Dấu —: chưa có dữ liệu tổng hợp tương ứng hoặc tài khoản chưa có quyền đọc. Không thay bằng số 0.</p>
  </section>;
}
