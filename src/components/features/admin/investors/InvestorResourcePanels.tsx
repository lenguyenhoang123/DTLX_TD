import { EmptyState, Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { useGetInvestorOverview, useListInvestorInstructors, useListInvestorVehicles } from '@/api/endpoints/investors/investors';
import { StatusBadge } from '@/components/features/admin/common';
import { fmtDate, formatPlate } from '@/components/features/admin/format';
import { VEHICLE_STATUS_LABELS } from '@/components/features/admin/vehicles/vehicle-meta';
import { INSTRUCTOR_STATUS_LABELS, INSTRUCTOR_TYPE_LABELS } from '@/components/features/admin/instructors/instructor-meta';

function vehicleStatusLabel(value?: string | null) {
  if (!value) return '—';
  return VEHICLE_STATUS_LABELS[value]?.label ?? 'Chưa cập nhật';
}

function instructorStatusLabel(value?: string | null) {
  if (!value) return '—';
  return INSTRUCTOR_STATUS_LABELS[value]?.label ?? 'Chưa cập nhật';
}

export function NestedVehicles({ investorId }: { investorId: string }) {
  const q = useListInvestorVehicles(investorId, { per_page: 50 });
  if (q.isPending) return <Loading label="Đang tải xe..." />;
  if (q.isError)
    return (
      <p role="alert" className="p-3 text-sm text-destructive">
        {getErrorMessage(q.error)}
      </p>
    );
  const rows = q.data?.data ?? [];
  if (!rows.length) return <EmptyState title="Chưa có xe nào" />;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <table>
      <thead>
        <tr>
          <th>Biển số</th>
          <th>Hạng</th>
          <th>Hạn GP tập lái</th>
          <th>DAT IMEI</th>
          <th>Trạng thái</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((v) => {
          const exp = v.permit_expires_at?.slice(0, 10);
          const expired = exp ? exp < today : null;
          return (
            <tr key={v.id}>
              <td className="font-semibold">{formatPlate(v.plate_number)}</td>
              <td>{v.license_class || '—'}</td>
              <td>
                {exp ? (
                  <StatusBadge
                    label={fmtDate(v.permit_expires_at)}
                    tone={expired ? 'bad' : 'good'}
                  />
                ) : (
                  '—'
                )}
              </td>
              <td>{v.dat_imei || '—'}</td>
              <td>{vehicleStatusLabel(v.status)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function NestedInstructors({ investorId }: { investorId: string }) {
  const q = useListInvestorInstructors(investorId, { per_page: 50 });
  if (q.isPending) return <Loading label="Đang tải giáo viên..." />;
  if (q.isError)
    return (
      <p role="alert" className="p-3 text-sm text-destructive">
        {getErrorMessage(q.error)}
      </p>
    );
  const rows = q.data?.data ?? [];
  if (!rows.length) return <EmptyState title="Chưa có giáo viên liên quan" />;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <table>
      <thead>
        <tr>
          <th>Mã GV</th>
          <th>Họ tên</th>
          <th>Loại GV</th>
          <th>Hạn chứng chỉ</th>
          <th>Trạng thái</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((t) => {
          const exp = t.cert_expires_at?.slice(0, 10);
          return (
            <tr key={t.id}>
              <td className="font-semibold">{t.code}</td>
              <td>{t.full_name}</td>
              <td>
                {t.instructor_type ? (INSTRUCTOR_TYPE_LABELS[t.instructor_type] ?? 'Chưa cập nhật') : '—'}
              </td>
              <td>
                {exp ? (
                  <StatusBadge
                    label={fmtDate(t.cert_expires_at)}
                    tone={exp < today ? 'bad' : 'good'}
                  />
                ) : (
                  '—'
                )}
              </td>
              <td>{instructorStatusLabel(t.status)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function InvestorOverviewPanel({ investorId }: { investorId: string }) {
  const q = useGetInvestorOverview(investorId);
  if (q.isPending) return <Loading label="Đang tải tổng hợp..." />;
  if (q.isError) {
    return (
      <p role="alert" className="p-3 text-sm text-destructive">
        {getErrorMessage(q.error)}
      </p>
    );
  }
  const o = q.data?.data;
  if (!o) return <EmptyState title="Không có dữ liệu tổng hợp" />;
  const stats: Array<[string, React.ReactNode]> = [
    ['Tổng số xe', o.vehicles_total ?? 0],
    [
      'Xe còn hạn / hết hạn GP',
      <span key="v">
        <strong className="text-success">{o.vehicles_permit_valid ?? 0}</strong>
        {' / '}
        <strong className="text-destructive">{o.vehicles_permit_expired ?? 0}</strong>
      </span>,
    ],
    ['Tổng giáo viên', o.instructors_total ?? 0],
    ['GV đang hoạt động', o.instructors_active ?? 0],
    [
      'GV thực hành hợp lệ',
      <span key="pi" title="Số giáo viên thực hành còn hạn chứng chỉ của nhóm">
        {o.practice_instructors_valid ?? 0}
      </span>,
    ],
    ['Điểm lưu lượng (hiện hành)', o.quota_points?.toLocaleString('vi-VN') ?? '—'],
    ['Phần lẻ chuyển khoá', o.carryover_quota ?? 0],
    [
      'Cảnh báo giấy tờ',
      `${o.alerts_expiring_vehicles ?? 0} xe · ${o.alerts_expiring_certs ?? 0} chứng chỉ`,
    ],
  ];
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Tổng hợp nguồn lực thuộc phạm vi quản lý của nhóm nhà đầu tư.
      </p>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-md border p-3">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-lg font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
