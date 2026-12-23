import { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/shared/Field';
import { CopyTableButton } from '@/components/shared/CopyTableButton';
import { Loading } from '@/components/shared/Feedback';
import { printPages, printTableHtml } from '@/lib/print';
import { fmtMoney } from '@/components/features/admin/format';
import { usePeriodFinanceReport } from '@/api/endpoints/finance/finance';
import { panel } from '@/components/features/admin/finance/extended-shared';

export function FinanceReportsPage() {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [compareYear, setCompareYear] = useState(thisYear - 1);
  const [granularity, setGranularity] = useState<'month' | 'quarter'>('month');

  const q = usePeriodFinanceReport({ year, compare_year: compareYear, granularity });
  const rep = q.data?.data;

  const pctDiff = useMemo(() => {
    if (!rep || rep.compare_revenue <= 0) return null;
    return (((rep.operating_revenue - rep.compare_revenue) / rep.compare_revenue) * 100).toFixed(1);
  }, [rep]);

  if (q.isPending) return <Loading label="Đang tổng hợp báo cáo tài chính..." />;

  const headers = [
    'Kỳ',
    `Doanh thu ${year}`,
    `Chi phí ${year}`,
    `Chênh lệch ${year}`,
    'Thu hộ',
    'Nộp hộ',
    `Doanh thu ${compareYear}`,
    `Chi phí ${compareYear}`,
  ];

  const exportRows = (rep?.periods ?? []).map((p) => [
    p.label,
    fmtMoney(p.revenue),
    fmtMoney(p.expense),
    fmtMoney(p.net_operating),
    fmtMoney(p.pass_through_in),
    fmtMoney(p.pass_through_out),
    fmtMoney(p.compare_revenue),
    fmtMoney(p.compare_expense),
  ]);

  return (
    <section className="space-y-5">
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">Báo cáo tài chính</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tổng hợp doanh thu, chi phí, chênh lệch hoạt động, tồn quỹ thực tế và khoản thu hộ/nộp
            hộ theo tháng, quý, năm kèm so sánh cùng kỳ.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Kỳ phân tích"
            value={granularity}
            onChange={(e) => setGranularity(e.target.value as 'month' | 'quarter')}
            className="w-44"
          >
            <option value="month">Theo tháng</option>
            <option value="quarter">Theo quý</option>
          </Select>
          <Select
            aria-label="Năm báo cáo"
            value={String(year)}
            onChange={(e) => setYear(Number(e.target.value))}
            className="w-40"
          >
            {[thisYear - 1, thisYear, thisYear + 1].map((y) => (
              <option key={y} value={y}>
                Năm {y}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Năm so sánh"
            value={String(compareYear)}
            onChange={(e) => setCompareYear(Number(e.target.value))}
            className="w-40"
          >
            {[thisYear - 2, thisYear - 1, thisYear].map((y) => (
              <option key={y} value={y}>
                So với {y}
              </option>
            ))}
          </Select>
          <CopyTableButton
            label="Sao chép Excel"
            headers={headers}
            rows={() => Promise.resolve(exportRows)}
          />
          <Button
            variant="outline"
            onClick={() =>
              void printPages(
                printTableHtml({
                  title: `BÁO CÁO TÀI CHÍNH NĂM ${year} (SO SÁNH NĂM ${compareYear})`,
                  subtitle: `Doanh thu HĐ: ${fmtMoney(rep?.operating_revenue)} · Chi phí HĐ: ${fmtMoney(rep?.operating_expense)} · Chênh lệch: ${fmtMoney(rep?.operating_net)} · Tồn quỹ: ${fmtMoney(rep?.cash_balance)}`,
                  headers,
                  rows: exportRows,
                }),
              )
            }
          >
            <Printer size={15} /> In báo cáo
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className={panel}>
          <p className="text-xs text-muted-foreground">Doanh thu hoạt động ({year})</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-success">
            {fmtMoney(rep?.operating_revenue)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Năm {compareYear}: {fmtMoney(rep?.compare_revenue)}
            {pctDiff ? ` (${Number(pctDiff) >= 0 ? '+' : ''}${pctDiff}%)` : ''}
          </p>
        </div>
        <div className={panel}>
          <p className="text-xs text-muted-foreground">Chi phí hoạt động ({year})</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-warning">
            {fmtMoney(rep?.operating_expense)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Năm {compareYear}: {fmtMoney(rep?.compare_expense)}
          </p>
        </div>
        <div className={panel}>
          <p className="text-xs text-muted-foreground">Chênh lệch hoạt động</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {fmtMoney(rep?.operating_net)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">Không bao gồm khoản thu hộ/nộp hộ</p>
        </div>
        <div className={panel}>
          <p className="text-xs text-muted-foreground">Tồn quỹ dòng tiền thực tế</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-blue-900">
            {fmtMoney(rep?.cash_balance)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Công nợ phải thu: {fmtMoney(rep?.receivable_debt)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className={panel}>
          <p className="text-xs text-muted-foreground">Tổng thu hộ trong năm ({year})</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">
            {fmtMoney(rep?.pass_through_in)}
          </p>
          <p className="text-xs text-muted-foreground">Lệ phí thi, phí tập sân, thuế giữ hộ</p>
        </div>
        <div className={panel}>
          <p className="text-xs text-muted-foreground">Đã nộp lại cơ quan ({year})</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">
            {fmtMoney(rep?.pass_through_out)}
          </p>
        </div>
        <div className={panel}>
          <p className="text-xs text-muted-foreground">Khoản thu hộ đang giữ / chờ nộp</p>
          <p className="mt-1 text-lg font-semibold tabular-nums text-warning">
            {fmtMoney(rep?.pass_through_held)}
          </p>
          <p className="text-xs text-muted-foreground">
            Chờ duyệt chi: {fmtMoney(rep?.pending_approval_sum)}
          </p>
        </div>
      </div>

      <div className={panel}>
        <h2 className="mb-3 text-base font-semibold">
          Bảng phân tích theo {granularity === 'quarter' ? 'quý' : 'tháng'} ({year} vs {compareYear})
        </h2>
        <div className="ops-data-table">
          <div className="ops-table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Kỳ</th>
                  <th className="text-right">Doanh thu {year}</th>
                  <th className="text-right">Chi phí {year}</th>
                  <th className="text-right">Chênh lệch {year}</th>
                  <th className="text-right">Thu hộ</th>
                  <th className="text-right">Nộp hộ</th>
                  <th className="text-right">Doanh thu {compareYear}</th>
                  <th className="text-right">Chi phí {compareYear}</th>
                </tr>
              </thead>
              <tbody>
                {(rep?.periods ?? []).map((p) => (
                  <tr key={p.label}>
                    <td className="font-semibold">{p.label}</td>
                    <td className="whitespace-nowrap text-right">{fmtMoney(p.revenue)}</td>
                    <td className="whitespace-nowrap text-right">{fmtMoney(p.expense)}</td>
                    <td className="whitespace-nowrap text-right font-semibold">
                      {fmtMoney(p.net_operating)}
                    </td>
                    <td className="whitespace-nowrap text-right text-muted-foreground">
                      {fmtMoney(p.pass_through_in)}
                    </td>
                    <td className="whitespace-nowrap text-right text-muted-foreground">
                      {fmtMoney(p.pass_through_out)}
                    </td>
                    <td className="whitespace-nowrap text-right text-muted-foreground">
                      {fmtMoney(p.compare_revenue)}
                    </td>
                    <td className="whitespace-nowrap text-right text-muted-foreground">
                      {fmtMoney(p.compare_expense)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
