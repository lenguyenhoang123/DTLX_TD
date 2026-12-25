import { useState } from 'react';
import type { Instructor } from '@/api/models';
import { Field, Input, Select } from '@/components/shared/Field';
import { Button } from '@/components/ui/button';
import { INSTRUCTOR_DOC_SLOTS } from '@/components/features/admin/DocumentsPanel';
import { StatusBadge } from '@/components/features/admin/common';
import { InstructorDetailDialog } from '@/components/features/admin/instructors/InstructorDetailDialog';
import { EMPLOYMENT_LABELS, INSTRUCTOR_STATUS_LABELS, INSTRUCTOR_TYPE_LABELS } from '@/components/features/admin/instructors/instructor-meta';
import { SimpleTable } from '@/components/features/admin/portals/portal-components';
import { fmtVnDate } from '@/components/features/admin/vehicles/vehicle-meta';
import { PermitBadge } from './GroupVehicles';
import { latestMove } from './latest-move';

const paperCount = (t: Instructor) =>
  INSTRUCTOR_DOC_SLOTS.filter(({ type }) => {
    const doc = t.documents?.[type];
    return doc?.file_key || doc?.files?.some((file) => file.file_key);
  }).length;

export function GroupInstructors({ instructors, warnDays }: { instructors: readonly Instructor[]; warnDays: number }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ACTIVE');
  const [viewing, setViewing] = useState<string | null>(null);
  const text = search.trim().toLowerCase();
  const rows = instructors.filter((t) => (!status || t.status === status) &&
    (!text || [t.full_name, t.vehicle_plate].some((value) => (value ?? '').toLowerCase().includes(text))));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Tìm tên, xe" className="w-56">
          <Input value={search} onChange={(e) => setSearch(e.target.value)} />
        </Field>
        <Field label="Trạng thái" className="w-40">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Tất cả</option>
            {Object.entries(INSTRUCTOR_STATUS_LABELS).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}
          </Select>
        </Field>
        <span className="pb-2 text-sm text-muted-foreground">{rows.length} giáo viên</span>
      </div>
      <SimpleTable
        rowKey={(t: Instructor) => t.id ?? ''}
        rows={rows}
        cols={[
          {
            h: 'Giáo viên',
            c: (t: Instructor) => <><b>{t.full_name}</b><small className="block text-muted-foreground">
              {[t.code, t.employment_type && EMPLOYMENT_LABELS[t.employment_type]].filter(Boolean).join(' · ')}</small></>,
          },
          {
            h: 'Loại',
            c: (t: Instructor) => <>{t.instructor_type ? INSTRUCTOR_TYPE_LABELS[t.instructor_type] : '—'}<small className="block whitespace-nowrap text-muted-foreground">
              {[t.phone, t.has_zalo && 'Zalo'].filter(Boolean).join(' · ')}</small></>,
          },
          { h: 'Hạng', c: (t: Instructor) => t.license_class || '—' },
          { h: 'Xe', c: (t: Instructor) => <span className="whitespace-nowrap">{t.vehicle_plate || '—'}</span> },
          { h: 'Giấy chứng nhận', c: (t: Instructor) => <span className="whitespace-nowrap">{fmtVnDate(t.cert_expires_at)} <PermitBadge date={t.cert_expires_at} warnDays={warnDays} /></span> },
          {
            h: 'Vào / ra gần nhất',
            c: (t: Instructor) => {
              const move = latestMove(t);
              return move ? <StatusBadge label={`${move.label} ${fmtVnDate(move.date)}`} tone={move.active ? 'good' : 'muted'} /> : '—';
            },
          },
          { h: 'Học viên', c: (t: Instructor) => t.student_count ?? 0 },
          { h: 'Ảnh giấy tờ', c: (t: Instructor) => `${paperCount(t)}/${INSTRUCTOR_DOC_SLOTS.length}` },
          { h: '', c: (t: Instructor) => <Button variant="outline" size="sm" disabled={!t.id} onClick={() => setViewing(t.id ?? null)}>Hồ sơ</Button> },
        ] as never}
      />
      {viewing && <InstructorDetailDialog key={viewing} instructorId={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
