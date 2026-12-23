// Phase 5 redesign — Ma trận phân quyền lấy chức năng nghiệp vụ làm
// trung tâm, dùng chung cho phân quyền theo vai trò và theo tài khoản.
//
// - Cơ bản: bảng module × thao tác (Xem | Ghi | Duyệt | Quản lý), mỗi
//   ô ánh xạ đúng 1 permission; quyền đặc thù gom thành hàng mở rộng.
// - Nâng cao: danh sách phẳng theo nhóm — gồm cả quyền extra-only
//   (owner:*/board:*/data:backup) và lý do khoá đầy đủ.
// - Semantics GRANT/REVOKE/CLEAR, kế thừa, deny-wins, DataScope,
//   invariant, delegation do panel cha quyết định — component này chỉ
//   render `checked`/`mark`/`locked` và phát `onToggle(code, checked)`.
import { useMemo, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, Ellipsis, Lock, Search } from 'lucide-react';
import { MODULE_LABELS } from './permGroups';

/** Trạng thái hiển thị chuẩn hoá của 1 permission — panel cha tính. */
export type MatrixEntry = {
  code: string;
  module: string;
  action: string;
  /** Nhãn tiếng Việt của quyền (PERMISSION_LABELS). */
  label: string;
  checked: boolean;
  /** grant = viền xanh (override cấp), revoke = viền đỏ (override thu),
   *  inherited = chấm xám (kế thừa từ tầng khác). */
  mark?: 'grant' | 'revoke' | 'inherited' | null;
  /** thay đổi chưa lưu — tô nền ô. */
  pending?: boolean;
  locked?: boolean;
  lockText?: string;
  disabled?: boolean;
  /** chú thích nhỏ (chỉ hiển thị ở chế độ nâng cao). */
  note?: string;
};

export type PickerOption = {
  value: string;
  label: string;
  sub?: string;
  hint?: string;
};

// ---------------- Dropdown có tìm kiếm ----------------

