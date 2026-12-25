import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDashboardOverview, useDashboardExam } from '@/api/endpoints/dashboard/dashboard';
import { useAlerts, useListOrgUnits, useWorkSummary } from '@/api/endpoints/governance/governance';
import { useListOnlineAdmissions, usePublicAdmissionCatalog } from '@/api/admissions';
import { useAuthStore } from '@/stores/auth';
import { canAccessUserPage } from '@/auth/permissions';
import { DetailRow, StatusBadge } from '@/components/features/admin/common';
import { Button } from '@/components/ui/button';
import { FormDialog } from '@/components/shared/FormDialog';
import { SchoolMembers } from './SchoolCouncilSummary';
import { ImportantChangesCard } from '@/components/features/admin/operations/audit/ImportantChangesCard';
import { fmtDate, fmtMoney } from '../format';
import { centerAreas } from './school-org-reference';
import { waitItems, type WaitItem } from './wait-items';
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

type KpiItem=readonly [string,number|string|undefined|null,string?,('bad'|'warn')?];
function Kpis({items}:{items:readonly KpiItem[]}) {
  return <div className="school-fidelity-kpis">{items.map(([label,value,hint,tone])=><div key={label} className="school-fidelity-card school-fidelity-kpi"><span>{label}</span><strong style={tone&&{color:`var(--${tone})`}}>{display(value)}</strong>{hint&&<small>{hint}</small>}</div>)}</div>;
}

function WaitRow({item,path,can,onOpen}:{item:WaitItem;path:(page:string)=>string;can:(route:string)=>boolean;onOpen:()=>void}) {
  const route=item.routes?.find(can);
  return <div className="school-fidelity-member">
    <span style={{display:'flex',gap:8,alignItems:'flex-start'}}>
      <StatusBadge label={item.level==='bad'?'Gấp':'Chú ý'} tone={item.level}/>
      <span>{item.text}</span>
    </span>
    {route?<Link className="shrink-0 rounded-md border px-3 py-1 text-xs hover:bg-muted" to={path(route)+(item.query??'')}>Xem</Link>
      :<Button variant="outline" size="sm" onClick={onOpen}>Xem</Button>}
  </div>;
}

const BGH_NOTE='Hiệu trưởng: đại diện pháp luật, chủ tài khoản; ký báo cáo 1, hợp đồng thuê xe, đề nghị sát hạch. Phó Hiệu trưởng được phân công chỉ đạo trực tiếp Trung tâm ĐTLX.';

export function SchoolManagementSummary({path,onOpenTask}:{path:(page:string)=>string;onOpenTask?:(id:string)=>void}) {
  const f=useSchoolManagementFacts();
  const perms=useAuthStore(s=>s.permissions);
  const user=useAuthStore(s=>s.user);
  const org=useListOrgUnits({members:'true'},{query:{enabled:perms.has('org:read')}});
  const catalog=usePublicAdmissionCatalog();
  const [opened,setOpened]=useState<WaitItem|null>(null);
  const can=(route:string)=>canAccessUserPage(user,route,perms,'SCHOOL_ATTACHED');
  const ws=f.work;
  const spending=ws?.spending_pending;
  const wait=waitItems({work:ws,resolutions:f.alerts?.resolutions,tasks:f.alerts?.tasks,waiting:f.waiting,overdue:f.overdue,authorities:catalog.data?.data?.center?.authorities});
  return <div className="school-fidelity">
    <Kpis items={[
      [f.supervision?'Học viên đang đào tạo':'Lượt ghi danh đang đào tạo',f.active,'Từ tiếp nhận đến xét tốt nghiệp'],
      ['Tỷ lệ đạt kỳ gần nhất',f.latest?.pass_rate==null?undefined:Math.round(f.latest.pass_rate)+'%',f.supervision?'Kỳ đã chốt':'Kỳ đã có kết quả'],
      ['Chi chờ duyệt',spending?.count,spending?.needs_principal?`${spending.needs_principal} khoản cần Hiệu trưởng`:spending?fmtMoney(spending.amount):undefined,spending?.count?'warn':undefined],
      ['Cảnh báo gấp',ws?.urgent_alerts,undefined,ws?.urgent_alerts?'bad':undefined],
    ]}/>
    <ImportantChangesCard path={path} />
    <div className="school-fidelity-pair">
      <section className="school-fidelity-card"><h2>Việc chờ Ban Giám hiệu</h2>
        {f.alertsError?<p className="school-fidelity-muted">Chưa tải được cảnh báo quản trị.</p>:null}
        {f.workError?<p className="school-fidelity-muted">Chưa tải được số liệu việc chờ.</p>:null}
        {wait.map((item)=><WaitRow key={item.key} item={item} path={path} can={can}
          onOpen={()=>item.taskId&&onOpenTask?onOpenTask(item.taskId):setOpened(item)}/>)}
        {wait.length===0&&!f.alertsError&&!f.workLoading&&!f.workError&&<p className="school-fidelity-muted">Không có việc chờ xử lý.</p>}
      </section>
      <SchoolMembers title="Thành viên và phân công" units={perms.has('org:read')&&org.isSuccess?org.data?.data:undefined} kind="EXECUTIVE" unavailable={!perms.has('org:read')||!org.isSuccess} note={BGH_NOTE}/>
    </div>
    <h2>Giao việc cho Trung tâm Đào tạo lái xe</h2>
    <FormDialog open={!!opened} onOpenChange={(o)=>!o&&setOpened(null)} title="Việc chờ Ban Giám hiệu">
      {opened&&<div>
        <DetailRow label="Mức">{opened.level==='bad'?'Gấp':'Chú ý'}</DetailRow>
        <DetailRow label="Nội dung">{opened.text}</DetailRow>
        {opened.details?.map(([label,value])=><DetailRow key={label} label={label}>{value}</DetailRow>)}
      </div>}
    </FormDialog>
  </div>;
}

