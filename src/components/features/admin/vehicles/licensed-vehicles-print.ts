import type { Vehicle } from '@/api/models/vehicle';
import { printTableHtml } from '@/lib/print';
import { OWNERSHIP_LABELS, fmtVnDate, remainingLabel, daysRemaining } from './vehicle-meta';

export function licensedVehiclesPrint(rows: Vehicle[]) {
  return printTableHtml({
    title: 'Danh sách xe đã cấp giấy phép xe tập lái',
    subtitle: `In lúc ${new Date().toLocaleString('vi-VN')} · ${rows.length} xe`,
    headers: [
      'Biển số',
      'Hạng',
      'Nguồn gốc',
      'Số giấy phép',
      'Hạn giấy phép',
      'Còn lại',
      'Hợp đồng thuê',
      'Giáo viên',
      'Lưu lượng',
    ],
    rows: rows.map((v) => [
      v.plate_number ?? '',
      v.license_class ?? '',
      v.ownership_type ? OWNERSHIP_LABELS[v.ownership_type] : '',
      v.permit_no ?? '',
      fmtVnDate(v.permit_expires_at),
      remainingLabel(daysRemaining(v.permit_expires_at)),
      v.ownership_type === 'RENTED'
        ? v.rental_expires_at
          ? fmtVnDate(v.rental_expires_at)
          : 'Chưa có'
        : '—',
      (v.instructors ?? []).map((i) => i.full_name).filter(Boolean).join(', ') || '—',
      v.quota_points?.toLocaleString('vi-VN') ?? '—',
    ]),
    draftNote: 'Bản in nội bộ — không phải biểu mẫu chính thức của Sở.',
  });
}
