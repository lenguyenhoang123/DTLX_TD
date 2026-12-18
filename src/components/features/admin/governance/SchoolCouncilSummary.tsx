import { useDashboardMe, useDashboardOverview } from '@/api/endpoints/dashboard/dashboard';
import { usePeriodFinanceReport } from '@/api/endpoints/finance/finance';
import { useListOrgUnits } from '@/api/endpoints/governance/governance';
import { useAuthStore } from '@/stores/auth';
import { isAggregateOnlyRole } from '@/auth/permissions';
import { fmtDate } from '../format';
import type { ListOrgUnits200DataItem } from '@/api/models';
import { readSchoolSupervision } from '@/lib/school-supervision';
import './school-governance.css';

const duties = [
  'Quyết nghị mục tiêu, chiến lược, kế hoạch phát triển của trường, trong đó có Trung tâm Đào tạo lái xe',
  'Quyết nghị quy chế tổ chức và hoạt động, quy chế tài chính; chủ trương thành lập, sắp xếp đơn vị trực thuộc',
  'Quyết nghị chủ trương sử dụng tài chính, tài sản; cơ chế hợp tác, liên kết (xe tập lái hợp đồng, sân tập)',
  'Giám sát Hiệu trưởng thực hiện nghị quyết, quy chế dân chủ, quy định pháp luật',
  'Giám sát chất lượng đào tạo lái xe: tỷ lệ đạt sát hạch, khiếu nại, tuân thủ lưu lượng',
];

const number = (value?: number | null) => value == null ? '—' : value.toLocaleString('vi-VN');

export function SchoolMembers({ title, units, kind, unavailable }: {
  title: string; units?: ListOrgUnits200DataItem[]; kind: string; unavailable: boolean;
}) {
  const rows = (units ?? []).filter((u) => u.kind === kind && u.is_active)
    .flatMap((u) => (u.members ?? []).filter((m) => m.is_active).map((m) => ({
      id: m.id, title: m.title || u.name, name: m.user_name,
    })));
  return <section className="school-fidelity-card">
    <h2>{title}</h2>
    {unavailable ? <p className="school-fidelity-muted">Chưa tải được danh sách nhân sự.</p> :
      rows.length ? rows.map((m) => <div className="school-fidelity-member" key={m.id}>
        <span>{m.title}</span><b>{m.name || 'Chưa cập nhật'}</b>
      </div>) : <p className="school-fidelity-muted">Chưa có nhân sự được phân công.</p>}
  </section>;
}

export default function SchoolCouncilSummary() {
  const user = useAuthStore((s) => s.user);
  const permissions = useAuthStore((s) => s.permissions);
  const canDashboard = permissions.has('dashboard:read');
  const aggregate = isAggregateOnlyRole(user?.role);
  const year = new Date().getFullYear();
  const owner = useDashboardMe({}, { query: { enabled: canDashboard && aggregate } });
  const overview = useDashboardOverview({}, { query: { enabled: canDashboard && !aggregate } });
  const finance = usePeriodFinanceReport({year, compare_year:year-1,granularity:'month'}, { query: { enabled: permissions.has('finance:read') } });
  const org = useListOrgUnits({ members: 'true' }, { query: { enabled: permissions.has('org:read') } });
  const supervision = readSchoolSupervision(canDashboard ? (aggregate ? (owner.isSuccess ? owner.data?.data : undefined) : (overview.isSuccess ? overview.data?.data : undefined)) : undefined);
  const active = supervision?.students_in_training;
  const latest = supervision?.latest_confirmed_session;
  const revenue = permissions.has('finance:read') && finance.isSuccess ? finance.data?.data?.operating_revenue : undefined;
  const metrics = [
    ['Học viên đang đào tạo', number(active), 'Học viên không trùng, theo bước 1–5 đã lưu'],
    ['Lưu lượng sử dụng', '—', 'Chưa có API tổng điểm giáo viên, xe tương ứng'],
    ['Tỷ lệ đạt sát hạch kỳ gần nhất', latest?.pass_rate == null ? '—' : number(Math.round(latest.pass_rate))+'%', latest ? 'Kỳ '+(latest.session_code ?? '')+' · '+fmtDate(latest.exam_date) : 'Chưa có kết quả'],
    ['Cảnh báo gấp', '—', 'Chưa có tổng hợp đúng mức cảnh báo'],
    ['Hồ sơ mới 7 ngày', number(supervision?.online_new_7d), 'Nộp online · 7 ngày lịch Việt Nam'],
    ['Khoá đang tuyển', '—', 'Chưa có API đếm đợt tuyển đang mở'],
    ['Xe sắp/đã hết GP', number(supervision?.vehicles_permit_expiring), 'Giấy phép tập lái · theo ngưỡng cảnh báo'],
    ['Thu năm '+year, revenue == null ? '—' : number(Math.round(revenue/1e6))+' tr', 'Không gồm thu hộ'],
  ];
  return <div className="school-fidelity">
    <h2>Chỉ số giám sát Trung tâm Đào tạo lái xe</h2>
    <div className="school-fidelity-kpis">{metrics.map(([label,value,hint])=><div className="school-fidelity-card school-fidelity-kpi" key={label}>
      <span>{label}</span><strong>{value}</strong><small>{hint}</small>
    </div>)}</div>
    <div className="school-fidelity-pair">
      <section className="school-fidelity-card"><h2>Chức năng, nhiệm vụ</h2><ul>{duties.map((duty)=><li key={duty}>{duty}</li>)}</ul></section>
      <SchoolMembers title="Thành viên" units={permissions.has('org:read') && org.isSuccess ? org.data?.data : undefined} kind="BOARD" unavailable={!permissions.has('org:read') || org.isError || org.isPending}/>
    </div>
    <h2>Nghị quyết và theo dõi thực hiện</h2>
  </div>;
}
