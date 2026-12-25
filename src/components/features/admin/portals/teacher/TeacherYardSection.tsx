import { useState } from 'react';
import { useListYardBookings } from '@/api/endpoints/finance/finance';
import type { YardBookingView } from '@/api/models';
import { Button } from '@/components/ui/button';
import { getErrorMessage } from '@/utils/error';
import { PortalCard } from '@/components/features/admin/PortalPresentation';
import { fmtDate, fmtMoney } from '@/components/features/admin/format';
import { YardDetailDialog } from '@/components/features/admin/scheduling/yard-bookings/YardDetailDialog';
import { teacherState, yardMoney, yardTime } from '@/components/features/admin/scheduling/yard-bookings/yard-meta';
import { PortalLine } from '../portal-schedule';

/** Giờ tập sân giáo viên đã đăng ký; mở từng dòng để ghi thu hộ và nộp tiền. */
export function TeacherYardSection() {
  const bookings = useListYardBookings({ per_page: 20 });
  const [openId, setOpenId] = useState<string | null>(null);
  const rows = bookings.data?.data ?? [];
  const detail = rows.find((b) => b.schedule_id === openId) ?? null;
  if (bookings.isError)
    return <PortalCard title="Giờ tập đã đăng ký"><p role="alert" className="text-sm text-destructive">{getErrorMessage(bookings.error)}</p></PortalCard>;
  if (!rows.length) return null;
  return (
    <PortalCard title="Giờ tập đã đăng ký">
      <div>
        {rows.map((b) => <YardLine key={b.schedule_id} booking={b} onOpen={() => setOpenId(b.schedule_id ?? null)} />)}
      </div>
      <YardDetailDialog booking={detail} onClose={() => setOpenId(null)} />
    </PortalCard>
  );
}

function YardLine({ booking, onOpen }: { booking: YardBookingView; onOpen: () => void }) {
  const money = yardMoney(booking);
  return (
    <PortalLine title={`${fmtDate(booking.start_at)} · ${yardTime(booking)}`}>
      <div>
        {[
          (booking.participants ?? []).map((p) => p.full_name).filter(Boolean).join(', '),
          fmtMoney(money.expected),
          booking.confirmed_at ? 'Đã xác nhận' : 'Chờ xác nhận',
          teacherState(money).label,
        ].filter(Boolean).join(' · ')}
      </div>
      <Button variant="outline" size="sm" className="mt-1.5" onClick={onOpen}>Thu hộ / Nộp</Button>
    </PortalLine>
  );
}
