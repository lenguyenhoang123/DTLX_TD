import { useState } from 'react';
import type { Vehicle } from '@/api/models';
import { Field, Input, Select } from '@/components/shared/Field';
import { StatusBadge } from '@/components/features/admin/common';
import { SimpleTable } from '@/components/features/admin/portals/portal-components';
import {
  OWNERSHIP_LABELS, datStatusLabel, daysRemaining, expiryTone, fmtVnDate, remainingLabel,
} from '@/components/features/admin/vehicles/vehicle-meta';

const plateKey = (text = '') => text.toUpperCase().replace(/[^A-Z0-9]/g, '');

export function PermitBadge({ date, warnDays }: { date?: string | null; warnDays: number }) {
  const days = daysRemaining(date);
  const tone = expiryTone(days, warnDays);
  if (!tone) return <StatusBadge label="—" tone="muted" />;
  return <StatusBadge label={tone === 'expired' ? 'Hết hạn' : tone === 'soon' ? `Còn ${days} ngày` : 'Còn hạn'}
    tone={tone === 'expired' ? 'bad' : tone === 'soon' ? 'warn' : 'good'} />;
}

export function GroupVehicles({ vehicles, warnDays }: { vehicles: readonly Vehicle[]; warnDays: number }) {
  const [search, setSearch] = useState('');
  const [source, setSource] = useState('');
  const [permit, setPermit] = useState('');
  const text = search.trim();
  const rows = vehicles
    .filter((v) => !text || (!!plateKey(text) && plateKey(v.plate_number).includes(plateKey(text))) ||
      String(v.compliance?.brand ?? '').toLowerCase().includes(text.toLowerCase()))
    .filter((v) => !source || v.ownership_type === source)
    .filter((v) => !permit || expiryTone(daysRemaining(v.permit_expires_at), warnDays) === permit)
    .sort((a, b) => (a.permit_expires_at ?? '9999').localeCompare(b.permit_expires_at ?? '9999'));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Tìm biển số, hiệu xe" className="w-56">
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="VD: 60A10111 hoặc 60A-101.11" />
        </Field>
        <Field label="Nguồn gốc" className="w-40">
          <Select value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="">Tất cả</option>
            {Object.entries(OWNERSHIP_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </Field>
        <Field label="Hạn giấy phép" className="w-40">
          <Select value={permit} onChange={(e) => setPermit(e.target.value)}>
            <option value="">Tất cả</option>
            <option value="expired">Đã hết hạn</option>
            <option value="soon">Sắp hết hạn</option>
          </Select>
        </Field>
        <span className="pb-2 text-sm text-muted-foreground">{rows.length} xe</span>
      </div>
      <SimpleTable
        rowKey={(v: Vehicle) => v.id ?? ''}
        rows={rows}
        cols={[
          { h: 'Biển số', c: (v: Vehicle) => <b className="whitespace-nowrap">{v.plate_number}</b> },
          { h: 'Hiệu xe', c: (v: Vehicle) => String(v.compliance?.brand || '—') },
          { h: 'Hạng', c: (v: Vehicle) => v.license_class },
          { h: 'Nguồn gốc', c: (v: Vehicle) => (v.ownership_type ? OWNERSHIP_LABELS[v.ownership_type] : '—') },
          { h: 'Số GPXTL', c: (v: Vehicle) => v.permit_no || '—' },
          { h: 'Hết hạn GP', c: (v: Vehicle) => fmtVnDate(v.permit_expires_at) },
          {
            h: 'Hạn còn lại',
            c: (v: Vehicle) => {
              const days = daysRemaining(v.permit_expires_at);
              return (
                <>
                  <PermitBadge date={v.permit_expires_at} warnDays={warnDays} />
                  {days !== null && expiryTone(days, warnDays) !== 'soon' &&
                    <small className="block whitespace-nowrap text-muted-foreground">{remainingLabel(days)}</small>}
                </>
              );
            },
          },
          {
            h: 'Hợp đồng thuê',
            c: (v: Vehicle) => {
              if (v.ownership_type !== 'RENTED') return '—';
              if (!v.rental_expires_at) return <StatusBadge label="Chưa có" tone="bad" />;
              const days = daysRemaining(v.rental_expires_at);
              return <>{fmtVnDate(v.rental_expires_at)} {days !== null && days <= warnDays &&
                <StatusBadge label={days < 0 ? 'Hết hạn' : 'Sắp hết'} tone={days < 0 ? 'bad' : 'warn'} />}</>;
            },
          },
          { h: 'DAT', c: (v: Vehicle) => <StatusBadge label={datStatusLabel(v.dat_status)} tone={v.dat_status === 'ACTIVE' ? 'good' : 'warn'} /> },
          { h: 'Giáo viên', c: (v: Vehicle) => v.instructors?.length ?? 0 },
          { h: 'Lưu lượng', c: (v: Vehicle) => v.quota_points?.toLocaleString('vi-VN') ?? '—' },
        ] as never}
      />
    </div>
  );
}
