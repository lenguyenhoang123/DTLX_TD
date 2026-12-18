// Phase 3 — Panel "Phân quyền theo tài khoản" trong trang Tài khoản.
// Ma trận quyền per-user với đầy đủ nguồn gốc: quyền gốc vai trò,
// quyền vai trò cấp/thu, extra_permissions (kênh cũ) và override
// user mới (GRANT/REVOKE/CLEAR) — deny-wins qua BE; FE chỉ preview.
import { useMemo, useState } from 'react';
import { History, Lock, RotateCcw, Save, Search, UserCog } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Input } from '@/components/shared/Field';
import { Drawer } from '@/components/shared/Drawer';
import { Can } from '@/auth/PermissionGuard';
import { PERMISSION_LABELS, ROLE_LABELS } from '@/auth/permissions';
import { queryClient } from '@/lib/query-client';
import { getErrorMessage } from '@/utils/error';
import { useAuthStore } from '@/stores/auth';
import { useListUsers } from '@/api/endpoints/users/users';
import {
  useResetUserOverrides,
  useUpdateUserOverrides,
  useUserOverrideHistory,
  useUserPermDetail,
} from '@/api/endpoints/rbac/rbac';
import type {
  User,
  UserPermDetail200DataPermissionsItem,
} from '@/api/models';
import { MODULE_LABELS } from './permGroups';
import { StatusBadge } from './common';
import { fmtDateTime } from './format';

type PermEntry = UserPermDetail200DataPermissionsItem;
type PendingEffect = 'GRANT' | 'REVOKE' | 'CLEAR';

type UserState =
  | 'INHERITED'      // quyền gốc của vai trò
  | 'ROLE_GRANTED'   // role override đã cấp thêm
  | 'EXTRA'          // extra_permissions (kênh cũ)
  | 'USER_GRANTED'   // override user: cấp thêm
  | 'USER_REVOKED'   // override user: thu hồi
  | 'ROLE_REVOKED'   // role thu hồi — trần, không gỡ ở tầng user
  | 'LOCKED'         // invariant / guardrail
  | 'AVAILABLE';

const STATE_META: Record<UserState, { label: string; tone: 'good' | 'warn' | 'bad' | 'muted' }> = {
  INHERITED: { label: 'Theo vai trò', tone: 'muted' },
  ROLE_GRANTED: { label: 'Vai trò cấp thêm', tone: 'good' },
  EXTRA: { label: 'Quyền mở rộng (cũ)', tone: 'warn' },
  USER_GRANTED: { label: 'Cấp riêng', tone: 'good' },
  USER_REVOKED: { label: 'Thu hồi riêng', tone: 'bad' },
  ROLE_REVOKED: { label: 'Vai trò thu hồi', tone: 'bad' },
  LOCKED: { label: 'Khoá hệ thống', tone: 'muted' },
  AVAILABLE: { label: 'Chưa có', tone: 'muted' },
};

function entryState(
  e: PermEntry,
  baselineSet: Set<string>,
): UserState {
  if (e.locked) return e.role_revoked ? 'ROLE_REVOKED' : 'LOCKED';
  if (e.user_effect === 'GRANT') return 'USER_GRANTED';
  if (e.user_effect === 'REVOKE') return 'USER_REVOKED';
  if (e.extra) return 'EXTRA';
  if (e.in_role_set) {
    return baselineSet.has(e.code) ? 'INHERITED' : 'ROLE_GRANTED';
  }
  return 'AVAILABLE';
}

