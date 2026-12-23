

export const VOUCHER_CATEGORIES: Record<string, { label: string; dir: 'IN' | 'OUT' }> = {
  UTILITIES: { label: 'Điện, nước, mặt bằng', dir: 'OUT' },
  FACILITY_MAINT: { label: 'Bảo trì sân bãi, Cabin, thiết bị', dir: 'OUT' },
  SOFTWARE_DAT: { label: 'Phần mềm, thiết bị DAT', dir: 'OUT' },
  OFFICE_ADMIN: { label: 'Văn phòng, hành chính', dir: 'OUT' },
  OTHER_EXPENSE: { label: 'Chi vận hành khác', dir: 'OUT' },
  SENSOR_YARD: { label: 'Tập xe sân cảm biến', dir: 'IN' },
  OTHER_INCOME: { label: 'Thu hoạt động khác', dir: 'IN' },
};

export const VOUCHER_STATUS: Record<string, { label: string; tone: 'good' | 'warn' | 'bad' | 'muted' }> = {
  PENDING: { label: 'Chờ duyệt', tone: 'warn' },
  APPROVED: { label: 'Đã duyệt', tone: 'good' },
  PAID: { label: 'Đã thu/chi', tone: 'good' },
  REJECTED: { label: 'Không duyệt', tone: 'bad' },
  CANCELLED: { label: 'Đã huỷ', tone: 'muted' },
};

// ==================== 1. Thu – Chi vận hành chung (/admin/vouchers) ====================
