/**
 * Sao chép bảng sang Excel — HDSD §3/§20.2: "phần mềm chép bảng vào
 * bộ nhớ tạm, mở Excel rồi bấm Ctrl + V để dán". Clipboard TSV
 * (không phải tải CSV): ô phân cách bằng TAB, dòng bằng newline —
 * Excel dán thẳng thành bảng.
 */

/** Một dòng dữ liệu = mảng ô theo đúng thứ tự cột của header. */
export type ClipboardRow = readonly (string | number | null | undefined)[];

/** Ký tự mở đầu ô nguy hiểm khi dán vào Excel (=, +, -, @ → công thức). */
const FORMULA_PREFIX = /^[=+\-@]/;
/** Số âm là dữ liệu, không phải công thức — không thêm nháy đơn. */
const NEGATIVE_NUMBER = /^-\d/;

/**
 * Vệ ô dữ liệu cho clipboard TSV:
 * - TAB/xuống dòng trong ô → khoảng trắng (không vỡ cột/dòng khi dán)
 * - Chuỗi mở đầu = + - @ → thêm dấu nháy đơn ' để Excel coi là text
 *   (chống spreadsheet formula injection — [A04 §12]). Số âm giữ
 *   nguyên.
 */
export function sanitizeCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  // eslint-disable-next-line no-control-regex -- ký tự điều khiển cần loại
  let s = String(value).replace(/[\x00-\x1f]+/g, ' ').trim();
  if (FORMULA_PREFIX.test(s) && !NEGATIVE_NUMBER.test(s)) s = "'" + s;
  return s;
}

/** TSV hoàn chỉnh: header + các dòng, nối bằng \n — Unicode giữ nguyên. */
export function buildTsv(headers: readonly string[], rows: readonly ClipboardRow[]): string {
  const lines = [headers.map(sanitizeCell).join('\t')];
  for (const r of rows) lines.push(r.map(sanitizeCell).join('\t'));
  return lines.join('\n');
}

/**
 * Sao chép TSV vào clipboard. Trả false khi Clipboard API không có
 * (HTTP cũ/quyền bị chặn) — caller hiển thị thông báo thất bại.
 * Fallback textarea cho môi trường thiếu navigator.clipboard.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback: execCommand deprecated nhưng còn trên trình duyệt cũ.
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}
