import { maskStudentIdentity } from '@/lib/mask-student-identity';
import { escapeHtml as escapeHtmlShared } from '@/lib/print';
import type { CertPrintView } from '@/api/models';

const escapeHtml = (v: string | undefined | null) => escapeHtmlShared(v ?? '');

export function certPageHtml(d: CertPrintView): string {
  return `<div class="print-page">
  <h2 style="margin:0 0 4px">CHỨNG CHỈ HOÀN THÀNH KHOÁ ĐÀO TẠO</h2>
  <p style="margin:0 0 16px;color:#666">Bản in nội bộ — chưa phải phôi chứng chỉ chính thức</p>
  <table style="font-size:14px;line-height:1.8">
    <tr><td style="padding-right:24px;color:#666">Học viên</td><td><b>${escapeHtml(d.student_code)} — ${escapeHtml(d.full_name)}</b></td></tr>
    <tr><td style="padding-right:24px;color:#666">CCCD</td><td>${escapeHtml(maskStudentIdentity(d.cccd_number))}</td></tr>
    <tr><td style="padding-right:24px;color:#666">Hạng đào tạo</td><td>${escapeHtml(d.license_class ?? '—')}</td></tr>
    <tr><td style="padding-right:24px;color:#666">Số chứng chỉ</td><td><b>${escapeHtml(d.cert_no ?? 'Chưa cấp')}</b></td></tr>
  </table>
</div>`;
}



// BatchCertDialog — "Đánh dấu học viên → In chứng chỉ đã chọn"
// (§15.3). Mỗi HV một tx riêng qua printCertificate: đã cấp → in
// lại số cũ; chưa cấp → nhập số từng HV (không tự sinh quy tắc số).
