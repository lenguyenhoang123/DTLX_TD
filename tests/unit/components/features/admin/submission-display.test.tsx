import { submissionStatusLabel } from '@/components/features/admin/finance/submissions/submission-meta';
import { SubmissionTotals } from '@/components/features/admin/finance/submissions/SubmissionTotals';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { SubmissionView } from '@/api/models';
import { feeLabel, receivingAccount, remapSlipItems, slipItems, slipOptions, studentNames } from '@/components/features/admin/finance/submissions/submission-display';
import { submissionReceiptHtml } from '@/components/features/admin/finance/submissions/submission-print';

describe('Phiếu nộp hồ sơ', () => {
  it('hiện bốn tổng từ API và chỉ cảnh báo khi có phiếu ngoài tài khoản', () => {
    const totals = { count: 22, amount: 432100, paid_amount: 210000, outstanding: 222100, outside_account_count: 3 };
    const html = renderToStaticMarkup(<SubmissionTotals totals={totals} />);
    for (const text of ['22', '432.100', '210.000', '222.100', '3 phiếu có tiền chuyển']) expect(html).toContain(text);
    expect(renderToStaticMarkup(<SubmissionTotals totals={{ ...totals, outside_account_count: 0 }} />)).not.toContain('role="alert"');
    expect(renderToStaticMarkup(<SubmissionTotals />).match(/Chưa có dữ liệu/g)).toHaveLength(4);
  });

  it('gửi tài khoản theo lựa chọn và bỏ trường tài khoản khi trả tiền mặt', () => {
    expect(receivingAccount('TRANSFER', 'center')).toEqual({ center_account: true });
    expect(receivingAccount('TRANSFER', 'other')).toEqual({ center_account: false });
    expect(receivingAccount('TRANSFER', 'unknown')).toEqual({ center_account: null });
    expect(receivingAccount('CASH', 'other')).not.toHaveProperty('center_account');
  });

  it('in số phiếu và tên học viên, dùng nhãn cho hồ sơ đã xóa và mã phí lạ', () => {
    const view = { submission_no: 'PN-001', students: [{ enrollment_id: '1', full_name: 'Nguyễn An' }, { enrollment_id: '2', full_name: '' }] } as SubmissionView;
    const details = { enrollment_ids: ['1', '2'], fee_items: [{ fee_code: 'UNKNOWN_FEE', fee_name: 'UNKNOWN_FEE' }] } as Parameters<typeof submissionReceiptHtml>[1];
    const html = renderToStaticMarkup(<div dangerouslySetInnerHTML={{ __html: submissionReceiptHtml(view, details) }} />);
    expect(html).toContain('PN-001');
    expect(html).toContain('Nguyễn An, Hồ sơ đã xoá');
    expect(html).toContain('Khoản khác');
    expect(html).not.toContain('UNKNOWN_FEE');
    expect(studentNames({} as SubmissionView)).toBeUndefined();
    expect(submissionReceiptHtml({} as SubmissionView, details)).not.toContain('Học viên:');
    expect(feeLabel('FEE', undefined, [{ code: 'FEE', name: 'Lệ phí sát hạch' }])).toBe('Lệ phí sát hạch');
  });
});



describe('trạng thái phiếu nộp', () => {
  it.each([['PENDING', 'Chưa thanh toán'], ['PARTIAL', 'Thanh toán một phần'], ['PAID', 'Đã thanh toán'], ['CANCELLED', 'Đã huỷ'], ['XYZ', 'Chưa cập nhật']])('%s hiện %s', (status, label) => {
    expect(submissionStatusLabel(status)).toBe(label);
  });

  it('giữ tên khoản phí lúc lập phiếu khi biểu phí đã đổi tên', () => {
    expect(feeLabel('TUITION', 'Học phí 2025', [{ code: 'TUITION', name: 'Học phí 2026' }])).toBe('Học phí 2025');
  });

  it('chỉ hiện khoản PHIEU_ của hạng đã biết, ẩn toàn bộ khi chưa biết hạng', () => {
    const catalog = [
      { code: 'PHIEU_HOCPHI_B' },
      { code: 'PHIEU_HOCPHI_C1' },
      { code: 'SUBMISSION_FEE' },
    ];
    expect(slipOptions(catalog, 'B').map((item) => item.code)).toEqual(['PHIEU_HOCPHI_B', 'SUBMISSION_FEE']);
    expect(slipOptions(catalog).map((item) => item.code)).toEqual(['SUBMISSION_FEE']);
  });

  it('chỉ lấy khoản phí được cấu hình theo đúng hạng mới', () => {
    const catalog = [
      { code: 'PHIEU_HOCPHI_B' },
      { code: 'PHIEU_THUE_B' },
      { code: 'PHIEU_HOCPHI_C1' },
      { code: 'SUBMISSION_FEE' },
    ];
    expect(slipItems(catalog, 'C1')).toEqual([{ fee_code: 'PHIEU_HOCPHI_C1', quantity: 0 }]);
    expect(slipOptions(catalog, 'C1').map((item) => item.code)).toEqual(['PHIEU_HOCPHI_C1', 'SUBMISSION_FEE']);
    expect(remapSlipItems([], catalog, 'C1')).toEqual([{ fee_code: 'PHIEU_HOCPHI_C1', quantity: 0 }]);
  });

  it('đổi hạng giữ số lượng và ghi chú, giữ khoản tự thêm và bỏ mã hạng cũ', () => {
    const items = [
      { fee_code: 'PHIEU_HOCPHI_B', quantity: 3, note: 'đã thu đợt 1' },
      { fee_code: 'PHIEU_THUE_B', quantity: 0 },
      { fee_code: 'KHOAN_KHAC_1', quantity: 2, note: 'tự thêm' },
      { fee_code: 'PHIEU_LA_B', quantity: 9, note: 'không nhận diện' },
    ];
    const catalog = [
      { code: 'PHIEU_HOCPHI_C1' },
      { code: 'PHIEU_THUE_C1' },
    ];
    expect(remapSlipItems(items, catalog, 'C1')).toEqual([
      { fee_code: 'PHIEU_HOCPHI_C1', quantity: 3, note: 'đã thu đợt 1' },
      { fee_code: 'PHIEU_THUE_C1', quantity: 0 },
      { fee_code: 'KHOAN_KHAC_1', quantity: 2, note: 'tự thêm' },
    ]);
    expect(remapSlipItems(items, catalog)).toEqual([{ fee_code: 'KHOAN_KHAC_1', quantity: 2, note: 'tự thêm' }]);
  });

  it('đổi từ hạng chỉ có phí hồ sơ sang hạng có thêm học phí thì thêm khoản mới và giữ dữ liệu phí hồ sơ', () => {
    const items = [{ fee_code: 'PHIEU_HOSO_B', quantity: 4, note: 'đã thu hồ sơ' }];
    const catalog = [{ code: 'PHIEU_HOCPHI_C1' }, { code: 'PHIEU_HOSO_C1' }];

    expect(remapSlipItems(items, catalog, 'C1')).toEqual([
      { fee_code: 'PHIEU_HOCPHI_C1', quantity: 0 },
      { fee_code: 'PHIEU_HOSO_C1', quantity: 4, note: 'đã thu hồ sơ' },
    ]);
  });
});
