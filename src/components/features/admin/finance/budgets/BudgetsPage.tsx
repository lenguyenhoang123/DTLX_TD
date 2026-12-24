import { useRef, useState } from 'react';
import { Pencil, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/shared/Field';
import { Loading } from '@/components/shared/Feedback';
import { hasPermission } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { queryClient } from '@/lib/query-client';
import { getErrorMessage } from '@/utils/error';
import { StatusBadge } from '@/components/features/admin/common';
import { fmtMoney } from '@/components/features/admin/format';
import { useGetBudgetReport, useSaveBudget } from '@/api/endpoints/finance/finance';
import { panel } from '@/components/features/admin/finance/extended-shared';
import { UnitPrices } from './UnitPrices';

const BUDGET_STATUS_TONE: Record<string, 'good' | 'warn' | 'bad' | 'muted'> = {
  IN_BUDGET: 'good',
  TARGET_MET: 'good',
  FASTER_THAN_PLAN: 'warn',
  SLOWER_THAN_PLAN: 'warn',
  OVER_BUDGET: 'bad',
};

const BUDGET_BAR_COLOR = { good: 'bg-success', warn: 'bg-warning', bad: 'bg-destructive', muted: 'bg-primary' } as const;

const fmtPct = (value: number) => `${value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`;

// slugBudgetCategory sinh mã danh mục UPPER_SNAKE từ tên VN do người
// dùng nhập (BE lưu nguyên lines, chỉ yêu cầu category ≤50 ký tự).
function slugBudgetCategory(label: string): string {
  const slug = label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return slug || 'CUSTOM';
}

interface AddedLine {
  key: number;
  direction: 'IN' | 'OUT';
  label: string;
  amount: string;
}

export function BudgetsPage() {
  const perms = useAuthStore((s) => s.permissions);
  const canWrite = hasPermission(perms, 'finance:write');
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [added, setAdded] = useState<AddedLine[]>([]);
  const addedSeq = useRef(0);

  const q = useGetBudgetReport({ year });
  const saveMut = useSaveBudget();
  const rep = q.data?.data;

  const startEdit = () => {
    const map: Record<string, string> = {};
    for (const l of rep?.lines ?? []) {
      map[l.category] = String(l.planned_amount);
    }
    setDraft(map);
    setAdded([]);
    setEditing(true);
  };

  const addLine = (direction: 'IN' | 'OUT') => {
    setAdded((a) => [...a, { key: ++addedSeq.current, direction, label: '', amount: '' }]);
  };

  const onSave = async () => {
    if (!rep) return;
    // Danh mục mới: bỏ dòng chưa nhập tên, slug category + chống trùng.
    const taken = new Set(rep.lines.map((l) => l.category));
    const newLines = [];
    for (const a of added) {
      const label = a.label.trim();
      if (!label) continue;
      let cat = slugBudgetCategory(label).slice(0, 50);
      while (taken.has(cat)) cat = `${cat.slice(0, 47)}_X`;
      taken.add(cat);
      newLines.push({
        category: cat,
        label,
        direction: a.direction,
        planned_amount: Math.max(0, Math.round(Number(a.amount) || 0)),
      });
    }
    try {
      await saveMut.mutateAsync({
        year: String(year),
        data: { lines: [
          ...rep.lines.map((l) => ({
            category: l.category,
            label: l.label,
            direction: l.direction,
            planned_amount: Math.max(0, Math.round(Number(draft[l.category]) || 0)),
            note: l.note,
          })),
          ...newLines,
        ] },
      });
      toast.success(`Đã lưu dự toán ngân sách năm ${year}`);
      setEditing(false);
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance/budgets'] });
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance/alerts'] });
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };

  if (q.isPending) return <Loading label="Đang tải ngân sách năm..." />;

  return (
    <section className="space-y-5">
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">Ngân sách & dự toán năm</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Đối chiếu dự toán năm với số thực hiện của từng danh mục doanh thu và chi phí hoạt động
            (tách biệt khỏi các khoản thu hộ / nộp hộ).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Năm ngân sách"
            value={String(year)}
            onChange={(e) => {
              setYear(Number(e.target.value));
              setEditing(false);
              setAdded([]);
            }}
            className="w-40"
          >
            {[thisYear - 1, thisYear, thisYear + 1].map((y) => (
              <option key={y} value={y}>
                Năm {y}
              </option>
            ))}
          </Select>
          {canWrite && !editing && (
            <Button onClick={startEdit}>
              <Pencil size={15} /> Lập / sửa dự toán
            </Button>
          )}
          {canWrite && editing && (
            <>
              <Button variant="outline" onClick={() => { setEditing(false); setAdded([]); }}>
                Huỷ
              </Button>
              <Button onClick={() => void onSave()} disabled={saveMut.isPending}>
                Lưu dự toán {year}
              </Button>
            </>
          )}
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className={panel}>
          <p className="text-xs text-muted-foreground">Dự toán doanh thu {year}</p>
          <p className="mt-1 truncate text-base font-semibold tabular-nums sm:text-lg lg:text-xl">
            {fmtMoney(rep?.total_planned_revenue)}
          </p>
          <p className="mt-0.5 text-xs text-success">
            Thực hiện: {fmtMoney(rep?.total_actual_revenue)}
          </p>
        </div>
        <div className={panel}>
          <p className="text-xs text-muted-foreground">Dự toán chi phí {year}</p>
          <p className="mt-1 truncate text-base font-semibold tabular-nums sm:text-lg lg:text-xl">
            {fmtMoney(rep?.total_planned_expense)}
          </p>
          <p className="mt-0.5 text-xs text-warning">
            Thực chi: {fmtMoney(rep?.total_actual_expense)}
          </p>
        </div>
        <div className={panel}>
          <p className="text-xs text-muted-foreground">Chênh lệch kế hoạch</p>
          <p className="mt-1 truncate text-base font-semibold tabular-nums sm:text-lg lg:text-xl">
            {fmtMoney((rep?.total_planned_revenue ?? 0) - (rep?.total_planned_expense ?? 0))}
          </p>
        </div>
        <div className={panel}>
          <p className="text-xs text-muted-foreground">Tiến độ thời gian năm</p>
          <p className="mt-1 text-base font-semibold tabular-nums sm:text-lg lg:text-xl">
            {fmtPct(rep?.elapsed_pct ?? 0)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">Mốc tham chiếu tốc độ thu/chi</p>
        </div>
      </div>

      {(['IN', 'OUT'] as const).map((dir) => {
        const rows = (rep?.lines ?? []).filter((l) => l.direction === dir);
        return (
          <div key={dir} className={panel}>
            <h2 className="mb-3 text-base font-semibold">
              {dir === 'IN' ? 'Dự toán Doanh thu hoạt động' : 'Dự toán Chi phí vận hành'}
            </h2>
            <div className="ops-data-table">
              <div className="ops-table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Danh mục</th>
                      <th className="text-right">Dự toán năm</th>
                      <th className="text-right">Thực hiện</th>
                      <th className="text-right">Còn lại</th>
                      <th>Tỷ lệ</th>
                      <th>Tình trạng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((l) => (
                      <tr key={l.category}>
                        <td className="font-medium">{l.label}</td>
                        <td className="whitespace-nowrap text-right">
                          {editing ? (
                            <Input
                              type="number"
                              min={0}
                              value={draft[l.category] ?? '0'}
                              onChange={(e) =>
                                setDraft((d) => ({ ...d, [l.category]: e.target.value }))
                              }
                              className="ml-auto w-40 text-right"
                            />
                          ) : (
                            fmtMoney(l.planned_amount)
                          )}
                        </td>
                        <td className="whitespace-nowrap text-right font-medium">
                          {fmtMoney(l.actual_amount)}
                        </td>
                        <td className="whitespace-nowrap text-right">{fmtMoney(l.remaining)}</td>
                        <td className="min-w-44">
                          <div
                            role="progressbar"
                            aria-label={`Đã thực hiện: ${l.label}`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Math.min(100, Math.max(0, l.completion_pct))}
                            className="h-2 overflow-hidden rounded-full bg-muted"
                          >
                            <div
                              className={`h-full rounded-full ${BUDGET_BAR_COLOR[BUDGET_STATUS_TONE[l.status] ?? 'muted']}`}
                              style={{ width: `${l.planned_amount > 0 ? Math.min(100, Math.max(0, l.completion_pct)) : 0}%` }}
                            />
                          </div>
                          <p className="mt-1 whitespace-nowrap text-xs text-muted-foreground">
                            {l.planned_amount > 0
                              ? `${fmtPct(l.completion_pct)} · kế hoạch đến nay ${fmtPct(l.expected_pct)}`
                              : 'Chưa có dự toán'}
                          </p>
                        </td>
                        <td>
                          <StatusBadge
                            label={l.status_label}
                            tone={BUDGET_STATUS_TONE[l.status] ?? 'muted'}
                          />
                        </td>
                      </tr>
                    ))}
                    {editing &&
                      added
                        .filter((a) => a.direction === dir)
                        .map((a) => (
                          <tr key={`new-${a.key}`}>
                            <td>
                              <Input
                                value={a.label}
                                placeholder="Tên danh mục mới..."
                                aria-label="Tên danh mục mới"
                                onChange={(e) =>
                                  setAdded((lst) =>
                                    lst.map((x) => (x.key === a.key ? { ...x, label: e.target.value } : x)),
                                  )
                                }
                              />
                            </td>
                            <td className="whitespace-nowrap text-right">
                              <Input
                                type="number"
                                min={0}
                                value={a.amount}
                                aria-label="Dự toán danh mục mới"
                                onChange={(e) =>
                                  setAdded((lst) =>
                                    lst.map((x) => (x.key === a.key ? { ...x, amount: e.target.value } : x)),
                                  )
                                }
                                className="ml-auto w-40 text-right"
                              />
                            </td>
                            <td colSpan={3} className="whitespace-nowrap text-right text-xs text-muted-foreground">
                              {a.label.trim() ? `Mã: ${slugBudgetCategory(a.label)}` : 'Danh mục mới'}
                            </td>
                            <td className="text-right">
                              <button
                                type="button"
                                aria-label="Xoá danh mục mới"
                                className="text-muted-foreground hover:text-red-600"
                                onClick={() => setAdded((lst) => lst.filter((x) => x.key !== a.key))}
                              >
                                <X size={15} />
                              </button>
                            </td>
                          </tr>
                        ))}
                  </tbody>
                </table>
              </div>
            </div>
            {editing && (
              <Button variant="outline" size="sm" className="mt-3" onClick={() => addLine(dir)}>
                <Plus size={14} /> Thêm danh mục {dir === 'IN' ? 'doanh thu' : 'chi phí'}
              </Button>
            )}
          </div>
        );
      })}

      <UnitPrices />
    </section>
  );
}

// ==================== 4. Báo cáo tài chính kỳ & So sánh năm (/admin/finance-reports) ====================