export default function UserPermissionsPanel() {
  const me = useAuthStore((s) => s.user);
  const [userSearch, setUserSearch] = useState('');
  const users = useListUsers(
    { per_page: 100, search: userSearch || undefined },
    { query: { staleTime: 30_000 } },
  );
  const [userId, setUserId] = useState('');
  const detail = useUserPermDetail(userId, { query: { enabled: !!userId } });
  const d = detail.data?.data ?? null;
  const [search, setSearch] = useState('');
  const [pending, setPending] = useState<Map<string, PendingEffect>>(new Map());
  const [reason, setReason] = useState('');
  const [confirmSave, setConfirmSave] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const update = useUpdateUserOverrides();
  const reset = useResetUserOverrides();

  const rows = (users.data?.data ?? []) as User[];
  const selectedUser = rows.find((u) => u.id === userId);
  const isSelf = !!d && d.user_id === me?.id;

  const baselineSet = useMemo(
    () => new Set<string>(d?.role_defaults ?? []),
    [d],
  );

  const groups = useMemo(() => {
    const entries = d?.permissions ?? [];
    const q = search.trim().toLowerCase();
    const out = new Map<string, PermEntry[]>();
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

  // checked: quyền có hiệu lực cuối cùng (đã gồm mọi tầng).
  const checkedOf = (e: PermEntry) =>
    pending.has(e.code)
      ? pending.get(e.code) === 'GRANT' ||
        (pending.get(e.code) === 'CLEAR' && e.user_effect === 'REVOKE')
      : e.effective;

  const toggle = (e: PermEntry, check: boolean) => {
    const eff: PendingEffect | undefined = check
      ? e.user_effect === 'REVOKE' ? 'CLEAR' : 'GRANT'
      : e.user_effect === 'GRANT' ? 'CLEAR' : 'REVOKE';
    setPending((prev) => {
      const next = new Map(prev);
      const original: PendingEffect | undefined =
        e.user_effect === 'GRANT' ? 'GRANT'
        : e.user_effect === 'REVOKE' ? 'REVOKE'
        : undefined;
      if (original === eff || eff === undefined) next.delete(e.code);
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
    setReason('');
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
    if (!userId || !pending.size || update.isPending) return;
    update.mutate(
      {
        id: userId,
        data: {
          grants: pendingList.filter((p) => p.effect === 'GRANT').map((p) => p.code),
          revokes: pendingList.filter((p) => p.effect === 'REVOKE').map((p) => p.code),
          clear: pendingList.filter((p) => p.effect === 'CLEAR').map((p) => p.code),
          reason: reason || undefined,
        },
      },
      {
        onSuccess: () => {
          toast.success(
            'Đã cập nhật quyền tài khoản — áp dụng ngay trên phiên đăng nhập hiện tại.',
          );
          resetDirty();
          setConfirmSave(false);
          invalidate();
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  const submitReset = () => {
    if (!userId || reset.isPending) return;
    reset.mutate(
      { id: userId, data: { reason: reason || undefined } },
      {
        onSuccess: () => {
          toast.success('Đã khôi phục quyền theo vai trò cho tài khoản.');
          resetDirty();
          setConfirmReset(false);
          invalidate();
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_1fr]">
        {/* Cột tài khoản */}
        <div className="rounded-lg border bg-card">
          <div className="border-b px-3 py-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="h-9 pl-8 text-sm"
                placeholder="Tìm tài khoản..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                aria-label="Tìm tài khoản"
              />
            </div>
          </div>
          <div className="max-h-[560px] overflow-y-auto">
            {users.isPending && (
              <p className="p-3 text-sm text-muted-foreground">Đang tải...</p>
            )}
            {users.isError && (
              <p role="alert" className="p-3 text-sm text-destructive">
                {getErrorMessage(users.error)}
              </p>
            )}
            {rows.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => {
                  setUserId(u.id ?? '');
                  resetDirty();
                }}
                className={`w-full px-3 py-2 text-left text-sm hover:bg-muted ${
                  userId === u.id ? 'bg-muted font-medium' : ''
                }`}
              >
                <span className="block">
                  {u.full_name || u.username}
                  {u.id === me?.id && (
                    <span className="ml-1 text-xs text-muted-foreground">(bạn)</span>
                  )}
                </span>
                <span className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                  {u.username} · {u.role ? (ROLE_LABELS[u.role] ?? u.role) : '—'}
                  {!u.is_active && <StatusBadge label="Đã khoá" tone="muted" />}
                </span>
              </button>
            ))}
            {users.isSuccess && !rows.length && (
              <p className="p-3 text-sm text-muted-foreground">Không có tài khoản khớp.</p>
            )}
          </div>
        </div>

        {/* Ma trận quyền */}
        <div className="space-y-3">
          {!userId && (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              <UserCog className="mx-auto mb-2 h-8 w-8 opacity-40" />
              Chọn một tài khoản bên trái để xem và chỉnh quyền riêng.
            </div>
          )}
          {userId && (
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
                  <Button
                    variant="outline"
                    onClick={() => setConfirmReset(true)}
                    disabled={!d || !d.overrides?.length || isSelf}
                  >
                    <RotateCcw className="h-4 w-4" /> Khôi phục theo vai trò
                  </Button>
                </Can>
                <Button variant="outline" onClick={() => setHistoryOpen(true)}>
                  <History className="h-4 w-4" /> Lịch sử
                </Button>
              </div>

              {d && (
                <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  <span>
                    Tài khoản: <b>{d.username}</b> — {d.full_name}
                  </span>
                  <span>
                    Vai trò: <b>{d.role_label}</b> ({d.role})
                  </span>
                  <span>
                    {d.overrides?.length
                      ? `${d.overrides.length} tuỳ chỉnh riêng`
                      : 'Chưa có tuỳ chỉnh riêng'}
                  </span>
                  {!!d.extra_permissions?.length && (
                    <span>
                      {d.extra_permissions.length} quyền mở rộng (kênh cũ)
                    </span>
                  )}
                  {isSelf && (
                    <span className="text-amber-700">
                      Không thể tự chỉnh quyền của chính mình.
                    </span>
                  )}
                </div>
              )}

              {detail.isPending && (
                <p className="text-sm text-muted-foreground">Đang tải ma trận...</p>
              )}
              {detail.isError && (
                <p role="alert" className="text-sm text-destructive">
                  {getErrorMessage(detail.error)}
                </p>
              )}

              {d && (
                <div className="space-y-4">
                  {groups.map(([mod, entries]) => (
                    <div key={mod} className="rounded-lg border">
                      <div className="flex items-center justify-between border-b bg-muted/40 px-3 py-2">
                        <span className="text-sm font-semibold">
                          {MODULE_LABELS[mod] ?? mod}
                          <span className="ml-2 text-xs font-normal text-muted-foreground">
                            {entries.length} quyền
                          </span>
                        </span>
                      </div>
                      <div className="divide-y">
                        {entries.map((e) => {
                          const st = entryState(e, baselineSet);
                          const meta = STATE_META[st];
                          const canEdit = !e.locked && !isSelf;
                          return (
                            <div
                              key={e.code}
                              className={`flex items-center gap-3 px-3 py-2 ${pending.has(e.code) ? 'bg-amber-50/60' : ''}`}
                            >
                              {canEdit ? (
                                <input
                                  type="checkbox"
                                  aria-label={e.code}
                                  checked={checkedOf(e)}
                                  onChange={(ev) => toggle(e, ev.target.checked)}
                                />
                              ) : (
                                <span
                                  className="inline-flex h-4 w-4 items-center justify-center text-muted-foreground"
                                  title={e.lock_reason ?? 'Không thể chỉnh sửa'}
                                >
                                  <Lock className="h-4 w-4" />
                                </span>
                              )}
                              <div className="min-w-0 flex-1">
                                <span className="text-sm">
                                  {PERMISSION_LABELS[e.code] ?? e.code}
                                </span>
                                <span className="ml-2 text-xs text-muted-foreground">
                                  {e.code}
                                </span>
                                {e.locked && e.lock_reason && (
                                  <p className="text-xs text-muted-foreground">
                                    {e.lock_reason}
                                  </p>
                                )}
                              </div>
                              {pending.has(e.code) ? (
                                <StatusBadge
                                  label={
                                    pending.get(e.code) === 'GRANT'
                                      ? 'Sẽ cấp riêng'
                                      : pending.get(e.code) === 'REVOKE'
                                        ? 'Sẽ thu hồi'
                                        : 'Về theo vai trò'
                                  }
                                  tone={
                                    pending.get(e.code) === 'REVOKE'
                                      ? 'bad'
                                      : pending.get(e.code) === 'GRANT'
                                        ? 'good'
                                        : 'muted'
                                  }
                                />
                              ) : (
                                <StatusBadge label={meta.label} tone={meta.tone} />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                  {!groups.length && (
                    <p className="text-sm text-muted-foreground">
                      Không có quyền khớp tìm kiếm.
                    </p>
                  )}
                </div>
              )}

              {/* Thanh preview thay đổi */}
              {pending.size > 0 && (
                <div className="sticky bottom-0 space-y-2 rounded-lg border bg-card p-3 shadow">
                  <p className="text-sm font-medium">
                    {pending.size} thay đổi chưa lưu —{' '}
                    {pendingList.filter((p) => p.effect === 'GRANT').length} cấp riêng,{' '}
                    {pendingList.filter((p) => p.effect === 'REVOKE').length} thu hồi,{' '}
                    {pendingList.filter((p) => p.effect === 'CLEAR').length} về theo vai trò.
                  </p>
                  <div className="flex flex-wrap gap-1 text-xs">
                    {pendingList.map((p) => (
                      <StatusBadge
                        key={p.code}
                        label={`${p.code} → ${p.effect}`}
                        tone={
                          p.effect === 'REVOKE'
                            ? 'bad'
                            : p.effect === 'GRANT'
                              ? 'good'
                              : 'muted'
                        }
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
                      <Button onClick={() => setConfirmSave(true)} disabled={isSelf}>
                        <Save className="h-4 w-4" /> Lưu thay đổi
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
        title={`Lưu ${pending.size} thay đổi quyền cho ${d?.username ?? ''}?`}
        description="Thay đổi chỉ áp dụng cho tài khoản này — các tài khoản khác cùng vai trò không bị ảnh hưởng; quyền mới enforce trên request kế tiếp và đồng bộ vào phiên đăng nhập đang mở."
        confirmLabel="Lưu thay đổi"
        pending={update.isPending}
        onConfirm={submitSave}
      />

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={(o) => !o && setConfirmReset(false)}
        title={`Khôi phục quyền theo vai trò cho ${d?.username ?? ''}?`}
        description={`Gỡ toàn bộ ${d?.overrides?.length ?? 0} tuỳ chỉnh riêng của tài khoản — về đúng quyền vai trò ${d?.role_label ?? ''} đang áp dụng. Không ảnh hưởng tuỳ chỉnh của vai trò.`}
        confirmLabel="Khôi phục theo vai trò"
        tone="destructive"
        pending={reset.isPending}
        onConfirm={submitReset}
      />

      <UserHistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        userId={userId}
        username={d?.username ?? selectedUser?.username ?? ''}
      />
    </div>
  );
}

function UserHistoryDrawer({
  open,
  onClose,
  userId,
  username,
}: {
  open: boolean;
  onClose: () => void;
  userId: string;
  username: string;
}) {
  const q = useUserOverrideHistory(userId, { query: { enabled: open && !!userId } });
  const rows = q.data?.data ?? [];
  return (
    <Drawer
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={`Lịch sử thay đổi quyền — ${username}`}
      description="Người thực hiện, tác động, trước/sau, thời điểm và lý do."
    >
      {q.isPending && <p className="text-sm text-muted-foreground">Đang tải lịch sử...</p>}
      {q.isError && (
        <p role="alert" className="text-sm text-destructive">
          {getErrorMessage(q.error)}
        </p>
      )}
      {q.isSuccess && !rows.length && (
        <p className="text-sm text-muted-foreground">
          Chưa có thay đổi quyền riêng nào cho tài khoản này.
        </p>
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
                  <StatusBadge label={h.action.replace('RBAC_USER_', '')} tone="muted" />
                </td>
                <td className="py-2 text-xs text-muted-foreground">
                  {summarizeUserPayload(h.payload)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Drawer>
  );
}

function summarizeUserPayload(payload: unknown): string {
  const p = payload as {
    grants?: string[];
    revokes?: string[];
    clears?: string[];
    removed?: number;
    reason?: string;
  } | null;
  if (!p) return '—';
  const parts: string[] = [];
  if (p.grants?.length) parts.push(`+${p.grants.length} cấp riêng`);
  if (p.revokes?.length) parts.push(`−${p.revokes.length} thu hồi`);
  if (p.clears?.length) parts.push(`${p.clears.length} về vai trò`);
  if (p.removed) parts.push(`gỡ ${p.removed} tuỳ chỉnh`);
  if (p.reason) parts.push(`“${p.reason}”`);
  return parts.join(' · ') || '—';
}
