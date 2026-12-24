export type QuotaStatusTone = 'good' | 'bad' | 'warn';

export interface QuotaSubmissionStatus {
  label: string;
  tone: QuotaStatusTone;
}

export function quotaSubmissionStatus(
  allocatedSlots?: number | null,
  submittedSlots?: number | null,
): QuotaSubmissionStatus {
  const allocated = finiteNumber(allocatedSlots) ?? 0;
  const submitted = finiteNumber(submittedSlots) ?? 0;
  const difference = Math.trunc(submitted - allocated);
  if (difference > 0) return { label: `Vượt ${difference}`, tone: 'bad' as const };
  if (difference === 0) return { label: 'Đã đủ', tone: 'good' as const };
  return { label: `Còn ${Math.abs(difference)}`, tone: 'warn' as const };
}

export interface QuotaSummaryRow {
  points?: number | null;
  allocated_slots?: number | null;
  submitted_slots?: number | null;
  training_students?: number | null;
}

export interface QuotaServerTotals {
  points?: number | null;
  allocatedSlots?: number | null;
  submittedSlots?: number | null;
}

export interface QuotaAllocationSummary {
  points: number | null;
  allocatedSlots: number | null;
  submittedSlots: number | null;
  trainingStudents: number | null;
  status: QuotaSubmissionStatus | null;
}

export interface QuotaListExtras {
  meta?: unknown;
  totals: QuotaServerTotals;
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function firstFinite(...values: unknown[]): number | null {
  for (const value of values) {
    const number = finiteNumber(value);
    if (number !== null) return number;
  }
  return null;
}

/** Đọc meta/tổng hợp do máy chủ trả kèm danh sách phân bổ (nếu có). */
export function extractQuotaListExtras(body: unknown): QuotaListExtras {
  if (!isRecord(body)) return { totals: {} };
  const totals = isRecord(body.totals) ? body.totals : {};
  return {
    meta: body.meta,
    totals: {
      points: firstFinite(
        totals.total_points,
        totals.points,
        body.total_points,
        body.total_points_value,
        body.points,
      ),
      allocatedSlots: firstFinite(
        totals.total_allocated_slots,
        totals.allocated_slots,
        body.total_allocated_slots,
        body.allocated_slots,
      ),
      submittedSlots: firstFinite(
        totals.total_submitted_slots,
        totals.submitted_slots,
        body.total_submitted_slots,
        body.submitted_slots,
      ),
    },
  };
}

/** Danh sách có đang bị phân trang/giới hạn hơn số dòng đang có hay không. */
export function isQuotaListPaginated(rowCount: number, meta: unknown): boolean {
  if (!isRecord(meta)) return false;
  const total = finiteNumber(meta.total);
  const totalPages = finiteNumber(meta.total_pages);
  const page = finiteNumber(meta.page);
  return (
    (total !== null && total > rowCount) ||
    (totalPages !== null && totalPages > 1) ||
    (page !== null && page > 1)
  );
}

/**
 * Tổng hợp dòng cuối bảng.
 * - Chỉ cộng trực tiếp các dòng khi đang hiển thị trọn danh sách nhà đầu tư.
 * - Danh sách phân trang dùng tổng do máy chủ gửi; thiếu số nào thì để trống (null).
 * - Không tự bịa số 0 cho số liệu bị thiếu.
 */
export function summarizeQuotaAllocations(options: {
  rows: readonly QuotaSummaryRow[];
  fullList: boolean;
  serverTotals?: QuotaServerTotals | null;
  preferredPoints?: number | null;
  submittedMissingIsZero?: boolean;
}): QuotaAllocationSummary {
  const {
    rows,
    fullList,
    serverTotals,
    preferredPoints,
    submittedMissingIsZero = false,
  } = options;

  const sum = (
    field: 'points' | 'allocated_slots' | 'submitted_slots' | 'training_students',
    missingIsZero = false,
  ): number | null => {
    if (rows.length === 0) return null;
    let total = 0;
    for (const row of rows) {
      const value = finiteNumber(row[field]);
      if (value === null) {
        if (!missingIsZero) return null;
        continue;
      }
      total += value;
    }
    return total;
  };

  const points =
    finiteNumber(preferredPoints) ??
    (fullList ? sum('points') : null) ??
    finiteNumber(serverTotals?.points);
  const allocatedSlots =
    (fullList ? sum('allocated_slots') : null) ??
    finiteNumber(serverTotals?.allocatedSlots);
  const submittedSlots =
    (fullList ? sum('submitted_slots', submittedMissingIsZero) : null) ??
    finiteNumber(serverTotals?.submittedSlots);
  const status =
    allocatedSlots !== null && submittedSlots !== null
      ? quotaSubmissionStatus(allocatedSlots, submittedSlots)
      : null;

  const trainingStudents = fullList ? sum('training_students') : null;

  return { points, allocatedSlots, submittedSlots, trainingStudents, status };
}
