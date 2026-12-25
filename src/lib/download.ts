/** Tải một Blob về máy dưới tên tệp cho trước. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Bọc nội dung HTML thành trang mà Microsoft Word mở được, đúng khổ A4. */
export function wordHtml(body: string, landscape = false): string {
  const size = landscape ? '29.7cm 21cm;mso-page-orientation:landscape' : '21cm 29.7cm';
  return `<html xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><style>
@page Trang{size:${size};margin:1.6cm}
div.Trang{page:Trang}
body{font-family:"Times New Roman",serif;font-size:12pt}
table.print-table{border-collapse:collapse;width:100%}
table.print-table th,table.print-table td{border:1px solid #999;padding:4px 6px;text-align:left;vertical-align:top}
</style></head><body><div class="Trang">${body}</div></body></html>`;
}

// tệp .doc dạng HTML; thay bằng .docx theo mẫu nhà nước khi làm đợt biểu mẫu.
export function saveWord(body: string, filename: string, landscape = false): void {
  saveBlob(new Blob(['\uFEFF', wordHtml(body, landscape)], { type: 'application/msword;charset=utf-8' }), filename);
}
