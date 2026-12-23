import { Link } from 'react-router-dom';
import { useDashboardOverview, useDashboardExam } from '@/api/endpoints/dashboard/dashboard';
import { useAlerts, useListOrgUnits } from '@/api/endpoints/governance/governance';
import { useListOnlineAdmissions } from '@/api/admissions';
import { useAuthStore } from '@/stores/auth';
import { canAccessUserPage } from '@/auth/permissions';
import { SchoolMembers } from './SchoolCouncilSummary';
import { ImportantChangesCard } from '@/components/features/admin/operations/audit/ImportantChangesCard';
import { fmtDate } from '../format';
import { readSchoolSupervision, latestResultSession } from '@/lib/school-supervision';
import './school-governance.css';

const display=(v: number | string | null | undefined)=>v==null?'—':typeof v==='number'?v.toLocaleString('vi-VN'):v;

function useSchoolManagementFacts() {
  const perms=useAuthStore(s=>s.permissions);
  const canDash=perms.has('dashboard:read');
  const canAdmission=perms.has('admission:read')&&perms.has('student:read');
  const canGovernance=perms.has('task:read')||perms.has('resolution:read')||perms.has('task:update');
  const overview=useDashboardOverview({}, {query:{enabled:canDash}});
  const exam=useDashboardExam({}, {query:{enabled:canDash}});
  const admissions=useListOnlineAdmissions({per_page:1},canAdmission);
  const alerts=useAlerts({query:{enabled:canGovernance}});
  const d=canDash&&overview.isSuccess?overview.data?.data:undefined;
  const counts=d?.training?.by_workflow_step as Record<string,number>|undefined;
  const supervision=readSchoolSupervision(d);
  const latest=supervision ? supervision.latest_confirmed_session : latestResultSession(canDash&&exam.isSuccess?exam.data?.data?.pass_rate??[]:[]);
  const summary=canAdmission&&admissions.isSuccess?admissions.data?.data.summary:undefined;
  return {d,counts,latest,supervision,active:supervision?.students_in_training ?? (counts?[1,2,3,4,5].reduce((n,i)=>n+(counts[String(i)]??0),0):undefined),
    waiting:summary?summary.pending+summary.supplemented:undefined,
    overdue:summary?.overdue,
    alerts:canGovernance&&alerts.isSuccess?alerts.data?.data:undefined, alertsError:alerts.isError||!canGovernance};
}

function Kpis({items}:{items:ReadonlyArray<readonly [string,number|string|undefined|null,string?]>}) {
  return <div className="school-fidelity-kpis">{items.map(([label,value,hint])=><div key={label} className="school-fidelity-card school-fidelity-kpi"><span>{label}</span><strong>{display(value)}</strong>{hint&&<small>{hint}</small>}</div>)}</div>;
}

