import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FinanceMonthlyChart } from '@/components/features/admin/finance/overview/FinanceMonthlyChart';

const months = Array.from({ length: 12 }, (_, i) => ({
  month: i + 1,
  income: i === 0 ? 10_000_000 : 0,
  expense: i === 0 ? 4_000_000 : 0,
}));

describe('Biểu đồ doanh thu và chi phí theo tháng (YC-46)', () => {
  it('là SVG thuần có aria-label và chọn được năm', () => {
    const html = renderToStaticMarkup(
      <FinanceMonthlyChart
        months={months}
        year={2026}
        years={[2026, 2025]}
        onYearChange={() => {}}
      />,
    );
    expect(html).toContain('<svg');
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Doanh thu và chi phí theo tháng năm 2026"');
    expect(html).toContain('aria-label="Năm xem biểu đồ tài chính"');
    expect(html).toContain('<option value="2025">2025</option>');
    // Đủ 12 nhãn tháng.
    for (let m = 1; m <= 12; m++) expect(html).toContain(`>T${m}<`);
  });

  it('bảng số liệu mở ra được và màu lấy từ biến giao diện', () => {
    const html = renderToStaticMarkup(
      <FinanceMonthlyChart months={months} year={2026} />,
    );
    expect(html).toContain('<details');
    expect(html).toContain('Xem bảng số liệu');
    expect(html).toContain('Chênh lệch');
    expect(html).toContain('10.000.000đ');
    expect(html).toContain('4.000.000đ');
    expect(html).toContain('6.000.000đ');
    expect(html).toContain('fill="var(--brand)"');
    expect(html).toContain('fill="var(--warn)"');
    expect(html).not.toMatch(/#[0-9a-f]{3,6}\b/i);
  });

  it('thiếu dữ liệu vẫn vẽ đủ 12 tháng bằng 0', () => {
    const html = renderToStaticMarkup(<FinanceMonthlyChart year={2026} />);
    expect(html.match(/>T\d+</g)).toHaveLength(12);
    expect(html).toContain('0đ');
  });
});
