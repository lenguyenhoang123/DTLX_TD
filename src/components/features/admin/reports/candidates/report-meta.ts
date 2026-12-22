// CN-C15 — nhãn dùng chung cho báo cáo thí sinh (5 tabs).
export const panel = 'rounded-lg border bg-card p-4 sm:p-5';

export const CANDIDATE_SOURCES: Record<string, string> = {
  CENTER: 'Nộp tại trung tâm',
  INVESTOR: 'Qua đối tác xe',
  ONLINE: 'Đăng ký online',
};

export const RESULT_STATUS: Record<string, { label: string; tone: 'good' | 'bad' | 'warn' | 'muted' }> = {
  PASS: { label: 'Đạt', tone: 'good' },
  FAIL: { label: 'Không đạt', tone: 'bad' },
  ABSENT: { label: 'Vắng thi', tone: 'warn' },
  NOT_TAKEN: { label: 'Chưa thi', tone: 'muted' },
  NOT_APPLICABLE: { label: 'Không áp dụng', tone: 'muted' },
};

export const SESSION_TYPES: Record<string, string> = {
  GRADUATION: 'Tốt nghiệp',
  OFFICIAL_EXAM: 'Sát hạch chính thức',
};

export const PART_RESULT: Record<string, { label: string; tone: 'good' | 'bad' | 'warn' | 'muted' }> = {
  PASS: { label: 'Đạt', tone: 'good' },
  FAIL: { label: 'Không đạt', tone: 'bad' },
  ABSENT: { label: 'Vắng', tone: 'warn' },
  NOT_TAKEN: { label: 'Chưa thi', tone: 'muted' },
  NOT_APPLICABLE: { label: 'Miễn', tone: 'muted' },
};

// Nhãn mã phần thi — tái dùng catalog động của examination
// (fallback = chính mã code khi catalog thiếu).
export { partLabel } from '@/components/features/admin/examination/exam-meta';

export const FIN_DIRECTION: Record<string, string> = {
  IN: 'Thu',
  OUT: 'Chi',
};

export const FIN_STATUS: Record<string, { label: string; tone: 'good' | 'bad' | 'warn' | 'muted' }> = {
  PAID: { label: 'Đã thanh toán', tone: 'good' },
  APPROVED: { label: 'Đã duyệt', tone: 'good' },
  PARTIAL: { label: 'Thanh toán một phần', tone: 'warn' },
  PENDING: { label: 'Chờ duyệt', tone: 'warn' },
  REJECTED: { label: 'Từ chối', tone: 'bad' },
  CANCELLED: { label: 'Đã huỷ', tone: 'muted' },
};
