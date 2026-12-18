// V5.5 CN-B02 — Cơ cấu tổ chức: cây đơn vị (kind + parent), chi tiết
// đơn vị + thành viên RACI. Quan hệ cấp trên KHÔNG tạo quyền truy cập
// — mọi thao tác quản lý đều gate org:manage phía BE.
import { useMemo, useState } from 'react';
import { SchoolOrgReference } from './SchoolOrgReference';
import './school-governance.css';
import { Pencil, Plus, Trash2, UserPlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { Drawer } from '@/components/shared/Drawer';
import { Can } from '@/auth/PermissionGuard';
import { useAuthStore } from '@/stores/auth';
import { queryClient } from '@/lib/query-client';
import { getErrorMessage } from '@/utils/error';
import { useListUsers } from '@/api/endpoints/users/users';
import {
  useAddMember,
  useCreateOrgUnit,
  useDeleteOrgUnit,
  useListOrgUnits,
  useRemoveMember,
  useUpdateMember,
  useUpdateOrgUnit,
} from '@/api/endpoints/governance/governance';
import type { ListOrgUnits200DataItem, ListOrgUnits200DataItemMembersItem } from '@/api/models';
import { DetailRow, StatusBadge } from '../common';
import { ORG_KIND_LABELS, ORG_KIND_ORDER, RACI_LABELS, RACI_SHORT } from './governance-meta';

type Unit = ListOrgUnits200DataItem;
type Member = ListOrgUnits200DataItemMembersItem;

function useInvalidate() {
  return () => void queryClient.invalidateQueries({ queryKey: ['/api/v1/org-units'] });
}

/** Cây: parent trước, con lồng bên dưới theo display_order. */
function buildTree(units: Unit[]): { unit: Unit; depth: number }[] {
  const byParent = new Map<string, Unit[]>();
  const roots: Unit[] = [];
  for (const u of units) {
    if (u.parent_id && units.some((p) => p.id === u.parent_id)) {
      const arr = byParent.get(u.parent_id) ?? [];
      arr.push(u);
      byParent.set(u.parent_id, arr);
    } else {
      roots.push(u);
    }
  }
  const out: { unit: Unit; depth: number }[] = [];
  const walk = (u: Unit, depth: number, seen: Set<string>) => {
    if (seen.has(u.id)) return;
    seen.add(u.id);
    out.push({ unit: u, depth });
    for (const c of (byParent.get(u.id) ?? []).sort(
      (a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name),
    ))
      walk(c, depth + 1, seen);
  };
  for (const r of roots.sort(
    (a, b) =>
      ORG_KIND_ORDER.indexOf(a.kind) - ORG_KIND_ORDER.indexOf(b.kind) ||
      a.display_order - b.display_order,
  ))
    walk(r, 0, new Set());
  return out;
}

export default function OrgUnitsPage({ school = false }: { school?: boolean }) {
  const [kindFilter, setKindFilter] = useState('');
  const [manageOpen, setManageOpen] = useState(false);
  const fullOrg = useListOrgUnits({ members: 'true' }, { query: { enabled: school } });
  const list = useListOrgUnits({
    members: 'true',
    ...(kindFilter ? { kind: kindFilter } : {}),
  });
  const units = useMemo(() => (list.data?.data ?? []) as Unit[], [list.data]);
  const tree = useMemo(() => buildTree(units), [units]);
  const [selected, setSelected] = useState<Unit | null>(null);
  const currentSelected =
    (fullOrg.data?.data ?? units).find((u) => u.id === selected?.id) ?? selected;
  const [form, setForm] = useState<Unit | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Unit | null>(null);
  const del = useDeleteOrgUnit();
  const invalidate = useInvalidate();
  const permissions = useAuthStore((s) => s.permissions);
  const users = useListUsers(
    { per_page: 100 },
    {
      query: { enabled: permissions.has('user:read') && permissions.has('org:manage') },
    },
  );

  const userOptions = useMemo(
    () =>
      (users.data?.data ?? [])
        .map((u) => ({ id: u.id ?? '', label: `${u.full_name ?? u.username} — ${u.role ?? ''}` }))
        .filter((o) => o.id),
    [users.data],
  );

  return (
    <section className="space-y-4">
      <header className={school ? 'school-council-hero' : 'ops-page-heading'}>
        <div>
          <h1 className="text-2xl font-semibold">Cơ cấu tổ chức</h1>
          <p className={school ? undefined : 'mt-1 text-sm text-muted-foreground'}>
            {school
              ? 'Trường Cao đẳng Long An – tập trung vào Trung tâm Đào tạo lái xe. Mỗi bộ phận có tài khoản và trang làm việc riêng trong phần mềm.'
              : 'Sơ đồ đơn vị, nhân sự chủ chốt và ma trận RACI. Quan hệ cấp trên không tự tạo quyền truy cập.'}
          </p>
        </div>
        <Can permission="org:manage">
          <Button onClick={() => (school ? setManageOpen(true) : setForm('new'))}>
            {school ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {school ? 'Cập nhật nhân sự' : 'Thêm đơn vị'}
          </Button>
        </Can>
      </header>

      {school && (
        <SchoolOrgReference
          units={fullOrg.isSuccess ? (fullOrg.data?.data ?? []) : []}
          pending={fullOrg.isPending}
          error={fullOrg.isError ? getErrorMessage(fullOrg.error) : undefined}
          onSelect={setSelected}
        />
      )}
      {school && (
        <Button
          variant="outline"
          onClick={() => setManageOpen(!manageOpen)}
          aria-expanded={manageOpen}
        >
          {manageOpen ? 'Ẩn danh sách đơn vị' : 'Xem danh sách đơn vị và phân công nhân sự'}
        </Button>
      )}
      {(!school || manageOpen) && (
        <section className="space-y-3">
          {school && (
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Đơn vị và nhân sự thực tế</h2>
              <Can permission="org:manage">
                <Button onClick={() => setForm('new')}>
                  <Plus className="h-4 w-4" /> Thêm đơn vị
                </Button>
              </Can>
            </div>
          )}
          <div className="flex items-center gap-2">
            <Select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value)}
              className="w-64"
              aria-label="Lọc loại đơn vị"
            >
              <option value="">Tất cả loại đơn vị</option>
              {ORG_KIND_ORDER.map((k) => (
                <option key={k} value={k}>
                  {ORG_KIND_LABELS[k]}
                </option>
              ))}
            </Select>
          </div>

          {list.isPending && <p className="text-sm text-muted-foreground">Đang tải cơ cấu...</p>}
          {list.isError && (
            <p role="alert" className="text-sm text-destructive">
              {getErrorMessage(list.error)}
            </p>
          )}
          {list.isSuccess && !units.length && (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              Chưa có đơn vị tổ chức nào.
            </div>
          )}

          {!!tree.length && (
            <div className="overflow-hidden rounded-lg border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                    <th className="px-3 py-2">Đơn vị</th>
                    <th className="px-3 py-2">Loại</th>
                    <th className="px-3 py-2">Người phụ trách</th>
                    <th className="px-3 py-2">Thành viên</th>
                    <th className="px-3 py-2">Trạng thái</th>
                    <th className="px-3 py-2 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {tree.map(({ unit: u, depth }) => (
                    <tr
                      key={u.id}
                      className="cursor-pointer border-b last:border-0 hover:bg-muted/30"
                      onClick={() => setSelected(u)}
                    >
                      <td className="px-3 py-2">
                        <span style={{ paddingLeft: depth * 20 }} className="block font-medium">
                          {depth > 0 && <span className="mr-1 text-muted-foreground">└</span>}
                          {u.name}
                          <span className="ml-2 text-xs text-muted-foreground">{u.code}</span>
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <StatusBadge label={ORG_KIND_LABELS[u.kind] ?? u.kind} tone="muted" />
                      </td>
                      <td className="px-3 py-2">{u.leader_name || '—'}</td>
                      <td className="px-3 py-2">{u.member_count}</td>
                      <td className="px-3 py-2">
                        {u.is_active ? (
                          <StatusBadge label="Hoạt động" tone="good" />
                        ) : (
                          <StatusBadge label="Ngừng" tone="muted" />
                        )}
                      </td>
                      <td className="px-3 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                        <Can permission="org:manage">
                          <div className="ui-row-actions justify-end">
                            <Button
                              variant="ghost"
                              className="ops-row-action"
                              aria-label="Chỉnh sửa"
                              title="Chỉnh sửa"
                              onClick={() => setForm(u)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              className="ops-row-action"
                              aria-label="Xoá đơn vị"
                              title="Xoá đơn vị"
                              onClick={() => setDeleting(u)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </Can>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <UnitDrawer
        unit={currentSelected}
        units={school ? (fullOrg.data?.data ?? units) : units}
        userOptions={userOptions}
        onClose={() => setSelected(null)}
        onChanged={invalidate}
      />

      {form !== null && (
        <UnitFormDialog
          unit={form}
          units={school ? (fullOrg.data?.data ?? units) : units}
          userOptions={userOptions}
          onClose={() => setForm(null)}
          onDone={invalidate}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Xoá đơn vị ${deleting?.name ?? ''}?`}
        description="Không xoá được đơn vị còn đơn vị con, thành viên, nghị quyết hoặc công việc liên quan."
        confirmLabel="Xoá đơn vị"
        tone="destructive"
        pending={del.isPending}
        onConfirm={() => {
          if (!deleting?.id) return;
          del.mutate(
            { id: deleting.id },
            {
              onSuccess: () => {
                toast.success('Đã xoá đơn vị');
                setDeleting(null);
                invalidate();
              },
              onError: (err) => toast.error(getErrorMessage(err)),
            },
          );
        }}
      />
    </section>
  );
}

// ---------------- detail drawer + members ----------------

function UnitDrawer({
  unit,
  units,
  userOptions,
  onClose,
  onChanged,
}: {
  unit: Unit | null;
  units: Unit[];
  userOptions: { id: string; label: string }[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const [memberForm, setMemberForm] = useState<Member | 'new' | null>(null);
  const [removing, setRemoving] = useState<Member | null>(null);
  const updateMember = useUpdateMember();
  const removeMember = useRemoveMember();
  const canManage = useAuthStore((s) => s.permissions).has('org:manage');
  const parent = unit?.parent_id ? units.find((u) => u.id === unit.parent_id) : undefined;

  return (
    <Drawer
      open={!!unit}
      onOpenChange={(o) => !o && onClose()}
      title={unit?.name ?? ''}
      description="Thông tin đơn vị, nhân sự phụ trách và phân công RACI."
    >
      {unit && (
        <div className="space-y-5">
          <div>
            <DetailRow label="Mã đơn vị">{unit.code}</DetailRow>
            <DetailRow label="Loại">{ORG_KIND_LABELS[unit.kind] ?? unit.kind}</DetailRow>
            <DetailRow label="Trực thuộc">{parent?.name ?? '—'}</DetailRow>
            <DetailRow label="Người phụ trách">{unit.leader_name || '—'}</DetailRow>
            <DetailRow label="Nhiệm vụ">{unit.mission || '—'}</DetailRow>
            <DetailRow label="Trạng thái">
              {unit.is_active ? (
                <StatusBadge label="Hoạt động" tone="good" />
              ) : (
                <StatusBadge label="Ngừng hoạt động" tone="muted" />
              )}
            </DetailRow>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-semibold">Nhân sự & RACI</h3>
              <Can permission="org:manage">
                <Button size="sm" variant="outline" onClick={() => setMemberForm('new')}>
                  <UserPlus className="h-4 w-4" /> Thêm thành viên
                </Button>
              </Can>
            </div>
            {!unit.members?.length && (
              <p className="text-sm text-muted-foreground">Đơn vị chưa có thành viên.</p>
            )}
            {!!unit.members?.length && (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-1.5 pr-2">Họ tên</th>
                    <th className="py-1.5 pr-2">Chức danh</th>
                    <th className="py-1.5 pr-2">RACI</th>
                    <th className="py-1.5 pr-2">Phạm vi nhiệm vụ</th>
                    <th className="py-1.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {unit.members.map((m) => (
                    <tr key={m.id} className="border-b last:border-0">
                      <td className="py-1.5 pr-2">
                        {m.user_name || m.user_id}
                        <span className="ml-1 text-xs text-muted-foreground">{m.user_role}</span>
                      </td>
                      <td className="py-1.5 pr-2">{m.title || '—'}</td>
                      <td className="py-1.5 pr-2">
                        {!canManage ? (
                          <StatusBadge label={RACI_SHORT[m.raci] ?? '—'} tone="muted" />
                        ) : (
                          <Select
                            value={m.raci}
                            className="h-8 w-16"
                            aria-label={`RACI ${m.user_name ?? m.user_id}`}
                            onChange={(e) => {
                              if (updateMember.isPending) return;
                              updateMember.mutate(
                                {
                                  id: unit.id,
                                  mid: m.id,
                                  data: {
                                    user_id: m.user_id,
                                    title: m.title,
                                    raci: e.target.value,
                                    domain: m.domain,
                                  },
                                },
                                {
                                  onSuccess: onChanged,
                                  onError: (err) => toast.error(getErrorMessage(err)),
                                },
                              );
                            }}
                          >
                            {Object.entries(RACI_LABELS).map(([v, l]) => (
                              <option key={v} value={v}>
                                {v === '' ? '—' : `${v} — ${l.split('—')[1]?.trim() ?? l}`}
                              </option>
                            ))}
                          </Select>
                        )}
                      </td>
                      <td className="py-1.5 pr-2 text-xs">{m.domain || '—'}</td>
                      <td className="py-1.5 text-right">
                        <Can permission="org:manage">
                          <Button
                            variant="ghost"
                            className="ops-row-action"
                            aria-label="Sửa thành viên"
                            title="Sửa thành viên"
                            onClick={() => setMemberForm(m)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            className="ops-row-action"
                            aria-label="Gỡ thành viên"
                            title="Gỡ thành viên"
                            onClick={() => setRemoving(m)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </Can>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {unit && memberForm !== null && (
        <MemberFormDialog
          unit={unit}
          member={memberForm}
          userOptions={userOptions}
          onClose={() => setMemberForm(null)}
          onDone={onChanged}
        />
      )}

      {unit && (
        <ConfirmDialog
          open={!!removing}
          onOpenChange={(o) => !o && setRemoving(null)}
          title={`Gỡ ${removing?.user_name ?? 'thành viên'} khỏi ${unit.name}?`}
          description="Thành viên bị gỡ khỏi đơn vị — thao tác được ghi nhật ký."
          confirmLabel="Gỡ thành viên"
          tone="destructive"
          pending={removeMember.isPending}
          onConfirm={() => {
            if (!removing) return;
            removeMember.mutate(
              { id: unit.id, mid: removing.id },
              {
                onSuccess: () => {
                  toast.success('Đã gỡ thành viên');
                  setRemoving(null);
                  onChanged();
                },
                onError: (err) => toast.error(getErrorMessage(err)),
              },
            );
          }}
        />
      )}
    </Drawer>
  );
}

// ---------------- forms ----------------

function UnitFormDialog({
  unit,
  units,
  userOptions,
  onClose,
  onDone,
}: {
  unit: Unit | 'new';
  units: Unit[];
  userOptions: { id: string; label: string }[];
  onClose: () => void;
  onDone: () => void;
}) {
  const isNew = unit === 'new';
  const editing = isNew ? null : unit;
  const [f, setF] = useState({
    code: editing?.code ?? '',
    name: editing?.name ?? '',
    kind: editing?.kind ?? 'DEPARTMENT',
    parent_id: editing?.parent_id ?? '',
    leader_user_id: editing?.leader_user_id ?? '',
    mission: editing?.mission ?? '',
    display_order: editing?.display_order ?? 0,
    is_active: editing?.is_active ?? true,
  });
  const create = useCreateOrgUnit();
  const update = useUpdateOrgUnit();
  const pending = create.isPending || update.isPending;

  const submit = () => {
    if (!f.name.trim() || pending) return;
    const data = {
      code: f.code.trim(),
      name: f.name.trim(),
      kind: f.kind,
      parent_id: f.parent_id || null,
      leader_user_id: f.leader_user_id || null,
      mission: f.mission || null,
      display_order: f.display_order,
      is_active: f.is_active,
    };
    const onSuccess = () => {
      toast.success(isNew ? 'Đã tạo đơn vị' : 'Đã cập nhật đơn vị');
      onDone();
      onClose();
    };
    const onError = (err: unknown) => toast.error(getErrorMessage(err));
    if (isNew) create.mutate({ data }, { onSuccess, onError });
    else if (editing?.id) update.mutate({ id: editing.id, data }, { onSuccess, onError });
  };

  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      pending={pending}
      title={isNew ? 'Thêm đơn vị tổ chức' : `Sửa đơn vị ${editing?.name ?? ''}`}
      description="Mã đơn vị là khoá ổn định — không dùng tên phòng ban để liên kết."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Mã đơn vị">
          <Input
            value={f.code}
            disabled={!isNew}
            onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })}
            placeholder="Để trống — tự sinh DV-<STT>"
          />
        </Field>
        <Field label="Tên đơn vị" required>
          <Input
            value={f.name}
            onChange={(e) => setF({ ...f, name: e.target.value })}
            placeholder="VD: Phòng Đào tạo"
          />
        </Field>
        <Field label="Loại đơn vị" required>
          <Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
            {ORG_KIND_ORDER.map((k) => (
              <option key={k} value={k}>
                {ORG_KIND_LABELS[k]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Trực thuộc đơn vị">
          <Select
            value={f.parent_id ?? ''}
            onChange={(e) => setF({ ...f, parent_id: e.target.value })}
          >
            <option value="">— Đơn vị gốc —</option>
            {units
              .filter((u) => u.id !== editing?.id)
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Người phụ trách">
          <Select
            value={f.leader_user_id ?? ''}
            onChange={(e) => setF({ ...f, leader_user_id: e.target.value })}
          >
            <option value="">— Chưa phân công —</option>
            {userOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Thứ tự hiển thị">
          <Input
            type="number"
            value={f.display_order}
            onChange={(e) => setF({ ...f, display_order: Number(e.target.value) || 0 })}
          />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Nhiệm vụ">
            <textarea
              value={f.mission ?? ''}
              onChange={(e) => setF({ ...f, mission: e.target.value })}
              rows={2}
              className="w-full rounded-md border bg-background p-2 text-sm focus:border-primary focus:outline-none"
            />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={f.is_active}
            onChange={(e) => setF({ ...f, is_active: e.target.checked })}
          />
          Đơn vị đang hoạt động
        </label>
      </div>
      <div className="ops-dialog-actions mt-4">
        <Button variant="outline" onClick={onClose} disabled={pending}>
          Huỷ
        </Button>
        <Button onClick={submit} disabled={!f.code.trim() || !f.name.trim()} loading={pending}>
          {isNew ? 'Tạo đơn vị' : 'Lưu thay đổi'}
        </Button>
      </div>
    </FormDialog>
  );
}

function MemberFormDialog({
  unit,
  member,
  userOptions,
  onClose,
  onDone,
}: {
  unit: Unit;
  member: Member | 'new';
  userOptions: { id: string; label: string }[];
  onClose: () => void;
  onDone: () => void;
}) {
  const isNew = member === 'new';
  const editing = isNew ? null : member;
  const [f, setF] = useState({
    user_id: editing?.user_id ?? '',
    title: editing?.title ?? '',
    raci: editing?.raci ?? '',
    domain: editing?.domain ?? '',
  });
  const add = useAddMember();
  const update = useUpdateMember();
  const pending = add.isPending || update.isPending;

  const submit = () => {
    if (!f.user_id || pending) return;
    const data = {
      user_id: f.user_id,
      title: f.title || null,
      raci: f.raci,
      domain: f.domain || null,
    };
    const onSuccess = () => {
      toast.success(isNew ? 'Đã thêm thành viên' : 'Đã cập nhật thành viên');
      onDone();
      onClose();
    };
    const onError = (err: unknown) => toast.error(getErrorMessage(err));
    if (isNew) add.mutate({ id: unit.id, data }, { onSuccess, onError });
    else if (editing) update.mutate({ id: unit.id, mid: editing.id, data }, { onSuccess, onError });
  };

  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      pending={pending}
      title={isNew ? `Thêm thành viên — ${unit.name}` : 'Sửa thành viên'}
      description="RACI mô tả trách nhiệm nghiệp vụ — không tự cấp quyền API. Mỗi đơn vị chỉ có 1 người Accountable."
    >
      <div className="space-y-4">
        <Field label="Người dùng" required>
          <Select
            value={f.user_id}
            disabled={!isNew}
            onChange={(e) => setF({ ...f, user_id: e.target.value })}
          >
            <option value="">-- Chọn người dùng --</option>
            {userOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Chức danh">
          <Input
            value={f.title ?? ''}
            onChange={(e) => setF({ ...f, title: e.target.value })}
            placeholder="VD: Trưởng phòng, Chủ tịch"
          />
        </Field>
        <Field label="RACI">
          <Select value={f.raci} onChange={(e) => setF({ ...f, raci: e.target.value })}>
            {Object.entries(RACI_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Phạm vi nhiệm vụ">
          <Input
            value={f.domain ?? ''}
            onChange={(e) => setF({ ...f, domain: e.target.value })}
            placeholder="VD: Đào tạo, Tài chính"
          />
        </Field>
        <div className="ops-dialog-actions">
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Huỷ
          </Button>
          <Button onClick={submit} disabled={!f.user_id} loading={pending}>
            {isNew ? 'Thêm' : 'Lưu'}
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}
