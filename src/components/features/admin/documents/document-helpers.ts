import { toast } from 'sonner';
import { downloadDocument } from '@/api/endpoints/documents/documents';
import type { DocMeta, DocumentUploadRequestCategory } from '@/api/models';
import { DocumentUploadRequestCategory as UploadCat } from '@/api/models';

export const UPLOAD_CATEGORIES: DocumentUploadRequestCategory[] = [
  UploadCat.LESSON_PLAN,
  UploadCat.TEXTBOOK,
  UploadCat.FORM_TEMPLATE,
  UploadCat.REGULATION,
  UploadCat.ATTACHMENT,
  UploadCat.OTHER,
];

export const LICENSE_CLASSES = ['A1', 'A', 'B', 'C1', 'C', 'D1', 'D2', 'D', 'E', 'F'];

/** Môn học dùng cho giáo án, tài liệu — giá trị lưu vào meta.subject. */
export const SUBJECT_OPTIONS = [
  'Pháp luật giao thông đường bộ',
  'Cấu tạo và sửa chữa thông thường',
  'Đạo đức, văn hoá giao thông',
  'Kỹ thuật lái xe',
  'Mô phỏng tình huống giao thông',
  'Thực hành lái xe',
  'Chung',
] as const;

/** Tên tệp gốc kèm theo tài liệu, nếu bản ghi có lưu (meta.file_name). */
export function documentFileName(meta?: DocMeta): string | undefined {
  const name = (meta as (DocMeta & { file_name?: string }) | undefined)?.file_name?.trim();
  return name || undefined;
}

export function fmtSize(b?: number | null): string {
  if (b == null) return '—';
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}

export async function openDownload(id: string) {
  const res = await downloadDocument(id);
  const url = res.data?.url;
  if (url) window.open(url, '_blank', 'noopener');
  else toast.error('Không lấy được liên kết tải');
}
