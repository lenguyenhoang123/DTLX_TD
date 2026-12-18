// V5.5 CN-I02 — Panel "Phân quyền theo vai trò" trong trang Tài khoản.
// Ma trận quyền nhóm theo phân hệ, trạng thái DEFAULT/GRANTED/REVOKED/
// AVAILABLE/LOCKED từ BE; chỉ preview + lưu qua /rbac/roles/:code/overrides
// — BE enforce boundary (sensitive/invariant/scoped) trên từng request.
import { useMemo, useState } from 'react';
import { Copy, History, Lock, RotateCcw, Save, Search } from 'lucide-react';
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
  useAffectedAccounts,
  useCopyOverrides,
  useHistory,
  useListRoles,
  useRestoreDefaults,
  useRoleDetail,
  useUpdateOverrides,
} from '@/api/endpoints/rbac/rbac';
import type {
  ListRoles200DataItem,
  RoleDetail200DataPermissionsItem,
} from '@/api/models';
import { StatusBadge } from './common';
import { fmtDateTime } from './format';

const MODULE_LABELS: Record<string, string> = {
  user: 'Tài khoản',
  rbac: 'Phân quyền',
  setting: 'Cài đặt',
  audit: 'Nhật ký',
  investor: 'Nhà đầu tư',
  vehicle: 'Xe tập lái',
  instructor: 'Giáo viên',
  course: 'Khoá học',
  quota: 'Phân bổ lưu lượng',
  student: 'Học viên',
  enrollment: 'Ghi danh',
  schedule: 'Lịch đào tạo',
  yard: 'Tập sân sát hạch',
  admission: 'Tuyển sinh trực tuyến',
  exam: 'Sát hạch',
  submission: 'Phiếu nộp hồ sơ',
  finance: 'Tài chính',
  document: 'Tài liệu',
  legal: 'Văn bản & giải đáp',
  report: 'Báo cáo',
  alert: 'Cảnh báo',
  quality: 'Chất lượng',
  dashboard: 'Bảng tổng quan',
  data: 'Nhập / xuất dữ liệu',
  org: 'Cơ cấu tổ chức',
  resolution: 'Nghị quyết',
  task: 'Giao việc',
  owner: 'Chủ sở hữu — quyền mở rộng',
};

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

  const rows = useMemo(() => {
    const list = (roles.data?.data ?? []) as ListRoles200DataItem[];
    return list;
  }, [roles.data]);

  const selected = rows.find((r) => r.code === code);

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
    setReason('');
  };

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['/api/v1/rbac'] });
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
          <div className="border-b px-3 py-2 text-sm font-semibold">Vai trò</div>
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
                  resetDirty();
                }}
                className={`w-full px-3 py-2 text-left text-sm hover:bg-muted ${
                  code === r.code ? 'bg-muted font-medium' : ''
                }`}
              >
                <span className="block">{r.label}</span>
                <span className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                  {r.code}
                  {r.customized_count > 0 && (
                    <StatusBadge label={`${r.customized_count} tuỳ chỉnh`} tone="warn" />
                  )}
                  {!r.active && <StatusBadge label="Không hoạt động" tone="muted" />}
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
                </Can>
                <Button variant="outline" onClick={() => setHistoryOpen(true)}>
                  <History className="h-4 w-4" /> Lịch sử
                </Button>
              </div>

              {selected && (
                <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  <span>
                    Mã: <b>{selected.code}</b> — {selected.models.join(', ')}
                  </span>
                  <span>Phạm vi: {selected.scope_kind || 'toàn hệ thống'}</span>
                  {selected.aggregate_only && <span>Chỉ số liệu tổng hợp</span>}
                  <span>
                    Tài khoản bị ảnh hưởng: <b>{affected.data?.data?.affected_accounts ?? '…'}</b>
                  </span>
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
                      pending.has(e.code)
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
                            return (
                              <div
                                key={e.code}
                                className={`flex items-center gap-3 px-3 py-2 ${pending.has(e.code) ? 'bg-amber-50/60' : ''}`}
                              >
                                {e.locked ? (
                                  <span
                                    className="inline-flex h-4 w-4 items-center justify-center text-muted-foreground"
                                    title={e.lock_reason ?? 'Không thể chỉnh sửa'}
                                  >
                                    <Lock className="h-4 w-4" />
                                  </span>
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
                                {stateBadge(effState, e.locked)}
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

              {/* Thanh preview thay đổi */}
              {pending.size > 0 && (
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
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmSave}
        onOpenChange={(o) => !o && setConfirmSave(false)}
        title={`Lưu ${pending.size} thay đổi phân quyền cho ${selected?.label ?? code}?`}
        description="Thay đổi áp dụng ngay cho mọi phiên đăng nhập đang hoạt động của các tài khoản mang vai trò này; quyền bị thu hồi sẽ bị từ chối ở request kế tiếp."
        confirmLabel="Lưu thay đổi"
        pending={update.isPending}
        onConfirm={submitSave}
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
    </div>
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