export function Picker({
  options,
  value,
  onSelect,
  placeholder,
  onSearch,
  loading,
  emptyText = 'Không có kết quả khớp.',
}: {
  options: PickerOption[];
  value: string;
  onSelect: (v: string) => void;
  placeholder: string;
  onSearch?: (q: string) => void;
  loading?: boolean;
  emptyText?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const selected = options.find((o) => o.value === value);
  const filtered = useMemo(() => {
    if (onSearch) return options; // lọc phía server
    const s = q.trim().toLowerCase();
    if (!s) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(s) ||
        (o.sub ?? '').toLowerCase().includes(s) ||
        o.value.toLowerCase().includes(s),
    );
  }, [options, q, onSearch]);

  const close = () => {
    setOpen(false);
    setQ('');
    onSearch?.('');
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex h-9 min-w-64 max-w-96 items-center justify-between gap-2 rounded-md border bg-white px-3 text-sm hover:border-primary/60"
      >
        <span className="truncate">
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={close} />
          <div className="absolute z-40 mt-1 w-80 rounded-md border bg-white shadow-lg">
            <div className="border-b p-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  autoFocus
                  className="h-8 w-full rounded border bg-white pl-8 pr-2 text-sm outline-none focus:border-primary"
                  placeholder={placeholder}
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    onSearch?.(e.target.value);
                  }}
                  aria-label={placeholder}
                />
              </div>
            </div>
            <div className="max-h-72 overflow-y-auto py-1" role="listbox">
              {loading && (
                <p className="px-3 py-2 text-sm text-muted-foreground">Đang tải...</p>
              )}
              {!loading && !filtered.length && (
                <p className="px-3 py-2 text-sm text-muted-foreground">{emptyText}</p>
              )}
              {filtered.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  role="option"
                  aria-selected={o.value === value}
                  onClick={() => {
                    onSelect(o.value);
                    close();
                  }}
                  className={`w-full px-3 py-2 text-left text-sm hover:bg-slate-50 ${
                    o.value === value ? 'bg-blue-50' : ''
                  }`}
                >
                  <span className="block truncate">{o.label}</span>
                  {o.sub && (
                    <span className="block truncate text-xs text-muted-foreground">
                      {o.sub}
                    </span>
                  )}
                  {o.hint && (
                    <span className="block truncate text-xs text-muted-foreground">
                      {o.hint}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ---------------- Menu ⋯ ----------------

export type MenuItem = {
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
};

export function MenuBtn({ items, label = 'Thao tác khác' }: { items: MenuItem[]; label?: string }) {
  const [open, setOpen] = useState(false);
  const visible = items.filter(Boolean);
  if (!visible.length) return null;
  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 w-9 items-center justify-center rounded-md border bg-white text-muted-foreground hover:border-primary/60 hover:text-foreground"
      >
        <Ellipsis className="h-4 w-4" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-1 w-60 rounded-md border bg-white py-1 shadow-lg" role="menu">
            {visible.map((it) => (
              <button
                key={it.label}
                type="button"
                role="menuitem"
                disabled={it.disabled}
                onClick={() => {
                  setOpen(false);
                  it.onClick();
                }}
                className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50 disabled:opacity-50 ${
                  it.danger ? 'text-destructive' : ''
                }`}
              >
                {it.icon}
                {it.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ---------------- Ma trận ----------------

const COLS = ['Xem', 'Cập nhật', 'Duyệt', 'Quản lý'] as const;

/** action → cột; -1 = đặc thù (gom vào hàng mở rộng ▸ n). */
function colOf(action: string): number {
  if (action === 'read') return 0;
  if (action === 'write' || action === 'update') return 1;
  if (action === 'approve') return 2;
  if (action === 'manage') return 3;
  return -1;
}

const MODULE_ORDER = Object.keys(MODULE_LABELS);

function moduleSort(a: string, b: string) {
  const ia = MODULE_ORDER.indexOf(a);
  const ib = MODULE_ORDER.indexOf(b);
  return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
}

function ringOf(mark: MatrixEntry['mark']) {
  if (mark === 'grant') return 'rounded ring-2 ring-blue-600/70 ring-offset-1';
  if (mark === 'revoke') return 'rounded ring-2 ring-destructive/70 ring-offset-1';
  return '';
}

function CheckCell({
  e,
  onToggle,
}: {
  e?: MatrixEntry;
  onToggle: (code: string, checked: boolean) => void;
}) {
  if (!e) return <span className="text-sm text-slate-300">—</span>;
  const box = (
    <input
      type="checkbox"
      aria-label={e.code}
      checked={e.checked}
      disabled={e.locked || e.disabled}
      onChange={(ev) => onToggle(e.code, ev.target.checked)}
      className={`h-4 w-4 accent-blue-600 disabled:cursor-not-allowed disabled:opacity-60 ${ringOf(e.mark)}`}
    />
  );
  if (e.mark === 'inherited' || e.locked) {
    return (
      <span
        className="relative inline-flex items-center justify-center"
        title={e.locked ? (e.lockText ?? 'Không thể chỉnh sửa') : 'Kế thừa từ vai trò'}
      >
        {box}
        {e.mark === 'inherited' && !e.locked && (
          <span className="absolute -bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-slate-400" />
        )}
        {e.locked && (
          <Lock className="absolute -right-1.5 -top-1.5 h-2.5 w-2.5 text-slate-400" />
        )}
      </span>
    );
  }
  return box;
}

type ModuleRow = {
  module: string;
  cells: (MatrixEntry | undefined)[];
  specs: MatrixEntry[];
};

export function PermMatrix({
  entries,
  onToggle,
  search,
  onSearch,
  actions,
  footer,
  emptyText = 'Không có quyền khớp tìm kiếm.',
}: {
  entries: MatrixEntry[];
  onToggle: (code: string, checked: boolean) => void;
  search: string;
  onSearch: (v: string) => void;
  actions?: ReactNode;
  footer?: ReactNode;
  emptyText?: string;
}) {
  const [mode, setMode] = useState<'basic' | 'advanced'>('basic');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = entries.filter(
      (e) =>
        !q ||
        e.code.toLowerCase().includes(q) ||
        e.label.toLowerCase().includes(q) ||
        (MODULE_LABELS[e.module] ?? e.module).toLowerCase().includes(q),
    );
    if (mode === 'advanced') return base;
    // Cơ bản: ma trận theo chức năng — mọi quyền catalog đều hiển
    // thị (fully-dynamic: không ẩn nhóm owner/board/data:backup).
    return base;
  }, [entries, search, mode]);

  const rows = useMemo<ModuleRow[]>(() => {
    const byMod = new Map<string, ModuleRow>();
    for (const e of filtered) {
      let r = byMod.get(e.module);
      if (!r) {
        r = { module: e.module, cells: [undefined, undefined, undefined, undefined], specs: [] };
        byMod.set(e.module, r);
      }
      const c = colOf(e.action);
      if (c >= 0 && !r.cells[c]) r.cells[c] = e;
      else r.specs.push(e);
    }
    return [...byMod.values()].sort((a, b) => moduleSort(a.module, b.module));
  }, [filtered]);

  const hasMarks = filtered.some((e) => e.mark);

  return (
    <div className="space-y-3">
      {/* Toolbar — một hàng: chế độ + tìm kiếm + thao tác phụ. */}
      <div className="flex flex-wrap items-center gap-2">
        <div
          className="flex gap-1 rounded-md border bg-white p-0.5 text-xs"
          role="tablist"
          aria-label="Chế độ phân quyền"
        >
          {(
            [
              ['basic', 'Cơ bản'],
              ['advanced', 'Nâng cao'],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={`rounded px-2.5 py-1 ${
                mode === m
                  ? 'bg-primary font-medium text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative min-w-56 flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            className="h-9 w-full rounded-md border bg-white pl-8 pr-2 text-sm outline-none focus:border-primary"
            placeholder="Tìm chức năng..."
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            aria-label="Tìm chức năng"
          />
        </div>
        {hasMarks && (
          <span className="hidden items-center gap-3 text-xs text-muted-foreground lg:inline-flex">
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-3 w-3 rounded ring-2 ring-blue-600/70" /> Đã cấp
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-3 w-3 rounded ring-2 ring-destructive/70" /> Đã thu hồi
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-slate-400" /> Kế thừa
            </span>
          </span>
        )}
        {actions}
      </div>

      {/* Vùng bảng cuộn riêng — sticky header + sticky footer. */}
      <div className="max-h-[68vh] overflow-auto rounded-lg border bg-white">
        {mode === 'basic' ? (
          <table className="w-full border-collapse text-sm">
            <thead className="sticky top-0 z-10">
              <tr className="bg-white text-left text-xs text-muted-foreground shadow-[0_1px_0_0_theme(colors.border)]">
                <th className="py-2.5 pl-4 pr-3 font-medium">Chức năng</th>
                {COLS.map((c) => (
                  <th key={c} className="w-24 px-2 py-2.5 text-center font-medium">
                    {c}
                  </th>
                ))}
                <th className="w-28 px-2 py-2.5 text-center font-medium">Đặc thù</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const isExp = expanded.has(r.module);
                return [
                  <tr
                    key={r.module}
                    className="border-b last:border-0 hover:bg-slate-50/60"
                  >
                    <td className="py-2.5 pl-4 pr-3 font-medium">
                      {MODULE_LABELS[r.module] ?? r.module}
                    </td>
                    {r.cells.map((e, i) => (
                      <td
                        key={i}
                        className={`px-2 py-2.5 text-center ${e?.pending ? 'bg-warning-soft/70' : ''}`}
                      >
                        <CheckCell e={e} onToggle={onToggle} />
                      </td>
                    ))}
                    <td className="px-2 py-2.5 text-center">
                      {!!r.specs.length && (
                        <button
                          type="button"
                          aria-expanded={isExp}
                          onClick={() =>
                            setExpanded((prev) => {
                              const next = new Set(prev);
                              if (next.has(r.module)) next.delete(r.module);
                              else next.add(r.module);
                              return next;
                            })
                          }
                          className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-xs text-primary hover:bg-blue-50"
                        >
                          {isExp ? (
                            <ChevronDown className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5" />
                          )}
                          {r.specs.length}
                        </button>
                      )}
                    </td>
                  </tr>,
                  isExp && (
                    <tr key={`${r.module}-specs`} className="border-b last:border-0 bg-slate-50/50">
                      <td colSpan={6} className="px-4 py-2">
                        <div className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2 xl:grid-cols-3">
                          {r.specs.map((e) => (
                            <label
                              key={e.code}
                              className={`flex items-center gap-2 text-sm ${
                                e.pending ? 'rounded bg-warning-soft/70 px-1' : ''
                              } ${e.locked || e.disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                              title={e.locked ? (e.lockText ?? 'Không thể chỉnh sửa') : undefined}
                            >
                              <CheckCell e={e} onToggle={onToggle} />
                              <span className="truncate">
                                {e.label}
                              </span>
                            </label>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ),
                ];
              })}
              {!rows.length && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-muted-foreground">
                    {emptyText}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        ) : (
          /* Chế độ nâng cao — danh sách phẳng theo nhóm, đầy đủ lý do
             khoá và cả quyền extra-only. */
          <div>
            {rows.map((r) => (
              <div key={r.module}>
                <div className="sticky top-0 z-10 border-b bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {MODULE_LABELS[r.module] ?? r.module}
                </div>
                <div className="divide-y">
                  {[...r.cells.filter(Boolean), ...r.specs].map((e) => (
                    <div
                      key={e!.code}
                      className={`flex items-center gap-3 px-4 py-2 ${e!.pending ? 'bg-warning-soft/70' : ''}`}
                    >
                      <CheckCell e={e} onToggle={onToggle} />
                      <span className="min-w-0 flex-1 truncate text-sm">
                        {e!.label}
                      </span>
                      {e!.locked && (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground" title={e!.lockText}>
                          <Lock className="h-3.5 w-3.5" />
                          <span className="max-w-72 truncate">{e!.lockText}</span>
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {!rows.length && (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">{emptyText}</p>
            )}
          </div>
        )}

        {/* Sticky footer — thanh thay đổi chưa lưu + thao tác. */}
        {footer && (
          <div className="sticky bottom-0 border-t bg-white px-4 py-2.5 shadow-[0_-1px_4px_rgba(0,0,0,0.06)]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
