import type {
  Summary200DataPassByCourseItem,
  Summary200DataPassTotal,
} from '@/api/models';
import { panel } from './report-meta';

// Bảng "Tỷ lệ đỗ theo khoá" dùng chung cho tab Thống kê của Báo cáo
// thí sinh và trang Khoá học. Chỉ hiển thị số đếm do BE trả; tỷ lệ %
// tính ở đây, mẫu số 0 hiện "—".

type Counts = {
  students: number;
  graduated: number;
  sat: number;
  passed: number;
  first_try_passed: number;
  theory: { passed: number; total: number };
  yard: { passed: number; total: number };
  road: { passed: number; total: number };
};

const num = (v: number) => v.toLocaleString('vi-VN');

function pct(passed: number, total: number): number | null {
  if (!total) return null;
  return Math.round((passed * 1000) / total) / 10;
}

function RateCell({ passed, total }: { passed: number; total: number }) {
  const p = pct(passed, total);
  if (p === null) return <span className="text-muted-foreground">—</span>;
  return (
    <div className="flex items-center justify-end gap-1.5">
      <span className="min-w-[44px] text-right font-semibold">
        {p.toLocaleString('vi-VN')}%
      </span>
      <span
        className="hidden h-1.5 w-16 overflow-hidden rounded bg-muted sm:block"
        aria-hidden="true"
      >
        <span
          className="block h-full rounded"
          style={{ width: `${Math.min(100, p)}%`, background: 'var(--brand)' }}
        />
      </span>
      <span className="text-[11px] text-muted-foreground">
        {num(passed)}/{num(total)}
      </span>
    </div>
  );
}

function Row({
  name,
  code,
  license,
  counts,
  strong,
}: {
  name: string;
  code?: string;
  license?: string;
  counts: Counts;
  strong?: boolean;
}) {
  return (
    <tr
      className={
        strong
          ? 'border-t font-semibold'
          : 'border-t align-top'
      }
      style={strong ? { background: 'color-mix(in srgb, var(--muted) 8%, transparent)' } : undefined}
    >
      <td className="py-2 pr-3">
        <div className="font-medium">{name}</div>
        {code ? <div className="text-xs text-muted-foreground">{code}</div> : null}
      </td>
      <td className="py-2 pr-3">{license || '—'}</td>
      <td className="py-2 pr-3 text-right tabular-nums">{num(counts.students)}</td>
      <td className="py-2 pr-3 text-right tabular-nums">
        <RateCell passed={counts.graduated} total={counts.students} />
      </td>
      <td className="py-2 pr-3 text-right tabular-nums">{num(counts.sat)}</td>
      <td className="py-2 pr-3 text-right tabular-nums">
        <RateCell passed={counts.passed} total={counts.sat} />
      </td>
      <td className="py-2 pr-3 text-right tabular-nums">
        <RateCell passed={counts.first_try_passed} total={counts.sat} />
      </td>
      <td className="py-2 pr-3 text-right tabular-nums">
        <RateCell passed={counts.theory.passed} total={counts.theory.total} />
      </td>
      <td className="py-2 pr-3 text-right tabular-nums">
        <RateCell passed={counts.yard.passed} total={counts.yard.total} />
      </td>
      <td className="py-2 text-right tabular-nums">
        <RateCell passed={counts.road.passed} total={counts.road.total} />
      </td>
    </tr>
  );
}

export function PassRateByCourse({
  rows,
  total,
}: {
  rows?: Summary200DataPassByCourseItem[];
  total?: Summary200DataPassTotal;
} = {}) {
  const list = rows ?? [];
  return (
    <div className={panel}>
      <h2 className="mb-2 text-sm font-semibold">Tỷ lệ đỗ theo khoá</h2>
      {list.length || total ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th className="py-2 pr-3 font-medium">Khoá</th>
                <th className="py-2 pr-3 font-medium">Hạng</th>
                <th className="py-2 pr-3 text-right font-medium">Học viên</th>
                <th className="py-2 pr-3 text-right font-medium">Đạt tốt nghiệp</th>
                <th className="py-2 pr-3 text-right font-medium">Đã dự sát hạch</th>
                <th className="py-2 pr-3 text-right font-medium">Tỷ lệ đỗ</th>
                <th className="py-2 pr-3 text-right font-medium">Đỗ ngay lần đầu</th>
                <th className="py-2 pr-3 text-right font-medium">Lý thuyết</th>
                <th className="py-2 pr-3 text-right font-medium">Sa hình</th>
                <th className="py-2 text-right font-medium">Đường trường</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <Row
                  key={r.course_id}
                  name={r.name}
                  code={r.code}
                  license={r.license_class}
                  counts={r}
                />
              ))}
              {total ? (
                <Row name="Toàn trung tâm" counts={total} strong />
              ) : null}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Chưa có dữ liệu.</p>
      )}
      <p className="mt-2 text-xs text-muted-foreground">
        Tỷ lệ đỗ = học viên đạt đủ các phần / học viên đã dự sát hạch (không tính
        lượt vắng). Đỗ ngay lần đầu tính trên kỳ thi đầu tiên. Tỷ lệ từng phần
        tính theo lượt thi. Mô tô không thi đường trường.
      </p>
    </div>
  );
}
