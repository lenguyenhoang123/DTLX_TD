// Phase 3 — Panel "Phân quyền theo tài khoản" trong trang Tài khoản.
// Ma trận quyền per-user với đầy đủ nguồn gốc: quyền gốc vai trò,
// quyền vai trò cấp/thu, extra_permissions (kênh cũ) và override
// user mới (GRANT/REVOKE/CLEAR) — deny-wins qua BE; FE chỉ preview.
import { useMemo, useState } from 'react';
import { History, RotateCcw, Save, UserCog } from 'lucide-react';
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
import { StatusBadge } from './common';
import { fmtDateTime } from './format';
import { PermMatrix, Picker, type MatrixEntry } from './PermMatrix';
import { IMPACT_PERMS } from './permGroups';

type PermEntry = UserPermDetail200DataPermissionsItem;
type PendingEffect = 'GRANT' | 'REVOKE' | 'CLEAR';

export default function UserPermissionsPanel() {
  const me = useAuthStore((s) => s.user);
  // delegation lock (Phase 5 I): actor không sở hữu quyền → không thể
  // CẤP cho user khác (BE actor-subset enforce); thu hồi vẫn cho phép.
  const myPerms = useAuthStore((s) => s.permissions);
  const isAdmin = me?.role === 'SYSTEM_ADMIN';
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
  const [confirmSwitch, setConfirmSwitch] = useState<(() => void) | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const update = useUpdateUserOverrides();
  const reset = useResetUserOverrides();

  const rows = (users.data?.data ?? []) as User[];
  const selectedUser = rows.find((u) => u.id === userId);

  const permByCode = useMemo(
    () => new Map((d?.permissions ?? []).map((e) => [e.code, e])),
    [d],
  );

  // checked: quyền có hiệu lực cuối cùng (đã gồm mọi tầng + pending).
  const checkedOf = (e: PermEntry) =>
    pending.has(e.code)
      ? pending.get(e.code) === 'GRANT' ||
        (pending.get(e.code) === 'CLEAR' && e.user_effect === 'REVOKE')
      : e.effective;

  const matrixEntries = useMemo<MatrixEntry[]>(() => {
    return (d?.permissions ?? []).map((e) => {
      const checked = checkedOf(e);
      // delegation: chỉ khoá chiều cấp — quyền đang effective vẫn
      // thu hồi được.
      const delegLock =
        !e.locked && !isAdmin && !e.effective && !myPerms.has(e.code);
      let mark: MatrixEntry['mark'] = null;
      if (e.user_effect === 'GRANT' || e.extra) mark = 'grant';
      else if (e.user_effect === 'REVOKE') mark = 'revoke';
      else if (e.in_role_set) mark = 'inherited';
      return {
        code: e.code,
        module: e.module || 'other',
        action: e.action,
        label: PERMISSION_LABELS[e.code] ?? e.code,
        checked,
        mark,
        pending: pending.has(e.code),
        locked: e.locked || delegLock,
        lockText: delegLock
          ? 'Bạn không sở hữu quyền này — chỉ admin đủ thẩm quyền mới cấp được'
          : (e.lock_reason ?? undefined),
        note: e.extra ? 'Quyền mở rộng (kênh cũ)' : undefined,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, pending, isAdmin, myPerms]);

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

  const onToggle = (code: string, check: boolean) => {
    const e = permByCode.get(code);
    if (e) toggle(e, check);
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

  // Phase 6 — cảnh báo xác nhận cho thay đổi có ảnh hưởng lớn:
  // chạm quyền quản trị đặc biệt, hoặc sửa tài khoản Quản trị hệ
  // thống / chính tài khoản đang đăng nhập.
  const impactWarns = useMemo(() => {
    const w: string[] = [];
    const hits = pendingList.filter((p) => IMPACT_PERMS.has(p.code));
    if (hits.length) {
      w.push(
        `chạm quyền quản trị đặc biệt (${hits
          .map((h) => PERMISSION_LABELS[h.code] ?? h.code)
          .join(', ')})`,
      );
    }
    if (userId === me?.id) w.push('áp dụng cho chính tài khoản của bạn');
    else if (d?.role === 'SYSTEM_ADMIN')
      w.push('áp dụng cho tài khoản Quản trị hệ thống');
    return w;
  }, [pendingList, userId, me?.id, d?.role]);

  // Phase 5 §7 — cảnh báo thay đổi chưa lưu trước khi đổi tài khoản.
  const requestChange = (fn: () => void) => {
    if (pending.size > 0) setConfirmSwitch(() => fn);
    else fn();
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

  const pickerOptions = rows.map((u) => ({
    value: u.id ?? '',
    label: `${u.full_name || u.username}${u.id === me?.id ? ' (bạn)' : ''}`,
    sub: `${u.username} · ${u.role ? (ROLE_LABELS[u.role] ?? u.role) : '—'}${
      u.is_active ? '' : ' · đã khoá'
    }`,
  }));

  const matrixFooter = (
    <div className="flex flex-wrap items-center gap-3">
      {pending.size > 0 ? (
        <>
          <span className="text-sm font-medium">
            {pending.size} thay đổi chưa lưu —{' '}
            {pendingList.filter((p) => p.effect === 'GRANT').length} cấp riêng,{' '}
            {pendingList.filter((p) => p.effect === 'REVOKE').length} thu hồi,{' '}
            {pendingList.filter((p) => p.effect === 'CLEAR').length} về theo vai trò.
          </span>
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
        </>
      ) : (
        <span className="text-xs text-muted-foreground">
          {d?.effective?.length ?? 0} quyền đang hiệu lực — tick/bỏ tick để thay đổi.
        </span>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Chọn tài khoản + thao tác — thay sidebar cũ. */}
      <div className="flex flex-wrap items-center gap-2">
        <Picker
          options={pickerOptions}
          value={userId}
          onSelect={(v) =>
            requestChange(() => {
              setUserId(v);
              resetDirty();
            })
          }
          placeholder="Tìm tài khoản..."
          onSearch={setUserSearch}
          loading={users.isPending}
          emptyText="Không có tài khoản khớp."
        />
        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => setHistoryOpen(true)}
            disabled={!userId}
          >
            <History className="h-4 w-4" /> Lịch sử
          </Button>
          <Can permission="rbac:manage">
            <Button
              variant="outline"
              onClick={() => setConfirmReset(true)}
              disabled={!d || !d.overrides?.length}
            >
              <RotateCcw className="h-4 w-4" /> Khôi phục theo vai trò
            </Button>
          </Can>
        </div>
      </div>
      {users.isError && (
        <p role="alert" className="text-sm text-destructive">
          {getErrorMessage(users.error)}
        </p>
      )}

      {!userId && (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          <UserCog className="mx-auto mb-2 h-8 w-8 opacity-40" />
          Chọn một tài khoản để xem và chỉnh quyền riêng.
        </div>
      )}
      {userId && (
        <>
          {d && (
            <p className="text-xs text-muted-foreground">
              Tài khoản <b>{d.username}</b> — {d.full_name}
              {' · Vai trò: '}
              <b>{d.role_label}</b>
              {' · '}
              {d.overrides?.length
                ? `${d.overrides.length} tuỳ chỉnh riêng`
                : 'chưa có tuỳ chỉnh riêng'}
              {d.extra_permissions?.length
                ? ` · ${d.extra_permissions.length} quyền mở rộng (kênh cũ)`
                : ''}
            </p>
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
            <PermMatrix
              entries={matrixEntries}
              onToggle={onToggle}
              search={search}
              onSearch={setSearch}
              footer={matrixFooter}
            />
          )}
        </>
      )}

      <ConfirmDialog
        open={confirmSave}
        onOpenChange={(o) => !o && setConfirmSave(false)}
        title={`Lưu ${pending.size} thay đổi quyền cho ${d?.username ?? ''}?`}
        description={
          'Thay đổi chỉ áp dụng cho tài khoản này — các tài khoản khác cùng vai trò không bị ảnh hưởng; quyền mới enforce trên request kế tiếp và đồng bộ vào phiên đăng nhập đang mở.' +
          (impactWarns.length
            ? ` ⚠ Thay đổi lớn: ${impactWarns.join('; ')}.`
            : '')
        }
        confirmLabel="Lưu thay đổi"
        tone={impactWarns.length ? 'warning' : 'default'}
        pending={update.isPending}
        onConfirm={submitSave}
      />

      <ConfirmDialog
        open={confirmSwitch !== null}
        onOpenChange={(o) => !o && setConfirmSwitch(null)}
        title="Bỏ thay đổi chưa lưu?"
        description={`Có ${pending.size} thay đổi chưa lưu sẽ bị mất nếu bạn tiếp tục.`}
        confirmLabel="Bỏ thay đổi"
        tone="destructive"
        onConfirm={() => {
          const fn = confirmSwitch;
          setConfirmSwitch(null);
          fn?.();
        }}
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