export function SchoolManagementSummary({path}:{path:(page:string)=>string}) {
  const f=useSchoolManagementFacts();
  const perms=useAuthStore(s=>s.permissions);
  const user=useAuthStore(s=>s.user);
  const org=useListOrgUnits({members:'true'},{query:{enabled:perms.has('org:read')}});
  const can=(route:string)=>canAccessUserPage(user,route,perms,'SCHOOL_ATTACHED');
  return <div className="school-fidelity">
    <Kpis items={[
      [f.supervision?'Học viên đang đào tạo':'Lượt ghi danh đang đào tạo',f.active,'Từ tiếp nhận đến xét tốt nghiệp'],
      ['Tỷ lệ đạt kỳ gần nhất',f.latest?.pass_rate==null?undefined:Math.round(f.latest.pass_rate)+'%',f.supervision?'Kỳ đã chốt':'Kỳ đã có kết quả'],
      ['Chi chờ duyệt',undefined,'Chưa có dữ liệu'],
      ['Cảnh báo gấp',undefined,'Chưa có dữ liệu'],
    ]}/>
    <ImportantChangesCard path={path} />
    <div className="school-fidelity-pair">
      <section className="school-fidelity-card"><h2>Việc chờ Ban Giám hiệu</h2>
        {f.alertsError?<p className="school-fidelity-muted">Chưa tải được cảnh báo quản trị.</p>:null}
        {(f.alerts?.resolutions??[]).filter(r=>r.overdue).map(r=><div className="school-fidelity-member" key={r.id}><span>Nghị quyết quá hạn: {r.title} · {fmtDate(r.due_date)}</span>{can('school-council')&&<Link to={path('school-council')}>Xem</Link>}</div>)}
        {(f.alerts?.tasks??[]).map(t=><div className="school-fidelity-member" key={t.id}><span>{t.title} · {fmtDate(t.due_date)}</span><b>{t.overdue?'Quá hạn':'Sắp hạn'}</b></div>)}
        {f.waiting!=null&&<div className="school-fidelity-member"><span>Hồ sơ online chờ xử lý</span><b>{f.waiting} {can('online-admissions')&&<Link to={path('online-admissions')}>Xem</Link>}</b></div>}
        {f.overdue!=null&&f.overdue>0&&<div className="school-fidelity-member"><span>Hồ sơ online tồn quá 3 ngày</span><b>{f.overdue} {can('online-admissions')&&<Link to={path('online-admissions')+'?overdue=1'}>Xem</Link>}</b></div>}
        <p className="school-fidelity-muted">Chưa tổng hợp đầy đủ BC1 chờ ký, chi chờ duyệt và kỳ sát hạch sắp tới.</p>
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
  const groups: {title:string;mission:string;rows:ReadonlyArray<readonly [string,number|string|undefined|null,string?,string?]>}[]=[
    {title:'Ban Giám đốc trung tâm',mission:'Điều hành, quản lý và chịu trách nhiệm hoạt động của trung tâm trước Ban Giám hiệu.',rows:[['Cảnh báo gấp',undefined,'overview'],['Khoản chi chờ duyệt',undefined,'vouchers'],['Lưu lượng sử dụng',undefined,'allocation']]},
    {title:'Bộ phận tuyển sinh',mission:'Tư vấn, tiếp nhận học viên, quản lý nguồn tuyển sinh.',rows:[['Hồ sơ online chờ xử lý',f.waiting,'online-admissions'],['Tồn quá 3 ngày',f.overdue,'online-admissions','?overdue=1'],['Hồ sơ mới 7 ngày',f.supervision?.online_new_7d],['Khoá đang tuyển',undefined,'online-admissions'],['Suất còn nhận (khoá chưa chốt)',undefined,'allocation']]},
    {title:'Bộ phận hồ sơ – đào tạo',mission:'Kiểm tra hồ sơ, lập kế hoạch học, quản lý tiến độ.',rows:[['Báo cáo 1 sắp đến hạn',undefined,'courses'],['Học viên thiếu giấy tờ',training?.dossier_incomplete,'alerts'],['Đang học lý thuyết',f.counts?.['3'],'students'],['Đủ điều kiện xét tốt nghiệp',f.counts?.['5'],'workflow']]},
    {title:'Bộ phận giáo viên – kỹ thuật',mission:'Quản lý giáo viên, xe tập lái và thiết bị đào tạo.',rows:[['Giáo viên đang dạy',resources?.instructors_active,'teachers'],['Giấy chứng nhận GV sắp hết hạn',resources?.instructor_certs_expiring,'teachers'],['Xe tập lái',resources?.vehicles_total,'vehicles'],['Xe sắp/đã hết giấy phép',f.supervision?.vehicles_permit_expiring,'inspections'],['Thiết bị DAT cần kiểm tra',undefined,'vehicles']]},
    {title:'Bộ phận thi – sát hạch',mission:'Tổ chức kiểm tra, sát hạch và theo dõi kết quả.',rows:[['Kỳ sát hạch sắp tới',undefined,'exams'],['Thí sinh chưa nộp đủ lệ phí',undefined,'exams'],['Đang thi lại',f.counts?.['8'],'candidate-report'],['Tỷ lệ đạt kỳ gần nhất',f.latest?.pass_rate==null?undefined:Math.round(f.latest.pass_rate)+'%','candidate-report']]},
  ];
  return <section className="school-fidelity">
    <header className="ops-page-heading"><div><h1>Điều hành Trung tâm Đào tạo lái xe</h1><p>Việc cần làm của 5 mảng nghiệp vụ. Bấm → để mở trang xử lý.</p></div></header>
    <Kpis items={[['Đang đào tạo',f.active],['Hồ sơ online chờ',f.waiting],['Sát hạch sắp tới',undefined],['Tỷ lệ đạt kỳ gần nhất',f.latest?.pass_rate==null?undefined:Math.round(f.latest.pass_rate)+'%']]}/>
    <div className="school-fidelity-pair">{groups.map(g=><section className="school-fidelity-card" key={g.title}><h2>{g.title}</h2><p className="school-fidelity-muted">{g.mission}</p>{g.rows.map(([label,value,route,query])=><div className="school-fidelity-member" key={label}><span>{label}</span><b>{display(value)} {route&&can(route)&&<Link to={path(route)+(query??'')} aria-label={'Mở '+label}>→</Link>}</b></div>)}</section>)}</div>
    <p className="school-fidelity-muted">Dấu —: chưa có dữ liệu tổng hợp tương ứng hoặc tài khoản chưa có quyền đọc. Không thay bằng số 0.</p>
  </section>;
}
