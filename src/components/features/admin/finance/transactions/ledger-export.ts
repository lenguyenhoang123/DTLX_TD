import { sanitizeCell, type ClipboardRow } from '@/lib/clipboard';
import type { ListTransactionsParams } from '@/api/models';

/** Các bộ lọc màn hình mà endpoint CSV không nhận. */
export type LedgerCsvFilter = Pick<
  ListTransactionsParams,
  'category' | 'money_group' | 'payment_status'
>;

/** Có bộ lọc CSV không hỗ trợ (danh mục, nhóm tiền, trạng thái, ô tìm) hay không. */
export function needsFilteredCsv(filters: LedgerCsvFilter, search: string): boolean {
  return Boolean(search || filters.category || filters.money_group || filters.payment_status);
}

function csvCell(value: string | number | null | undefined): string {
  const text = sanitizeCell(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** CSV UTF-8 từ header + các dòng đã định dạng của bảng. */
export function toCsv(headers: readonly string[], rows: readonly ClipboardRow[]): string {
  return [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
}

/**
 * CSV của sổ thu chi: khi bộ lọc màn hình vượt khả năng endpoint CSV thì
 * lấy toàn bộ kết quả đã lọc (cùng dữ liệu với "Sao chép bảng"), còn lại
 * giữ file do API cũ trả.
 */
export async function ledgerCsv(options: {
  filters: LedgerCsvFilter;
  search: string;
  headers: readonly string[];
  filteredRows: () => Promise<readonly ClipboardRow[]>;
  apiCsv: () => Promise<string | Blob>;
}): Promise<string | Blob> {
  if (!needsFilteredCsv(options.filters, options.search)) return options.apiCsv();
  return toCsv(options.headers, await options.filteredRows());
}
