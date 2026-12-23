import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { hasPermission } from '@/auth/permissions';
import { getErrorMessage } from '@/utils/error';
import { useAuthStore } from '@/stores/auth';
import { useGetInvestor } from '@/api/endpoints/investors/investors';
import type { Investor } from '@/api/models';
import { cn } from '@/lib/utils';
import { DetailRow, StatusBadge } from '@/components/features/admin/common';
import { fmtDate } from '@/components/features/admin/format';

import { NestedVehicles, NestedInstructors, InvestorOverviewPanel } from './InvestorResourcePanels';
import { RecordHistoryTab } from '@/components/features/admin/operations/audit/RecordHistoryTab';

export function InvestorDetail({ investor: selected }: { investor: Investor }) {
  const detail = useGetInvestor(selected.id ?? '', { query: { enabled: !!selected.id } });
  const [tab, setTab] = useState<'info' | 'vehicles' | 'instructors' | 'overview' | 'audit'>('info');
  const permissions = useAuthStore((s) => s.permissions);
  const canVehicles = hasPermission(permissions, 'vehicle:read');
  const canInstructors = hasPermission(permissions, 'instructor:read');
  const tabs = [
    ['info', 'Thông tin'],
    ['overview', 'Tổng hợp nguồn lực'],
    ['vehicles', 'Xe liên quan'],
    ['instructors', 'Giáo viên liên quan'],
    ['audit', 'Lịch sử'],
  ] as const;
  if (detail.isPending) return <Loading label="Đang tải nhà đầu tư..." />;
  if (detail.isError || !detail.data?.data) return <div role="alert" className="space-y-2 text-sm text-destructive">
    <p>{getErrorMessage(detail.error ?? new Error('Không có dữ liệu nhà đầu tư.'))}</p>
    <Button variant="outline" onClick={() => void detail.refetch()}>Thử lại</Button>
  </div>;
  const investor = detail.data.data;
  return (
    <div>
      <div className="mb-4 flex gap-1 border-b">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              'border-b-2 px-3 py-2 text-sm font-medium',
              tab === key
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'info' && (
        <div>
          <DetailRow label="Mã NĐT">{investor.code}</DetailRow>
          <DetailRow label="Họ tên">{investor.full_name}</DetailRow>
          <DetailRow label="Điện thoại">{investor.phone || '—'}</DetailRow>
          <DetailRow label="Email">{investor.email || '—'}</DetailRow>
          <DetailRow label="CCCD">{investor.id_number || '—'}</DetailRow>
          <DetailRow label="Địa chỉ">{investor.address || '—'}</DetailRow>
          <DetailRow label="Ngày tham gia">{fmtDate(investor.joined_at)}</DetailRow>
          <DetailRow label="Phần lẻ chuyển khoá sau">
            {investor.carryover_quota ?? 0}
            <span className="ml-2 text-xs text-muted-foreground">(chỉ xem)</span>
          </DetailRow>
          <DetailRow label="Trạng thái">
            {investor.is_active ? (
              <StatusBadge label="Hoạt động" tone="good" />
            ) : (
              <StatusBadge label="Ngừng" tone="bad" />
            )}
          </DetailRow>
          <DetailRow label="Ghi chú">{investor.note || '—'}</DetailRow>
        </div>
      )}
      {tab === 'overview' && investor.id && <InvestorOverviewPanel investorId={investor.id} />}
      {tab === 'vehicles' && investor.id && (
        <div className="ops-table-scroll">
          {canVehicles ? (
            <NestedVehicles investorId={investor.id} />
          ) : (
            <EmptyState title="Tài khoản chưa được cấp quyền xem danh sách xe liên quan" />
          )}
        </div>
      )}
      {tab === 'instructors' && investor.id && (
        <div className="ops-table-scroll">
          {canInstructors ? (
            <NestedInstructors investorId={investor.id} />
          ) : (
            <EmptyState title="Tài khoản chưa được cấp quyền xem danh sách giáo viên" />
          )}
        </div>
      )}
      {tab === 'audit' && investor.id && (
        <RecordHistoryTab entityType="investors" entityId={investor.id} />
      )}
    </div>
  );
}