type CenterRow={label:string;value:number|string|undefined|null;route?:string;query?:string;bad?:boolean};

export function SchoolCenterPage({path}:{path:(page:string)=>string}) {
  const f=useSchoolManagementFacts();
  const perms=useAuthStore(s=>s.permissions);
  const user=useAuthStore(s=>s.user);
  const can=(route:string)=>canAccessUserPage(user,route,perms,'SCHOOL_ATTACHED');
  const resources=f.d?.resources;
  const training=f.d?.training;
  const ws=f.work;
  const flow=f.flow;
  const org=useListOrgUnits({},{query:{enabled:perms.has('org:read')}});
  const areas=centerAreas(org.data?.data??[]);
  const spending=ws?.spending_pending;
  const row=(label:string,value:CenterRow['value'],route?:string,bad=false,query?:string):CenterRow=>({label,value,route,bad:bad&&!!value,query});
  const exam=ws?.upcoming_exam;
  const rows:CenterRow[][]=[
    [row('Cảnh báo gấp',ws?.urgent_alerts,'overview',true),row('Khoản chi chờ duyệt',spending?.count,'vouchers',true,'?approval_status=PENDING'),row('Lưu lượng sử dụng',flow?`${display(flow.flow_value)} / ${display(flow.allowed)}`:undefined,'allocation')],
    [row('Hồ sơ online chờ xử lý',f.waiting,'online-admissions',true),row('Tồn quá 3 ngày',f.overdue,'online-admissions',true,'?overdue=1'),row('Hồ sơ mới 7 ngày',f.supervision?.online_new_7d),row('Khoá đang tuyển',ws?.courses_open,'online-admissions'),row('Suất còn nhận (khoá chưa chốt)',ws?.slots_remaining,'allocation')],
    [row('Báo cáo 1 sắp đến hạn',ws?.report1_due_soon,'courses',true),row('Học viên thiếu giấy tờ',training?.dossier_incomplete,'alerts',true),row('Đang học lý thuyết',f.counts?.['3'],'students'),row('Đủ điều kiện xét tốt nghiệp',f.counts?.['5'],'workflow')],
    [row('Giáo viên đang dạy',resources?.instructors_active,'teachers'),row('Giấy chứng nhận GV sắp hết hạn',resources?.instructor_certs_expiring,'teachers',true),row('Xe tập lái',resources?.vehicles_total,'vehicles'),row('Xe sắp/đã hết giấy phép',f.supervision?.vehicles_permit_expiring??ws?.vehicles_permit_expiring,'inspections',true),row('Thiết bị DAT cần kiểm tra',ws?.dat_attention,'vehicles',true)],
    [row('Kỳ sát hạch sắp tới',exam?`${exam.code} · ${fmtDate(exam.date)}`:undefined,'exams',false,exam?`?session=${exam.session_id}`:undefined),row('Thí sinh chưa nộp đủ lệ phí',ws?.upcoming_exam_unpaid,'exams',true,exam?`?session=${exam.session_id}`:undefined),row('Đang thi lại',f.counts?.['8'],'candidate-report'),row('Tỷ lệ đạt kỳ gần nhất',f.latest?.pass_rate==null?undefined:Math.round(f.latest.pass_rate)+'%','candidate-report')],
  ];
  const groups=areas.map(({title,description,unit},i)=>{
    const open=unit&&ws?.open_tasks_by_unit?.find(t=>t.org_unit_id===unit.id)?.count;
    return {title,mission:description,rows:open?[...rows[i],row('Việc được giao chưa xong',open,'tasks',true,`?org_unit_id=${unit.id}`)]:rows[i]};
  });
  return <section className="school-fidelity">
    <header className="ops-page-heading"><div><h1>Điều hành Trung tâm Đào tạo lái xe</h1><p>Việc cần làm của 5 mảng nghiệp vụ. Bấm → để mở trang xử lý.</p></div></header>
    <Kpis items={[['Đang đào tạo',f.active],['Hồ sơ online chờ',f.waiting,undefined,f.waiting?'warn':undefined],['Sát hạch sắp tới',ws?.upcoming_exam?fmtDate(ws.upcoming_exam.date):undefined,ws?.upcoming_exam?`${ws.upcoming_exam.candidates} thí sinh`:undefined],['Tỷ lệ đạt kỳ gần nhất',f.latest?.pass_rate==null?undefined:Math.round(f.latest.pass_rate)+'%']]}/>
    <div className="school-fidelity-pair">{groups.map(g=><section className="school-fidelity-card" key={g.title}><h2>{g.title}</h2><p className="school-fidelity-muted">{g.mission}</p>{g.rows.map(({label,value,route,query,bad})=><div className="school-fidelity-member" key={label}><span>{label}</span><b><span style={bad?{color:'var(--bad)'}:undefined}>{display(value)}</span> {route&&can(route)&&<Link to={path(route)+(query??'')} aria-label={'Mở '+label}>→</Link>}</b></div>)}</section>)}</div>
    <p className="school-fidelity-muted">Dấu —: chưa có dữ liệu tổng hợp tương ứng hoặc tài khoản chưa có quyền đọc.</p>
  </section>;
}
