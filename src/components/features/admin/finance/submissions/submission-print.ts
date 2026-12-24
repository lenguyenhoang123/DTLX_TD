import type { SubmissionView } from '@/api/models';
import { fmtDate, fmtDateTime, fmtMoney, PAYMENT_METHODS } from '@/components/features/admin/format';
import { feeLabel, studentNames } from './submission-display';
import { escapeHtml } from '@/lib/print';
import { detailsOf } from '@/components/features/admin/finance/billing-shared';
import { submissionStatusLabel } from '@/components/features/admin/finance/submissions/submission-meta';

export function submissionReceiptHtml(
  s: SubmissionView,
  d: ReturnType<typeof detailsOf>,
  catalog: { code: string; name: string }[] = [],
): string {
  const feeRows = (d.fee_items ?? [])
    .map(
      (f) =>
        `<tr><td>${escapeHtml(feeLabel(f.fee_code, f.fee_name, catalog))}</td>` +
        `<td style="text-align:right">${escapeHtml(fmtMoney(f.unit_amount))}</td>` +
        `<td style="text-align:right">${f.quantity ?? ''}</td>` +
        `<td style="text-align:right">${escapeHtml(fmtMoney(f.total_amount))}</td></tr>`,
    )
    .join('');
  const names = studentNames(s);
  const payRows = (d.payments ?? [])
    .map(
      (p) =>
        `<tr><td>${escapeHtml(fmtDate(p.paid_at))}</td>` +
        `<td style="text-align:right">${escapeHtml(fmtMoney(p.amount))}</td>` +
        `<td>${escapeHtml(PAYMENT_METHODS[p.payment_method ?? ''] ?? p.payment_method ?? '')}</td>` +
        `<td>${escapeHtml(p.reference ?? '')}</td><td>${escapeHtml(p.paid_by ?? '')}</td></tr>`,
    )
    .join('');
  return `<div class="print-page">
  <p class="print-meta"><i>Bản in nội bộ — chưa phải phôi phiếu thu chính thức</i></p>
  <h2 style="margin:0 0 8px;font-size:18px">PHIẾU NỘP HỒ SƠ ${escapeHtml(s.submission_no ?? '')}</h2>
  <table class="print-table"><tbody>
    <tr><td><b>Nhà đầu tư</b></td><td>${escapeHtml(`${s.investor_code ?? ''} ${s.investor_name ?? ''}`.trim())}</td></tr>
    <tr><td><b>Ngày lập</b></td><td>${escapeHtml(fmtDateTime(s.created_at))}</td></tr>
    <tr><td><b>Trạng thái</b></td><td>${escapeHtml(submissionStatusLabel(s.approval_status))}</td></tr>
    <tr><td><b>Khóa học</b></td><td>${escapeHtml(String(d.course_code ?? '—'))}</td></tr>
    <tr><td><b>Số hồ sơ</b></td><td>${(d.enrollment_ids ?? []).length}</td></tr>
    <tr><td><b>Phải thu</b></td><td>${escapeHtml(fmtMoney(s.amount))}</td></tr>
    <tr><td><b>Đã thu</b></td><td>${escapeHtml(fmtMoney(s.paid_amount))}</td></tr>
    <tr><td><b>Còn nợ</b></td><td>${escapeHtml(fmtMoney(s.outstanding))}</td></tr>
  </tbody></table>
  ${names?.length ? `<p><b>Học viên:</b> ${escapeHtml(names.join(', '))}</p>` : ''}
  ${feeRows ? `<h3 style="font-size:14px;margin:16px 0 4px">Khoản thu</h3><table class="print-table"><thead><tr><th>Khoản thu</th><th>Đơn giá</th><th>SL</th><th>Thành tiền</th></tr></thead><tbody>${feeRows}</tbody></table>` : ''}
  <h3 style="font-size:14px;margin:16px 0 4px">Lịch sử thanh toán</h3>
  ${payRows ? `<table class="print-table"><thead><tr><th>Ngày</th><th>Số tiền</th><th>Phương thức</th><th>Tham chiếu</th><th>Người nộp</th></tr></thead><tbody>${payRows}</tbody></table>` : '<p class="print-meta">Chưa ghi nhận khoản thanh toán nào.</p>'}
</div>`;
}
