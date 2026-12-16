/** Tải CSV xuống — BOM UTF-8 do BE đã thêm (giữ thêm 1 BOM tại
 * đây an toàn cho file CSV lấy từ endpoint nội bộ). */
export function downloadCsv(csv: string | Blob, filename: string) {
  const blob =
    csv instanceof Blob
      ? new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' })
      : new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Tải file binary (xlsx/pdf/zip) — BE đã set Content-Type đúng. */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
