// Nhãn tiếng Việt cho mã trường kỹ thuật BE trả trong alert `missing`/`detail` —
// dùng chung giữa AlertsPage và các card cảnh báo khác (StudentAlertsCard…).

// Mã trường kỹ thuật BE trả trong `missing` → nhãn hiển thị.
export const MISSING_FIELD_LABELS: Record<string, string> = {
  health_check_date: 'giấy khám SK',
  instructor_id: 'giáo viên phụ trách',
  cccd_number: 'số CCCD',
  documents: 'giấy tờ đính kèm',
  theory: 'lý thuyết',
  cabin: 'cabin/mô phỏng',
  dat_km: 'DAT (km)',
  dat_night: 'DAT ban đêm',
  dat_auto: 'DAT tự động',
  practice: 'đường trường/sân tập',
};

export function missingFieldLabel(field: string): string {
  return MISSING_FIELD_LABELS[field] ?? field;
}

export function missingListLabel(fields: readonly string[]): string {
  return fields.map(missingFieldLabel).join(', ');
}

// `detail` BE emit kỹ thuật tiếng Anh → tiếng Việt; giữ phần động
// (mã kỳ thi, tên phần thi) theo sau.
export function detailLabel(detail?: string): string {
  if (!detail) return '';
  const exact: Record<string, string> = {
    'health check older than configured months':
      'Giấy khám SK quá hạn theo cấu hình',
    'student has C08 violation records': 'Có bản ghi vi phạm C08',
    'ekyc_info empty': 'Chưa ghi nhận thông tin định danh',
    'progress below course program snapshot':
      'Tiến độ thấp hơn chương trình khung của khóa',
    'cccd_address_changed flag set — verify dossier':
      'CCCD đổi địa chỉ — cần rà soát hồ sơ',
  };
  if (exact[detail]) return exact[detail];
  const prefixes: [string, string][] = [
    ['ekyc status: ', 'Trạng thái định danh: '],
    ['absent in exam session ', 'Vắng kỳ sát hạch '],
    ['retention expired for part ', 'Hết hạn bảo lưu phần '],
    ['retention expiring for part ', 'Sắp hết hạn bảo lưu phần '],
  ];
  for (const [en, vi] of prefixes) {
    if (detail.startsWith(en)) {
      return vi + detail.slice(en.length).replace(' — must re-sit', ' — phải thi lại').replace(' in session ', ' trong kỳ ');
    }
  }
  return detail;
}

export const VEHICLE_ALERT_LABELS: Record<string, string> = {
  permit: 'Giấy phép tập lái',
  inspection: 'Đăng kiểm',
  insurance: 'Bảo hiểm',
  rental: 'Hợp đồng thuê',
};

export const STUDENT_ALERT_LABELS: Record<string, string> = {
  health_check_expired: 'Giấy khám SK hết hạn',
  dossier_incomplete: 'Hồ sơ chưa đủ',
  c08_violations: 'Vi phạm C08',
  ekyc_unverified: 'Chưa xác thực định danh',
  progress_below_standard: 'Tiến độ chưa đạt',
  cccd_address_changed: 'CCCD đổi địa chỉ',
  exam_absent: 'Vắng thi sát hạch',
  retention_expiring: 'Bảo lưu sắp hết hạn',
  retention_expired: 'Bảo lưu đã hết hạn',
};
