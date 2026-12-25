import type { CertificateView } from '@/api/models';
import { downloadEnrollmentDossier } from '@/api/endpoints/enrollments/enrollments';

/** Số giấy xác nhận trong ô nhập: chữ người dùng đã gõ (kể cả đã xóa trắng) thắng số gợi ý. */
export function certNoInput(typed: string | undefined, suggested: string | undefined): string {
  return typed ?? suggested?.trim() ?? '';
}

const score = (value?: number | null) =>
  value == null ? '—' : value.toLocaleString('vi-VN', { maximumFractionDigits: 2 });

/** Điểm bốn phần theo thứ tự cột; chữ chi ghi kèm phần sa hình. */
export function certScores(c: CertificateView): string[] {
  const yard = score(c.score_yard);
  return [
    score(c.score_theory),
    score(c.score_simulation),
    c.score_chu_chi == null ? yard : `${yard} · chữ chi ${score(c.score_chu_chi)}`,
    score(c.score_road),
  ];
}

/** Người đạt tốt nghiệp được chọn sẵn để in chứng chỉ. */
export function graduatedIds(rows: readonly CertificateView[]): Set<string> {
  return new Set(rows.flatMap((c) => (c.graduated && c.enrollment_id ? [c.enrollment_id] : [])));
}

/** Tải gói ZIP hồ sơ của một học viên. */
export async function saveDossierZip(cert: CertificateView): Promise<void> {
  if (!cert.enrollment_id) return;
  const url = URL.createObjectURL(await downloadEnrollmentDossier(cert.enrollment_id));
  const a = document.createElement('a');
  a.href = url;
  a.download = `ho-so-${cert.student_code ?? cert.enrollment_id}.zip`;
  a.click();
  URL.revokeObjectURL(url);
}
