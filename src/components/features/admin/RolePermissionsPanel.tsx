// V5.5 CN-I02 — Panel "Phân quyền theo vai trò" trong trang Tài khoản.
// Ma trận quyền nhóm theo phân hệ, trạng thái DEFAULT/GRANTED/REVOKED/
// AVAILABLE/LOCKED từ BE; chỉ preview + lưu qua /rbac/roles/:code/overrides
// — BE enforce boundary (sensitive/invariant/scoped) trên từng request.
import { useMemo, useState } from 'react';
import {
  Copy, GitBranchPlus, History, Lock, Pencil, Plus, Power,
  RotateCcw, Save, Search,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { Drawer } from '@/components/shared/Drawer';
import { Can } from '@/auth/PermissionGuard';
import { PERMISSION_LABELS } from '@/auth/permissions';
import { queryClient } from '@/lib/query-client';
import { getErrorMessage } from '@/utils/error';
import {
  useActivateRole,
  useAffectedAccounts,
  useCloneRole,
  useCopyOverrides,
  useCreateRole,
  useDeactivateRole,
  useHistory,
  useListRoles,
  useRestoreDefaults,
  useRoleDetail,
  useUpdateOverrides,
  useUpdateRole,
  useUpdateRoleBaseline,
} from '@/api/endpoints/rbac/rbac';
import type {
  ListRoles200DataItem,
  RoleDetail200DataPermissionsItem,
} from '@/api/models';
import { StatusBadge } from './common';
import { fmtDateTime } from './format';
import { MODULE_LABELS } from './permGroups';

const STATE_META: Record<string, { label: string; tone: 'good' | 'warn' | 'bad' | 'muted' }> = {
  DEFAULT: { label: 'Mặc định', tone: 'muted' },
  GRANTED: { label: 'Cấp thêm', tone: 'good' },
  REVOKED: { label: 'Đã thu hồi', tone: 'bad' },
  AVAILABLE: { label: 'Có thể cấp', tone: 'muted' },
  LOCKED: { label: 'Khoá hệ thống', tone: 'muted' },
};

type PendingEffect = 'GRANT' | 'REVOKE' | 'CLEAR';

function stateBadge(state: string, locked: boolean) {
  const meta = STATE_META[state] ?? STATE_META.AVAILABLE;
  if (locked && state === 'DEFAULT')
    return <StatusBadge label="Mặc định · khoá" tone="muted" />;
  return <StatusBadge label={meta.label} tone={meta.tone} />;
}

/** Trạng thái tick của checkbox: DEFAULT/GRANTED = đang có quyền. */
function checkedOf(state: string): boolean {
  return state === 'DEFAULT' || state === 'GRANTED';
}

/** Hiệu ứng khi tick/bỏ tick theo trạng thái hiện tại. */
function nextEffect(state: string, check: boolean): PendingEffect {
  if (check) return state === 'AVAILABLE' ? 'GRANT' : 'CLEAR'; // REVOKED→CLEAR
  return state === 'DEFAULT' ? 'REVOKE' : 'CLEAR'; // GRANTED→CLEAR
}

export default function RolePermissionsPanel() {
  const roles = useListRoles();
  const [code, setCode] = useState('');
  const detail = useRoleDetail(code, { query: { enabled: !!code } });
  const d = detail.data?.data ?? null;
  const affected = useAffectedAccounts(code, { query: { enabled: !!code } });
  const [search, setSearch] = useState('');
  const [pending, setPending] = useState<Map<string, PendingEffect>>(new Map());
  const [reason, setReason] = useState('');
  const [confirmSave, setConfirmSave] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const update = useUpdateOverrides();
  const restore = useRestoreDefaults();
  const copy = useCopyOverrides();

  // ---- Phase 4 — Custom Role management ----
  // editMode: 'overrides' = ma trận GRANT/REVOKE/CLEAR (mọi role);
  // 'baseline' = sửa baseline_permissions trong DB (chỉ custom role
  // — system role baseline immutable ở registry).
  const [editMode, setEditMode] = useState<'overrides' | 'baseline'>('overrides');
  const [basePending, setBasePending] = useState<Map<string, boolean>>(new Map());
  const [createOpen, setCreateOpen] = useState(false);
  const [cloneOpen, setCloneOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmToggle, setConfirmToggle] = useState(false);
  const createMut = useCreateRole();
  const cloneMut = useCloneRole();
  const updateMut = useUpdateRole();
  const activateMut = useActivateRole();
  const deactivateMut = useDeactivateRole();
  const baselineMut = useUpdateRoleBaseline();

  const rows = useMemo(() => {
    const list = (roles.data?.data ?? []) as ListRoles200DataItem[];
    return list;
  }, [roles.data]);

  const selected = rows.find((r) => r.code === code);
  const isCustom = !!selected && !selected.built_in;

  const groups = useMemo(() => {
    const entries = (d?.permissions ?? []) as RoleDetail200DataPermissionsItem[];
    const q = search.trim().toLowerCase();
    const out = new Map<string, RoleDetail200DataPermissionsItem[]>();
    for (const e of entries) {
      const label = PERMISSION_LABELS[e.code] ?? '';
      if (q && !e.code.toLowerCase().includes(q) && !label.toLowerCase().includes(q))
        continue;
      const m = e.module || 'other';
      if (!out.has(m)) out.set(m, []);
      out.get(m)!.push(e);
    }
    return [...out.entries()].sort(
      ([a], [b]) =>
        (Object.keys(MODULE_LABELS).indexOf(a) === -1 ? 99 : Object.keys(MODULE_LABELS).indexOf(a)) -
        (Object.keys(MODULE_LABELS).indexOf(b) === -1 ? 99 : Object.keys(MODULE_LABELS).indexOf(b)),
    );
  }, [d, search]);

  const toggle = (e: RoleDetail200DataPermissionsItem, check: boolean) => {
    const eff = nextEffect(e.state, check);
    setPending((prev) => {
      const next = new Map(prev);
      // Hiệu ứng mới bằng trạng thái gốc → bỏ khỏi pending.
      const original: Record<string, PendingEffect | undefined> = {
        DEFAULT: undefined,
        AVAILABLE: undefined,
        GRANTED: 'GRANT',
        REVOKED: 'REVOKE',
      };
      if (original[e.state] === eff || eff === undefined) next.delete(e.code);
      else next.set(e.code, eff);
      return next;
    });
  };

  const pendingList = useMemo(() => {
    const out: { code: string; effect: PendingEffect }[] = [];
    for (const [c, effect] of pending) out.push({ code: c, effect });
    return out.sort((a, b) => a.code.localeCompare(b.code));
  }, [pending]);

  const resetDirty = () => {
    setPending(new Map());
    setBasePending(new Map());
    setReason('');
  };

  // Baseline-mode helpers (custom role): checked = perm ∈ defaults,
  // pending = thay đổi membership chưa lưu.
  const baseChecked = (e: RoleDetail200DataPermissionsItem) =>
    basePending.has(e.code) ? basePending.get(e.code)! : e.state === 'DEFAULT';
  const toggleBaseline = (e: RoleDetail200DataPermissionsItem, check: boolean) => {
    setBasePending((prev) => {
      const next = new Map(prev);
      if (check === (e.state === 'DEFAULT')) next.delete(e.code);
      else next.set(e.code, check);
      return next;
    });
  };
  const newBaselineList = () => {
    const set = new Set(d?.defaults ?? []);
    for (const [p, on] of basePending) {
      if (on) set.add(p);
      else set.delete(p);
    }
    return [...set].sort();
  };

  const submitBaseline = () => {
    if (!code || baselineMut.isPending) return;
    baselineMut.mutate(
      { code, data: { permissions: newBaselineList(), reason: reason || undefined } },
      {
        onSuccess: () => {
          toast.success('Đã cập nhật quyền gốc của vai trò — áp dụng ngay cho các phiên đang đăng nhập.');
          resetDirty();
          setConfirmSave(false);
          invalidate();
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  const submitToggleStatus = () => {
    if (!code || !selected) return;
    const mut = selected.active ? deactivateMut : activateMut;
    mut.mutate(
      { code },
      {
        onSuccess: () => {
          toast.success(
            selected.active
              ? 'Đã vô hiệu hoá vai trò — các phiên đăng nhập sẽ bị chặn ở request kế tiếp.'
              : 'Đã kích hoạt lại vai trò.',
          );
          setConfirmToggle(false);
          invalidate();
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  const invalidate = () => {
    void queryClient.invalidateQueries({
      predicate: (q) =>
        typeof q.queryKey[0] === 'string' &&
        q.queryKey[0].startsWith('/api/v1/rbac'),
    });
    void queryClient.invalidateQueries({ queryKey: ['/api/v1/users'] });
  };

  const submitSave = () => {
    if (!code || !pending.size || update.isPending) return;
    update.mutate(
      {
        code,
        data: {
          grants: pendingList.filter((p) => p.effect === 'GRANT').map((p) => p.code),
          revokes: pendingList.filter((p) => p.effect === 'REVOKE').map((p) => p.code),
          clear: pendingList.filter((p) => p.effect === 'CLEAR').map((p) => p.code),
          reason: reason || undefined,
        },
      },
      {
        onSuccess: () => {
          toast.success('Đã cập nhật phân quyền — áp dụng ngay cho các phiên đang đăng nhập.');
          resetDirty();
          setConfirmSave(false);
          invalidate();
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  const submitRestore = () => {
    if (!code || restore.isPending) return;
    restore.mutate(
      { code, data: { reason: reason || undefined } },
      {
        onSuccess: () => {
          toast.success('Đã khôi phục phân quyền mặc định cho vai trò.');
          resetDirty();
          setConfirmRestore(false);
          invalidate();
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_1fr]">
        {/* Cột vai trò */}
        <div className="rounded-lg border bg-card">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <span className="text-sm font-semibold">Vai trò</span>
            <Can permission="rbac:manage">
              <Button
                variant="outline"
                className="h-7 px-2 text-xs"
                onClick={() => setCreateOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" /> Tạo vai trò
              </Button>
            </Can>
          </div>
          <div className="max-h-[560px] overflow-y-auto">
            {roles.isPending && <p className="p-3 text-sm text-muted-foreground">Đang tải...</p>}
            {roles.isError && (
              <p role="alert" className="p-3 text-sm text-destructive">
                {getErrorMessage(roles.error)}
              </p>
            )}
            {rows.map((r) => (
              <button
                key={r.code}
                type="button"
                onClick={() => {
                  setCode(r.code);
                  setEditMode(r.built_in ? 'overrides' : 'baseline');
                  resetDirty();
                }}
                className={`w-full px-3 py-2 text-left text-sm hover:bg-muted ${
                  code === r.code ? 'bg-muted font-medium' : ''
                }`}
              >
                <span className="block">{r.label}</span>
                <span className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  {r.code}
                  <StatusBadge
                    label={r.built_in ? 'Hệ thống' : 'Tùy chỉnh'}
                    tone={r.built_in ? 'muted' : 'warn'}
                  />
                  <span>{r.affected_accounts} TK</span>
                  {r.customized_count > 0 && (
                    <StatusBadge label={`${r.customized_count} tuỳ chỉnh`} tone="warn" />
                  )}
                  {!r.active && <StatusBadge label="Đã vô hiệu" tone="bad" />}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Ma trận quyền */}
        <div className="space-y-3">
          {!code && (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              Chọn một vai trò bên trái để xem ma trận phân quyền.
            </div>
          )}
          {code && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-56 flex-1">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="pl-8"
                    placeholder="Tìm quyền theo mã hoặc tên..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    aria-label="Tìm kiếm quyền"
                  />
                </div>
                <Can permission="rbac:manage">
                  <Button variant="outline" onClick={() => setCopyOpen(true)} disabled={!d}>
                    <Copy className="h-4 w-4" /> Sao chép từ vai trò
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setConfirmRestore(true)}
                    disabled={!d || !(d.overrides?.length)}
                  >
                    <RotateCcw className="h-4 w-4" /> Khôi phục mặc định
                  </Button>
                  <Button variant="outline" onClick={() => setCloneOpen(true)} disabled={!d}>
                    <GitBranchPlus className="h-4 w-4" /> Nhân bản
                  </Button>
                  {isCustom && (
                    <>
                      <Button variant="outline" onClick={() => setEditOpen(true)} disabled={!d}>
                        <Pencil className="h-4 w-4" /> Sửa tên/mô tả
                      </Button>
                      <Button
                        variant={selected?.active ? 'destructive' : 'default'}
                        onClick={() => setConfirmToggle(true)}
                        disabled={!d}
                      >
                        <Power className="h-4 w-4" />
                        {selected?.active ? 'Vô hiệu hoá' : 'Kích hoạt'}
                      </Button>
                    </>
                  )}
                </Can>
                <Button variant="outline" onClick={() => setHistoryOpen(true)}>
                  <History className="h-4 w-4" /> Lịch sử
                </Button>
              </div>

              {/* Chế độ chỉnh sửa — chỉ custom role có baseline sửa
                  được; system role luôn override. */}
              {isCustom && (
                <div
                  className="flex w-fit gap-1 rounded-md border p-0.5 text-xs"
                  role="tablist"
                  aria-label="Chế độ chỉnh quyền"
                >
                  {(
                    [
                      ['baseline', 'Quyền gốc (baseline)'],
                      ['overrides', 'Tuỳ chỉnh (override)'],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      role="tab"
                      aria-selected={editMode === mode}
                      onClick={() => {
                        setEditMode(mode);
                        resetDirty();
                      }}
                      className={`rounded px-2.5 py-1 ${
                        editMode === mode
                          ? 'bg-primary font-medium text-primary-foreground'
                          : 'text-muted-foreground hover:bg-muted'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              {selected && (
                <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  <span>
                    Mã: <b>{selected.code}</b> — {selected.models.join(', ')}
                  </span>
                  <span>
                    Loại: {selected.built_in ? 'Vai trò hệ thống' : 'Vai trò tùy chỉnh'}
                  </span>
                  {selected.source_role_code && (
                    <span>Nhân bản từ: <b>{selected.source_role_code}</b></span>
                  )}
                  <span>Phạm vi: {selected.scope_kind || 'toàn hệ thống'}</span>
                  {selected.aggregate_only && <span>Chỉ số liệu tổng hợp</span>}
                  <span>
                    Tài khoản bị ảnh hưởng: <b>{affected.data?.data?.affected_accounts ?? '…'}</b>
                  </span>
                  {d?.description && <span className="w-full">{d.description}</span>}
                </div>
              )}

              {detail.isPending && <p className="text-sm text-muted-foreground">Đang tải ma trận...</p>}
              {detail.isError && (
                <p role="alert" className="text-sm text-destructive">
                  {getErrorMessage(detail.error)}
                </p>
              )}

              {d && (
                <div className="space-y-4">
                  {groups.map(([mod, entries]) => {
                    const toggleable = entries.filter((e) => !e.locked);
                    const allOn = toggleable.length > 0 && toggleable.every((e) =>
                      editMode === 'baseline'
                        ? baseChecked(e)
                        : pending.has(e.code)
                          ? checkedOf(
                              pending.get(e.code) === 'GRANT'
                                ? 'GRANTED'
                                : pending.get(e.code) === 'REVOKE'
                                  ? 'REVOKED'
                                  : 'AVAILABLE',
                              )
                          : checkedOf(e.state),
                    );
                    return (
                      <div key={mod} className="rounded-lg border">
                        <div className="flex items-center justify-between border-b bg-muted/40 px-3 py-2">
                          <span className="text-sm font-semibold">
                            {MODULE_LABELS[mod] ?? mod}
                            <span className="ml-2 text-xs font-normal text-muted-foreground">
                              {entries.length} quyền
                            </span>
                          </span>
                          {!!toggleable.length && (
                            <label className="flex items-center gap-2 text-xs">
                              <input
                                type="checkbox"
                                checked={allOn}
                                onChange={(ev) => {
                                  const check = ev.target.checked;
                                  if (editMode === 'baseline') {
                                    setBasePending((prev) => {
                                      const next = new Map(prev);
                                      for (const e of toggleable) {
                                        if (check === (e.state === 'DEFAULT'))
                                          next.delete(e.code);
                                        else next.set(e.code, check);
                                      }
                                      return next;
                                    });
                                    return;
                                  }
                                  setPending((prev) => {
                                    const next = new Map(prev);
                                    for (const e of toggleable) {
                                      const eff = nextEffect(e.state, check);
                                      const original: Record<string, PendingEffect | undefined> = {
                                        DEFAULT: undefined,
                                        AVAILABLE: undefined,
                                        GRANTED: 'GRANT',
                                        REVOKED: 'REVOKE',
                                      };
                                      if (original[e.state] === eff) next.delete(e.code);
                                      else next.set(e.code, eff);
                                    }
                                    return next;
                                  });
                                }}
                              />
                              {allOn ? 'Bỏ chọn nhóm' : 'Chọn cả nhóm'}
                            </label>
                          )}
                        </div>
                        <div className="divide-y">
                          {entries.map((e) => {
                            const effState = pending.has(e.code)
                              ? pending.get(e.code) === 'GRANT'
                                ? 'GRANTED'
                                : pending.get(e.code) === 'REVOKE'
                                  ? 'REVOKED'
                                  : 'AVAILABLE'
                              : e.state;
                            const dirty = editMode === 'baseline'
                              ? basePending.has(e.code)
                              : pending.has(e.code);
                            return (
                              <div
                                key={e.code}
                                className={`flex items-center gap-3 px-3 py-2 ${dirty ? 'bg-amber-50/60' : ''}`}
                              >
                                {e.locked ? (
                                  <span
                                    className="inline-flex h-4 w-4 items-center justify-center text-muted-foreground"
                                    title={e.lock_reason ?? 'Không thể chỉnh sửa'}
                                  >
                                    <Lock className="h-4 w-4" />
                                  </span>
                                ) : editMode === 'baseline' ? (
                                  <input
                                    type="checkbox"
                                    aria-label={e.code}
                                    checked={baseChecked(e)}
                                    onChange={(ev) =>
                                      toggleBaseline(e, ev.target.checked)
                                    }
                                  />
                                ) : (
                                  <input
                                    type="checkbox"
                                    aria-label={e.code}
                                    checked={checkedOf(effState)}
                                    onChange={(ev) => toggle(e, ev.target.checked)}
                                  />
                                )}
                                <div className="min-w-0 flex-1">
                                  <span className="text-sm">
                                    {PERMISSION_LABELS[e.code] ?? e.code}
                                  </span>
                                  <span className="ml-2 text-xs text-muted-foreground">{e.code}</span>
                                  {e.locked && e.lock_reason && (
                                    <p className="text-xs text-muted-foreground">{e.lock_reason}</p>
                                  )}
                                </div>
                                {editMode === 'baseline' ? (
                                  <StatusBadge
                                    label={baseChecked(e) ? 'Quyền gốc' : 'Không có'}
                                    tone={baseChecked(e) ? 'good' : 'muted'}
                                  />
                                ) : (
                                  stateBadge(effState, e.locked)
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                  {!groups.length && (
                    <p className="text-sm text-muted-foreground">Không có quyền khớp tìm kiếm.</p>
                  )}
                </div>
              )}

              {/* Thanh preview thay đổi — overrides mode */}
              {editMode === 'overrides' && pending.size > 0 && (
                <div className="sticky bottom-0 space-y-2 rounded-lg border bg-card p-3 shadow">
                  <p className="text-sm font-medium">
                    {pending.size} thay đổi chưa lưu —{' '}
                    {pendingList.filter((p) => p.effect === 'GRANT').length} cấp,{' '}
                    {pendingList.filter((p) => p.effect === 'REVOKE').length} thu hồi,{' '}
                    {pendingList.filter((p) => p.effect === 'CLEAR').length} về mặc định.
                  </p>
                  <div className="flex flex-wrap gap-1 text-xs">
                    {pendingList.map((p) => (
                      <StatusBadge
                        key={p.code}
                        label={`${p.code} → ${p.effect}`}
                        tone={p.effect === 'REVOKE' ? 'bad' : p.effect === 'GRANT' ? 'good' : 'muted'}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      className="min-w-48 flex-1"
                      placeholder="Lý do thay đổi (ghi vào nhật ký)"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      aria-label="Lý do thay đổi"
                    />
                    <Can permission="rbac:manage">
                      <Button onClick={() => setConfirmSave(true)}>
                        <Save className="h-4 w-4" /> Lưu thay đổi
                      </Button>
                    </Can>
                    <Button variant="outline" onClick={resetDirty}>
                      Huỷ thay đổi
                    </Button>
                  </div>
                </div>
              )}

              {/* Thanh preview — baseline mode (custom role) */}
              {editMode === 'baseline' && basePending.size > 0 && (
                <div className="sticky bottom-0 space-y-2 rounded-lg border bg-card p-3 shadow">
                  <p className="text-sm font-medium">
                    {basePending.size} thay đổi baseline chưa lưu — baseline mới gồm{' '}
                    {newBaselineList().length} quyền.
                  </p>
                  <div className="flex flex-wrap gap-1 text-xs">
                    {[...basePending.entries()].map(([p, on]) => (
                      <StatusBadge
                        key={p}
                        label={`${p} → ${on ? '+baseline' : '−baseline'}`}
                        tone={on ? 'good' : 'bad'}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      className="min-w-48 flex-1"
                      placeholder="Lý do thay đổi (ghi vào nhật ký)"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      aria-label="Lý do thay đổi"
                    />
                    <Can permission="rbac:manage">
                      <Button onClick={() => setConfirmSave(true)}>
                        <Save className="h-4 w-4" /> Lưu baseline
                      </Button>
                    </Can>
                    <Button variant="outline" onClick={resetDirty}>
                      Huỷ thay đổi
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmSave}
        onOpenChange={(o) => !o && setConfirmSave(false)}
        title={
          editMode === 'baseline'
            ? `Lưu baseline mới cho ${selected?.label ?? code}?`
            : `Lưu ${pending.size} thay đổi phân quyền cho ${selected?.label ?? code}?`
        }
        description={
          editMode === 'baseline'
            ? `Baseline mới gồm ${newBaselineList().length} quyền — thay đổi áp dụng ngay cho mọi phiên đăng nhập của các tài khoản mang vai trò này; override đang có vẫn được áp lên baseline.`
            : 'Thay đổi áp dụng ngay cho mọi phiên đăng nhập đang hoạt động của các tài khoản mang vai trò này; quyền bị thu hồi sẽ bị từ chối ở request kế tiếp.'
        }
        confirmLabel={editMode === 'baseline' ? 'Lưu baseline' : 'Lưu thay đổi'}
        pending={editMode === 'baseline' ? baselineMut.isPending : update.isPending}
        onConfirm={editMode === 'baseline' ? submitBaseline : submitSave}
      />

      <ConfirmDialog
        open={confirmRestore}
        onOpenChange={(o) => !o && setConfirmRestore(false)}
        title={`Khôi phục phân quyền mặc định cho ${selected?.label ?? code}?`}
        description={`Gỡ toàn bộ ${d?.overrides?.length ?? 0} tuỳ chỉnh; vai trò trở về đúng baseline registry.`}
        confirmLabel="Khôi phục mặc định"
        tone="destructive"
        pending={restore.isPending}
        onConfirm={submitRestore}
      />

      <CopyDialog
        open={copyOpen}
        onClose={() => setCopyOpen(false)}
        target={code}
        roles={rows}
        mutation={copy}
        onDone={invalidate}
      />

      <HistoryDrawer open={historyOpen} onClose={() => setHistoryOpen(false)} role={code} />

      {/* Phase 4 — Custom Role dialogs */}
      <CreateRoleDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        mutation={createMut}
        onDone={(c) => {
          invalidate();
          setCode(c);
          setEditMode('baseline');
        }}
      />
      <CloneRoleDialog
        open={cloneOpen}
        onClose={() => setCloneOpen(false)}
        source={selected ?? null}
        mutation={cloneMut}
        onDone={(c) => {
          invalidate();
          setCode(c);
          setEditMode('baseline');
        }}
      />
      <EditRoleDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        role={d}
        mutation={updateMut}
        onDone={invalidate}
      />
      <ConfirmDialog
        open={confirmToggle}
        onOpenChange={(o) => !o && setConfirmToggle(false)}
        title={
          selected?.active
            ? `Vô hiệu hoá vai trò ${selected?.label ?? code}?`
            : `Kích hoạt lại vai trò ${selected?.label ?? code}?`
        }
        description={
          selected?.active
            ? `${selected?.affected_accounts ?? 0} tài khoản đang gán vai trò này — nếu còn tài khoản đang sử dụng, hệ thống sẽ từ chối vô hiệu hoá. Khi vô hiệu hoá thành công, mọi phiên đăng nhập bị chặn ở request kế tiếp.`
            : 'Vai trò sẽ được gán lại cho tài khoản và quyền có hiệu lực ngay.'
        }
        confirmLabel={selected?.active ? 'Vô hiệu hoá' : 'Kích hoạt'}
        tone={selected?.active ? 'destructive' : 'default'}
        pending={deactivateMut.isPending || activateMut.isPending}
        onConfirm={submitToggleStatus}
      />
    </div>
  );
}

// ---------------- Phase 4 dialogs ----------------

const SCOPE_TEMPLATES: { value: string; label: string }[] = [
  { value: '', label: 'Toàn hệ thống' },
  { value: 'investor', label: 'Nhà đầu tư (scope investor)' },
  { value: 'instructor', label: 'Giáo viên (scope instructor)' },
  { value: 'student', label: 'Học viên (scope student)' },
];

function roleCodeError(code: string): string | null {
  if (!code) return 'Bắt buộc';
  if (!/^[A-Z][A-Z0-9_]{2,49}$/.test(code))
    return 'Mã phải là UPPER_SNAKE_CASE, 3-50 ký tự';
  return null;
}

/** Form tạo custom role — code immutable sau khi tạo (BE enforce). */
function CreateRoleDialog({
  open,
  onClose,
  mutation,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  mutation: ReturnType<typeof useCreateRole>;
  onDone: (code: string) => void;
}) {
  const [code, setCode] = useState('');
  const [label, setLabel] = useState('');
  const [desc, setDesc] = useState('');
  const [scope, setScope] = useState('');
  const codeErr = code ? roleCodeError(code) : null;
  const submit = () => {
    if (roleCodeError(code) || !label.trim() || mutation.isPending) return;
    mutation.mutate(
      {
        data: {
          code,
          label: label.trim(),
          description: desc.trim() || undefined,
          scope_kind: scope,
          permissions: [],
        },
      },
      {
        onSuccess: () => {
          toast.success(`Đã tạo vai trò ${code} — chỉnh baseline ngay bên dưới.`);
          setCode(''); setLabel(''); setDesc(''); setScope('');
          onClose();
          onDone(code);
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };
  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Tạo vai trò tùy chỉnh"
      pending={mutation.isPending}
    >
      <div className="space-y-4">
        <Field label="Mã vai trò" required error={codeErr ?? undefined}
          hint="UPPER_SNAKE_CASE, 3-50 ký tự — KHÔNG đổi được sau khi tạo">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="VD: DOC_AUDITOR"
          />
        </Field>
        <Field label="Tên hiển thị" required>
          <Input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="VD: Kiểm tra hồ sơ"
          />
        </Field>
        <Field label="Mô tả">
          <Input
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Mô tả ngắn"
          />
        </Field>
        <Field label="Data Scope" hint="Template scope do backend hỗ trợ — custom role không tự định nghĩa scope riêng">
          <Select value={scope} onChange={(e) => setScope(e.target.value)}>
            {SCOPE_TEMPLATES.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </Select>
        </Field>
        <p className="text-xs text-muted-foreground">
          Quyền gốc (baseline) được chỉnh trong ma trận sau khi tạo.
        </p>
        <div className="ops-dialog-actions">
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Huỷ
          </Button>
          <Button
            onClick={submit}
            disabled={!label.trim() || !!codeErr}
            loading={mutation.isPending}
          >
            Tạo vai trò
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}

/** Nhân bản role (system hoặc custom) → custom role mới. */
function CloneRoleDialog({
  open,
  onClose,
  source,
  mutation,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  source: ListRoles200DataItem | null;
  mutation: ReturnType<typeof useCloneRole>;
  onDone: (code: string) => void;
}) {
  const [code, setCode] = useState('');
  const [label, setLabel] = useState('');
  const [desc, setDesc] = useState('');
  const codeErr = code ? roleCodeError(code) : null;
  const submit = () => {
    if (!source || roleCodeError(code) || mutation.isPending) return;
    mutation.mutate(
      {
        code: source.code,
        data: {
          new_code: code,
          label: label.trim() || `${source.label} (bản sao)`,
          description: desc.trim() || undefined,
        },
      },
      {
        onSuccess: () => {
          toast.success(`Đã nhân bản ${source.code} → ${code}.`);
          setCode(''); setLabel(''); setDesc('');
          onClose();
          onDone(code);
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };
  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={`Nhân bản vai trò ${source?.label ?? ''}`}
      pending={mutation.isPending}
    >
      <div className="space-y-4">
        <p className="text-xs text-muted-foreground">
          Nguồn: <b>{source?.code}</b> ({source?.built_in ? 'vai trò hệ thống' : 'vai trò tùy chỉnh'})
          — baseline mới = quyền hiệu dụng của nguồn; quyền được bảo vệ (nhạy cảm/
          SYSTEM_ADMIN) sẽ không được sao chép. Không kế thừa động — thay đổi
          nguồn sau này không ảnh hưởng vai trò mới.
        </p>
        <Field label="Mã vai trò mới" required error={codeErr ?? undefined}>
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="VD: TECH_JUNIOR"
          />
        </Field>
        <Field label="Tên hiển thị">
          <Input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={`${source?.label ?? ''} (bản sao)`}
          />
        </Field>
        <Field label="Mô tả">
          <Input
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
          />
        </Field>
        <div className="ops-dialog-actions">
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Huỷ
          </Button>
          <Button
            onClick={submit}
            disabled={!source || !!roleCodeError(code)}
            loading={mutation.isPending}
          >
            Nhân bản
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}

/** Sửa label/description của custom role (code immutable). */
function EditRoleDialog({
  open,
  onClose,
  role,
  mutation,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  role: { code: string; label: string; description?: string | null } | null;
  mutation: ReturnType<typeof useUpdateRole>;
  onDone: () => void;
}) {
  const [label, setLabel] = useState('');
  const [desc, setDesc] = useState('');
  const [lastCode, setLastCode] = useState('');
  // Pre-fill khi mở dialog với role khác (tránh setState trong render).
  if (open && role && role.code !== lastCode) {
    setLastCode(role.code);
    setLabel(role.label);
    setDesc(role.description ?? '');
  }
  const submit = () => {
    if (!role || !label.trim() || mutation.isPending) return;
    mutation.mutate(
      {
        code: role.code,
        data: { label: label.trim(), description: desc.trim() },
      },
      {
        onSuccess: () => {
          toast.success(`Đã cập nhật vai trò ${role.code}.`);
          onClose();
          onDone();
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };
  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={`Sửa vai trò ${role?.code ?? ''}`}
      pending={mutation.isPending}
    >
      <div className="space-y-4">
        <p className="text-xs text-muted-foreground">
          Mã vai trò <b>{role?.code}</b> không thể thay đổi.
        </p>
        <Field label="Tên hiển thị" required>
          <Input value={label} onChange={(e) => setLabel(e.target.value)} />
        </Field>
        <Field label="Mô tả">
          <Input value={desc} onChange={(e) => setDesc(e.target.value)} />
        </Field>
        <div className="ops-dialog-actions">
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Huỷ
          </Button>
          <Button
            onClick={submit}
            disabled={!label.trim()}
            loading={mutation.isPending}
          >
            Lưu
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}

function CopyDialog({
  open,
  onClose,
  target,
  roles,
  mutation,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  target: string;
  roles: ListRoles200DataItem[];
  mutation: ReturnType<typeof useCopyOverrides>;
  onDone: () => void;
}) {
  const [source, setSource] = useState('');
  const [reason, setReason] = useState('');
  const submit = () => {
    if (!source || mutation.isPending) return;
    mutation.mutate(
      { code: target, data: { source_role: source, reason: reason || undefined } },
      {
        onSuccess: (res) => {
          const d = res.data;
          toast.success(
            `Đã sao chép ${d?.applied?.length ?? 0} tuỳ chỉnh` +
              (d?.skipped?.length ? ` — bỏ qua ${d.skipped.length} quyền không áp được` : ''),
          );
          onDone();
          onClose();
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };
  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      pending={mutation.isPending}
      title={`Sao chép phân quyền vào ${target}`}
      description="Áp bộ tuỳ chỉnh (override) của vai trò nguồn lên vai trò đích; quyền nằm ngoài boundary của đích sẽ được bỏ qua và báo lại."
    >
      <div className="space-y-4">
        <Field label="Vai trò nguồn" required>
          <Select value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="">-- Chọn vai trò nguồn --</option>
            {roles
              .filter((r) => r.code !== target)
              .map((r) => (
                <option key={r.code} value={r.code}>
                  {r.label} ({r.customized_count} tuỳ chỉnh)
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Lý do">
          <Input value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <div className="ops-dialog-actions">
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Huỷ
          </Button>
          <Button onClick={submit} disabled={!source} loading={mutation.isPending}>
            Sao chép
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}

function HistoryDrawer({
  open,
  onClose,
  role,
}: {
  open: boolean;
  onClose: () => void;
  role: string;
}) {
  const q = useHistory({ role, limit: '100' }, { query: { enabled: open && !!role } });
  const rows = q.data?.data ?? [];
  return (
    <Drawer
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={`Lịch sử thay đổi phân quyền — ${role}`}
      description="Người thực hiện, tác động, trước/sau, thời điểm và lý do."
    >
      {q.isPending && <p className="text-sm text-muted-foreground">Đang tải lịch sử...</p>}
      {q.isError && (
        <p role="alert" className="text-sm text-destructive">
          {getErrorMessage(q.error)}
        </p>
      )}
      {q.isSuccess && !rows.length && (
        <p className="text-sm text-muted-foreground">Chưa có thay đổi phân quyền nào.</p>
      )}
      {!!rows.length && (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="py-2 pr-3">Thời điểm</th>
              <th className="py-2 pr-3">Người thực hiện</th>
              <th className="py-2 pr-3">Tác động</th>
              <th className="py-2">Chi tiết</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((h) => (
              <tr key={h.id} className="border-b last:border-0">
                <td className="py-2 pr-3 whitespace-nowrap">{fmtDateTime(h.created_at)}</td>
                <td className="py-2 pr-3">{h.actor_label || h.actor_id || '—'}</td>
                <td className="py-2 pr-3">
                  <StatusBadge label={h.action.replace('RBAC_', '')} tone="muted" />
                </td>
                <td className="py-2 text-xs text-muted-foreground">
                  {summarizePayload(h.payload)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Drawer>
  );
}

function summarizePayload(payload: unknown): string {
  const p = payload as {
    grants?: string[];
    revokes?: string[];
    clear?: string[];
    reason?: string;
    source_role?: string;
  } | null;
  if (!p) return '—';
  const parts: string[] = [];
  if (p.grants?.length) parts.push(`+${p.grants.length} cấp`);
  if (p.revokes?.length) parts.push(`−${p.revokes.length} thu hồi`);
  if (p.clear?.length) parts.push(`${p.clear.length} về mặc định`);
  if (p.source_role) parts.push(`từ ${p.source_role}`);
  if (p.reason) parts.push(`“${p.reason}”`);
  return parts.join(' · ') || '—';
}
