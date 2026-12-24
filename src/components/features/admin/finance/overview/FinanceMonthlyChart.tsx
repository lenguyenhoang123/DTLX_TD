import type { FinanceSummaryMonthlyItem } from '@/api/models';
import { Select } from '@/components/shared/Field';
import { fmtMoney } from '@/components/features/admin/format';

// Biểu đồ cột "Doanh thu và chi phí theo tháng" bằng SVG thuần.
// Không gọi API: dữ liệu do trang truyền vào (bản xem thử dùng dữ liệu
// mẫu/không có API). Màu lấy từ biến giao diện chung.

const W = 720;
const H = 260;
const LEFT = 56;
const RIGHT = 12;
const TOP = 16;
const BOTTOM = 28;
const INCOME_COLOR = 'var(--brand)';
const EXPENSE_COLOR = 'var(--warn)';

function niceStep(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / pow;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nice * pow;
}

const axisLabel = (v: number) => (v / 1_000_000).toLocaleString('vi-VN');

function Bar({
  x,
  value,
  top,
  color,
  label,
}: {
  x: number;
  value: number;
  top: number;
  color: string;
  label: string;
}) {
  const base = H - BOTTOM;
  const height = top > 0 ? Math.max(0, (value / top) * (base - TOP)) : 0;
  if (height <= 0) return null;
  return (
    <rect
      x={x}
      y={base - height}
      width={16}
      height={height}
      rx={3}
      fill={color}
    >
      <title>{label}</title>
    </rect>
  );
}

export function FinanceMonthlyChart({
  months,
  year,
  years,
  onYearChange,
  showTable = true,
}: {
  months?: FinanceSummaryMonthlyItem[];
  year: number;
  years?: number[];
  showTable?: boolean;
  onYearChange?: (year: number) => void;
}) {
  const data = Array.from({ length: 12 }, (_, i) => {
    const found = months?.find((m) => m.month === i + 1);
    return { month: i + 1, income: found?.income ?? 0, expense: found?.expense ?? 0 };
  });
  const max = Math.max(1, ...data.flatMap((m) => [m.income, m.expense]));
  const step = niceStep(max / 4);
  const top = Math.max(step, Math.ceil(max / step) * step);
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(v);
  const band = (W - LEFT - RIGHT) / 12;
  const base = H - BOTTOM;
  const y = (v: number) => TOP + (base - TOP) * (1 - v / top);
  const barW = Math.min(16, (band - 8) / 2);

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-4 text-xs">
        <span className="inline-flex items-center gap-1.5">
          <i
            className="inline-block h-2.5 w-2.5 rounded-sm"
            style={{ background: INCOME_COLOR }}
            aria-hidden="true"
          />
          Doanh thu
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i
            className="inline-block h-2.5 w-2.5 rounded-sm"
            style={{ background: EXPENSE_COLOR }}
            aria-hidden="true"
          />
          Chi phí
        </span>
        <span className="ml-auto text-muted-foreground">triệu đồng</span>
        {onYearChange && years?.length ? (
          <Select
            value={String(year)}
            onChange={(e) => onYearChange(Number(e.target.value))}
            aria-label="Năm xem biểu đồ tài chính"
            className="w-28"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>
        ) : null}
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Doanh thu và chi phí theo tháng năm ${year}`}
        style={{ width: '100%', height: 'auto', fontFamily: 'inherit' }}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line
              x1={LEFT}
              x2={W - RIGHT}
              y1={y(v)}
              y2={y(v)}
              stroke="var(--line)"
            />
            <text
              x={LEFT - 8}
              y={y(v) + 4}
              textAnchor="end"
              fontSize={11}
              fill="var(--muted)"
            >
              {axisLabel(v)}
            </text>
          </g>
        ))}
        {data.map((m, i) => {
          const cx = LEFT + band * i + band / 2;
          return (
            <g key={m.month}>
              <Bar
                x={cx - barW - 1}
                value={m.income}
                top={top}
                color={INCOME_COLOR}
                label={`Tháng ${m.month} · Doanh thu: ${fmtMoney(m.income)}`}
              />
              <Bar
                x={cx + 1}
                value={m.expense}
                top={top}
                color={EXPENSE_COLOR}
                label={`Tháng ${m.month} · Chi phí: ${fmtMoney(m.expense)}`}
              />
              <text
                x={cx}
                y={H - 8}
                textAnchor="middle"
                fontSize={11}
                fill="var(--muted)"
              >
                T{m.month}
              </text>
            </g>
          );
        })}
      </svg>
      {showTable && (
      <details className="mt-2">
        <summary className="cursor-pointer text-xs text-muted-foreground">
          Xem bảng số liệu
        </summary>
        <div className="mt-2 overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th className="p-2 font-medium">Tháng</th>
                <th className="p-2 text-right font-medium">Thu</th>
                <th className="p-2 text-right font-medium">Chi</th>
                <th className="p-2 text-right font-medium">Chênh lệch</th>
              </tr>
            </thead>
            <tbody>
              {data.map((m) => (
                <tr key={m.month} className="border-t">
                  <td className="p-2">{m.month}</td>
                  <td className="p-2 text-right tabular-nums">{fmtMoney(m.income)}</td>
                  <td className="p-2 text-right tabular-nums">{fmtMoney(m.expense)}</td>
                  <td className="p-2 text-right tabular-nums">
                    {fmtMoney(m.income - m.expense)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      )}
    </div>
  );
}

/** Năm hiện tại theo giờ Việt Nam (không dùng năm theo múi giờ máy). */
export function vnYear(): number {
  return Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
    }).format(new Date()),
  );
}

