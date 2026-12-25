// V5.5 CN-B02 — Cơ cấu tổ chức: cây đơn vị (kind + parent), chi tiết
// đơn vị + thành viên RACI. Quan hệ cấp trên KHÔNG tạo quyền truy cập
// — mọi thao tác quản lý đều gate org:manage phía BE.
import { useMemo, useState } from 'react';
import { SchoolOrgReference } from './SchoolOrgReference';
import { usePublicAdmissionCatalog } from '@/api/admissions';
import { LiveOrganizationTree } from './LiveOrganizationTree';
import { findReferenceUnit, orgSubtreeIds, schoolPersonnelGroups } from './school-org-reference';
import './school-governance.css';
import { Pencil, Plus, Trash2, UserPlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { ifMatchHeader, useIfMatchHeader } from '@/lib/if-match';
import { useVersionConflictReloadEpoch } from '@/lib/version-conflict';
import { HistoryDisclosure } from '@/components/features/admin/operations/audit/HistoryDisclosure';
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
  updateMember,
  useRemoveMember,
  useUpdateMember,
  useUpdateOrgUnit,
} from '@/api/endpoints/governance/governance';
import type { ListOrgUnits200DataItem, ListOrgUnits200DataItemMembersItem } from '@/api/models';
import { DetailRow, StatusBadge } from '../common';
import { changedPersonnel, type PersonnelDrafts } from './org-personnel';
import { ORG_KIND_LABELS, ORG_KIND_ORDER, RACI_LABELS, RACI_SHORT } from './governance-meta';

type Unit = ListOrgUnits200DataItem;
type Member = ListOrgUnits200DataItemMembersItem;
type UnitFormTarget = Unit | { parentId?: string };

function useInvalidate() {
  return () => queryClient.invalidateQueries({ queryKey: ['/api/v1/org-units'] });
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

export default function OrgUnitsPage({ school: schoolModel = false }: { school?: boolean }) {
  const catalogQuery = usePublicAdmissionCatalog();
  const [kindFilter, setKindFilter] = useState('');
  const [manageOpen, setManageOpen] = useState(false);
  const [treeOpen, setTreeOpen] = useState(false);
  const [personnelOpen, setPersonnelOpen] = useState(false);
  const fullOrg = useListOrgUnits({ members: 'true' });
  // Theo đơn vị có thật chứ không chỉ theo menu của vai trò: đã có Hội
  // đồng trường thì mọi tài khoản cùng thấy một sơ đồ.
  const school =
    schoolModel || !!findReferenceUnit(fullOrg.data?.data ?? [], 'Hội đồng trường', 'BOARD');
  const layoutPending = !school && fullOrg.isPending;
  const list = useListOrgUnits({
    members: 'true',
    ...(kindFilter ? { kind: kindFilter } : {}),
  });
  const units = useMemo(() => (list.data?.data ?? []) as Unit[], [list.data]);
  const tree = useMemo(() => buildTree(units), [units]);
  const [selected, setSelected] = useState<Unit | null>(null);
  const allUnits = fullOrg.data?.data ?? units;
  const currentSelected = allUnits.find((u) => u.id === selected?.id) ?? selected;
  const [form, setForm] = useState<UnitFormTarget | null>(null);
  const [deleting, setDeleting] = useState<Unit | null>(null);
  const del = useDeleteOrgUnit();
  const invalidate = useInvalidate();
  // Bấm Tải lại ở hộp xung đột thì bỏ các dòng đang sửa dở, dựng lại từ dữ liệu mới.
  const conflictEpoch = useVersionConflictReloadEpoch();
  const permissions = useAuthStore((s) => s.permissions);
  const canManageStructure = permissions.has('org:manage');
  // Permission-centric (4.6): member ops mirror BE requirePersonnelManager —
  // org:personnel_manage (chuyên) hoặc org:manage (superset); không role list.
  const canManagePersonnel = permissions.has('org:personnel_manage') || canManageStructure;
  const users = useListUsers(
    { per_page: 100 },
    {
      query: { enabled: permissions.has('user:read') && (canManageStructure || canManagePersonnel) },
    },
  );

  const userOptions = useMemo(
    () =>
      (users.data?.data ?? [])
        .map((u) => ({ id: u.id ?? '', label: u.full_name ?? u.username ?? '' }))
        .filter((o) => o.id),
    [users.data],
  );

  const hierarchyPanel = (
    <div className="space-y-3">
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-expanded={treeOpen}
        onClick={() => setTreeOpen((open) => !open)}
      >
        {treeOpen ? 'Ẩn cây phân cấp' : canManageStructure ? 'Quản lý phân cấp' : 'Xem cây phân cấp thực tế'}
      </Button>
      {treeOpen && (
        <LiveOrganizationTree
          units={allUnits}
          pending={fullOrg.isPending}
          error={fullOrg.isError ? getErrorMessage(fullOrg.error) : undefined}
          onSelect={setSelected}
          onAddRoot={canManageStructure ? () => setForm({}) : undefined}
          onAddChild={canManageStructure ? (unit) => setForm({ parentId: unit.id }) : undefined}
        />
      )}
    </div>
  );

  // Chưa biết dạng trang thì chờ, tránh nháy bảng rồi mới đổi sang sơ đồ.
  if (layoutPending) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Đang tải cơ cấu...
      </p>
    );
  }

  return (
    <section className="space-y-4">
      <header className={school ? 'school-council-hero' : 'ops-page-heading'}>
        <div>
          <h1 className="text-2xl font-semibold">Cơ cấu tổ chức</h1>
          <p className={school ? undefined : 'mt-1 text-sm text-muted-foreground'}>
            {school
              ? 'Cơ cấu tập trung vào Trung tâm Đào tạo lái xe. Mỗi bộ phận có tài khoản và trang làm việc riêng trong phần mềm.'
              : 'Sơ đồ đơn vị, nhân sự chủ chốt và phân công trách nhiệm.'}
          </p>
        </div>
        {school ? (
          canManagePersonnel ? (
            <Button
              className="shrink-0 bg-white text-blue-900 hover:bg-blue-50"
              onClick={() => setPersonnelOpen(true)}
            >
              <Pencil className="h-4 w-4" /> Cập nhật nhân sự
            </Button>
          ) : null
        ) : (
          <Can permission="org:manage">
            <Button onClick={() => setForm({})}>
              <Plus className="h-4 w-4" /> Thêm đơn vị
            </Button>
          </Can>
        )}
      </header>

      {school ? (
        <SchoolOrgReference
          units={fullOrg.isSuccess ? (fullOrg.data?.data ?? []) : []}
          center={catalogQuery.data?.data.center}
          pending={fullOrg.isPending}
          error={fullOrg.isError ? getErrorMessage(fullOrg.error) : undefined}
          onSelect={setSelected}
          afterDiagram={hierarchyPanel}
        />
      ) : hierarchyPanel}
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
                <Button onClick={() => setForm({})}>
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
                              aria-label={`Thêm đơn vị con của ${u.name}`}
                              title="Thêm đơn vị con"
                              onClick={() => setForm({ parentId: u.id })}
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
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

      {school && personnelOpen && canManagePersonnel && (
        <SchoolPersonnelEditor
          key={conflictEpoch}
          units={allUnits}
          userOptions={userOptions}
          onClose={() => setPersonnelOpen(false)}
          onDone={invalidate}
          onManageUnits={canManageStructure ? () => {
            setPersonnelOpen(false);
            setManageOpen(true);
          } : undefined}
        />
      )}

      <UnitDrawer
        unit={currentSelected}
        units={allUnits}
        canManagePersonnel={canManagePersonnel}
        onAddChild={canManageStructure ? (unit) => {
          setSelected(null);
          setForm({ parentId: unit.id });
        } : undefined}
        onEditUnit={canManageStructure ? (unit) => {
          setSelected(null);
          setForm(unit);
        } : undefined}
        userOptions={userOptions}
        onSelectUnit={setSelected}
        onClose={() => setSelected(null)}
        onChanged={invalidate}
      />

      {form !== null && (
        <UnitFormDialog
          unit={form}
          units={allUnits}
          userOptions={userOptions}
          onClose={() => setForm(null)}
          onDone={async () => {
            await invalidate();
            if ('parentId' in form && form.parentId) {
              const parent = allUnits.find((unit) => unit.id === form.parentId);
              if (parent) setSelected(parent);
            }
          }}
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
                void invalidate();
              },
              onError: (err) => toast.error(getErrorMessage(err)),
            },
          );
        }}
      />
    </section>
  );
}

/** School personnel are memberships, not login accounts or permission grants. */
function SchoolPersonnelEditor({
  units,
  userOptions,
  onClose,
  onDone,
  onManageUnits,
}: {
  units: Unit[];
  userOptions: { id: string; label: string }[];
  onClose: () => void;
  onDone: () => Promise<void>;
  onManageUnits?: () => void;
}) {
  const [form, setForm] = useState<{ unit: Unit; member: Member | 'new' } | null>(null);
  const [removing, setRemoving] = useState<{ unit: Unit; member: Member } | null>(null);
  const [drafts, setDrafts] = useState<PersonnelDrafts>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const remove = useRemoveMember();
  const sections = schoolPersonnelGroups(units);
  const changes = changedPersonnel(sections.flatMap((s) => s.units), drafts);

  const save = async () => {
    setSaving(true);
    const failed: Record<string, string> = {};
    const saved = new Set<string>();
    for (const change of changes) {
      try {
        await updateMember(change.unitId, change.memberId, change.data, {
          headers: ifMatchHeader('org_unit_members', change.memberId, change.version),
        });
        saved.add(change.memberId);
      } catch (error) {
        failed[change.memberId] = getErrorMessage(error);
      }
    }
    // Có version mới rồi mới bỏ nháp và mở khóa, để lần lưu kế tiếp không báo trùng oan.
    await onDone();
    setErrors(failed);
    setDrafts((all) => Object.fromEntries(Object.entries(all).filter(([id]) => !saved.has(id))));
    setSaving(false);
    if (Object.keys(failed).length) {
      toast.error(`${Object.keys(failed).length} dòng chưa lưu được`);
      return;
    }
    toast.success('Đã lưu');
    onClose();
  };

  if (form) {
    return (
      <MemberFormDialog
        unit={form.unit}
        member={form.member}
        userOptions={userOptions}
        onClose={() => setForm(null)}
        onDone={onDone}
      />
    );
  }

  if (removing) {
    return (
      <ConfirmDialog
        open
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Gỡ ${removing.member.user_name || 'thành viên'} khỏi ${removing.unit.name}?`}
        description="Chỉ gỡ phân công ở đơn vị này, không xoá tài khoản hay thay đổi quyền truy cập."
        confirmLabel="Gỡ thành viên"
        tone="destructive"
        pending={remove.isPending}
        onConfirm={() =>
          remove.mutate(
            { id: removing.unit.id, mid: removing.member.id },
            {
              onSuccess: () => {
                toast.success('Đã gỡ thành viên');
                void onDone();
                setRemoving(null);
              },
              onError: (error) => toast.error(getErrorMessage(error)),
            },
          )
        }
      />
    );
  }

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      pending={saving}
      title="Cập nhật nhân sự chủ chốt"
      description="Chức vụ · Họ tên · Phụ trách. Ghi theo quyết định bổ nhiệm, phân công của nhà trường."
    >
      <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1">
        {sections.map(({ title, units: group }) => (
          <section key={title} className="space-y-2">
            <h3 className="text-sm font-semibold">{title}</h3>
            {!group.length && (
              <p className="text-sm text-muted-foreground">Chưa có đơn vị tương ứng.</p>
            )}
            {group.map((unit) => {
              const members = (unit.members ?? []).filter((member) => member.is_active);
              return (
                <div key={unit.id} className="space-y-2 rounded-md border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-sm">{unit.name}</strong>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!userOptions.length}
                      onClick={() => setForm({ unit, member: 'new' })}
                    >
                      <UserPlus className="h-4 w-4" /> Thêm thành viên
                    </Button>
                  </div>
                  {!members.length && (
                    <p className="text-sm text-muted-foreground">Chưa có nhân sự được phân công.</p>
                  )}
                  {members.map((member) => {
                    const draft = drafts[member.id] ?? {
                      title: member.title ?? '', domain: member.domain ?? '', version: member.version,
                    };
                    const change = (patch: Partial<typeof draft>) =>
                      setDrafts((all) => ({ ...all, [member.id]: { ...draft, ...patch } }));
                    return (
                    <div key={member.id} className="border-t pt-2">
                      <div className="grid grid-cols-[1fr_1fr_1fr_auto] items-center gap-2">
                        <Input aria-label="Chức vụ" value={draft.title} onChange={(e) => change({ title: e.target.value })} />
                        <Input aria-label="Họ tên" value={member.user_name || 'Chưa cập nhật họ tên'} readOnly />
                        <Input aria-label="Phụ trách" placeholder="Phụ trách" value={draft.domain} onChange={(e) => change({ domain: e.target.value })} />
                        <div className="flex shrink-0">
                        <Button type="button" variant="ghost" size="sm" onClick={() => setForm({ unit, member })}>
                          Sửa
                        </Button>
                        <Button type="button" variant="ghost" size="sm" onClick={() => setRemoving({ unit, member })}>
                          Gỡ
                        </Button>
                        </div>
                      </div>
                      {errors[member.id] && (
                        <p role="alert" className="mt-1 text-xs text-destructive">{errors[member.id]}</p>
                      )}
                    </div>
                    );
                  })}
                </div>
              );
            })}
          </section>
        ))}
        {!userOptions.length && (
          <p className="text-sm text-muted-foreground">
            Chưa tải được danh sách tài khoản để thêm thành viên.
          </p>
        )}
      </div>
      <div className="ops-dialog-actions mt-4">
        {onManageUnits && (
          <Button type="button" variant="outline" onClick={onManageUnits}>Quản lý đơn vị</Button>
        )}
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Huỷ</Button>
        <Button type="button" onClick={save} disabled={!changes.length} loading={saving}>Lưu</Button>
      </div>
    </FormDialog>
  );
}

// ---------------- detail drawer + members ----------------

function UnitDrawer({
  unit,
  units,
  userOptions,
  canManagePersonnel,
  onAddChild,
  onEditUnit,
  onSelectUnit,
  onClose,
  onChanged,
}: {
  unit: Unit | null;
  units: Unit[];
  userOptions: { id: string; label: string }[];
  canManagePersonnel: boolean;
  onAddChild?: (unit: Unit) => void;
  onEditUnit?: (unit: Unit) => void;
  onSelectUnit: (unit: Unit) => void;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [memberForm, setMemberForm] = useState<Member | 'new' | null>(null);
  const [removing, setRemoving] = useState<Member | null>(null);
  const [raciSaving, setRaciSaving] = useState(false);
  const changeRaci = async (member: Member, raci: string) => {
    if (raciSaving) return;
    setRaciSaving(true);
    try {
      await updateMember(member.org_unit_id, member.id, {
        user_id: member.user_id, title: member.title, raci, domain: member.domain,
      }, { headers: ifMatchHeader('org_unit_members', member.id, member.version) });
      // Chờ danh sách mới về rồi mới mở khóa: lần đổi kế tiếp phải mang version mới.
      await onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setRaciSaving(false);
    }
  };
  const removeMember = useRemoveMember();
  const parent = unit?.parent_id ? units.find((u) => u.id === unit.parent_id) : undefined;
  const children = unit
    ? units.filter((item) => item.parent_id === unit.id && item.id !== unit.id)
      .sort((a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name, 'vi'))
    : [];

  return (
    <Drawer
      open={!!unit}
      onOpenChange={(o) => !o && onClose()}
      title={unit?.name ?? ''}
      description="Thông tin đơn vị, nhân sự phụ trách và phân công trách nhiệm."
    >
      {unit && (
        <div className="space-y-5">
          {(onAddChild || onEditUnit) && (
            <div className="flex flex-wrap gap-2">
              {onAddChild && (
                <Button size="sm" onClick={() => onAddChild(unit)}>
                  <Plus className="h-4 w-4" /> Thêm cấp dưới
                </Button>
              )}
              {onEditUnit && (
                <Button size="sm" variant="outline" onClick={() => onEditUnit(unit)}>
                  <Pencil className="h-4 w-4" /> Sửa hoặc đổi cấp trên
                </Button>
              )}
            </div>
          )}
          <div>
            <DetailRow label="Mã đơn vị">{unit.code}</DetailRow>
            <DetailRow label="Loại">{ORG_KIND_LABELS[unit.kind] ?? unit.kind}</DetailRow>
            <DetailRow label="Trực thuộc">
              {parent ? (
                <Button type="button" size="sm" variant="ghost" onClick={() => onSelectUnit(parent)}>
                  {parent.name}
                </Button>
              ) : '—'}
            </DetailRow>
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
            <h3 className="mb-2 font-semibold">Đơn vị cấp dưới ({children.length})</h3>
            {children.length === 0 ? (
              <p className="text-sm text-muted-foreground">Chưa có đơn vị cấp dưới.</p>
            ) : (
              <ul className="space-y-1">
                {children.map((child) => (
                  <li key={child.id}>
                    <Button
                      type="button" size="sm" variant="outline"
                      className="h-auto w-full justify-start whitespace-normal px-3 py-2 text-left"
                      onClick={() => onSelectUnit(child)}
                    >
                      {child.name}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-semibold">Nhân sự và phân công</h3>
              {canManagePersonnel && (
                <Button size="sm" variant="outline" onClick={() => setMemberForm('new')}>
                  <UserPlus className="h-4 w-4" /> Thêm thành viên
                </Button>
              )}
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
                    <th className="py-1.5 pr-2">Phân công</th>
                    <th className="py-1.5 pr-2">Phạm vi nhiệm vụ</th>
                    <th className="py-1.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {unit.members.map((m) => (
                    <tr key={m.id} className="border-b last:border-0">
                      <td className="py-1.5 pr-2">
                        {m.user_name || m.user_id}
                      </td>
                      <td className="py-1.5 pr-2">{m.title || '—'}</td>
                      <td className="py-1.5 pr-2">
                        {!canManagePersonnel ? (
                          <StatusBadge label={RACI_SHORT[m.raci] ?? '—'} tone="muted" />
                        ) : (
                          <Select
                            value={m.raci}
                            className="h-8 w-40"
                            aria-label={`Phân công ${m.user_name ?? m.user_id}`}
                            onChange={(e) => void changeRaci(m, e.target.value)}
                          >
                            {Object.entries(RACI_LABELS).map(([v, l]) => (
                              <option key={v} value={v}>
                                {l}
                              </option>
                            ))}
                          </Select>
                        )}
                      </td>
                      <td className="py-1.5 pr-2 text-xs">{m.domain || '—'}</td>
                      <td className="py-1.5 text-right">
                        {canManagePersonnel && (
                          <>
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
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <HistoryDisclosure
            key={unit.id}
            entityType="org_units"
            entityId={unit.id}
            version={`${unit.version}:${(unit.members ?? []).map((member) => `${member.id}:${member.version}`).join('|')}`}
          />
        </div>
      )}

      {unit && canManagePersonnel && memberForm !== null && (
        <MemberFormDialog
          unit={unit}
          member={memberForm}
          userOptions={userOptions}
          onClose={() => setMemberForm(null)}
          onDone={onChanged}
        />
      )}

      {unit && canManagePersonnel && (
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
                  void onChanged();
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
  unit: UnitFormTarget;
  units: Unit[];
  userOptions: { id: string; label: string }[];
  onClose: () => void;
  onDone: () => Promise<void>;
}) {
  const editing = 'id' in unit ? unit : null;
  const isNew = !editing;
  const initialParent = 'parentId' in unit ? units.find((item) => item.id === unit.parentId) : undefined;
  const excluded = editing ? orgSubtreeIds(units, editing.id) : new Set<string>();
  const parents = buildTree(units).filter(({ unit: candidate }) => !excluded.has(candidate.id));
  const [f, setF] = useState({
    code: editing?.code ?? '',
    name: editing?.name ?? '',
    kind: editing?.kind ?? 'DEPARTMENT',
    parent_id: ('parentId' in unit ? unit.parentId : editing?.parent_id) ?? '',
    leader_user_id: editing?.leader_user_id ?? '',
    mission: editing?.mission ?? '',
    display_order: editing?.display_order ?? 0,
    is_active: editing?.is_active ?? true,
  });
  const create = useCreateOrgUnit({ mutation: { onSuccess: onDone } });
  const ifMatch = useIfMatchHeader('org_units', editing?.id, editing?.version, onClose);
  // Chờ danh sách mới về rồi mới nhả nút: thao tác kế tiếp phải mang version mới.
  const update = useUpdateOrgUnit({ mutation: { onSuccess: onDone }, request: { headers: ifMatch.header } });
  const pending = create.isPending || update.isPending;

  const submit = () => {
    if (!f.name.trim() || pending || (f.parent_id && excluded.has(f.parent_id))) return;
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
      title={initialParent ? 'Thêm đơn vị cấp dưới' : isNew ? 'Thêm đơn vị tổ chức' : `Sửa đơn vị ${editing?.name ?? ''}`}
      description={initialParent ? `Cấp trên đã chọn: ${initialParent.name}. Có thể đổi ở mục Trực thuộc đơn vị.` : 'Đổi mục Trực thuộc đơn vị để chuyển đơn vị và toàn bộ cấp dưới sang nhánh khác.'}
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
            {parents.map(({ unit: parent, depth }) => (
              <option key={parent.id} value={parent.id}>
                {'— '.repeat(depth)}{parent.name}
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
        <Button onClick={submit} disabled={!f.name.trim() || (!isNew && !f.code.trim()) || excluded.has(f.parent_id)} loading={pending}>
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
  onDone: () => Promise<void>;
}) {
  const isNew = member === 'new';
  const editing = isNew ? null : member;
  const [f, setF] = useState({
    user_id: editing?.user_id ?? '',
    title: editing?.title ?? '',
    raci: editing?.raci ?? '',
    domain: editing?.domain ?? '',
  });
  const add = useAddMember({ mutation: { onSuccess: onDone } });
  const ifMatch = useIfMatchHeader('org_unit_members', editing?.id, editing?.version, onClose);
  const update = useUpdateMember({ mutation: { onSuccess: onDone }, request: { headers: ifMatch.header } });
  const pending = add.isPending || update.isPending;
  const assigned = new Set((unit.members ?? []).map((person) => person.user_id));
  const candidates = isNew ? userOptions.filter(({ id }) => !assigned.has(id)) : userOptions;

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
      description="Bảng phân công trách nhiệm không thay đổi quyền truy cập. Mỗi đơn vị có một người chịu trách nhiệm cuối cùng."
    >
      <div className="space-y-4">
        <Field label="Người dùng" required>
          <Select
            value={f.user_id}
            disabled={!isNew}
            onChange={(e) => setF({ ...f, user_id: e.target.value })}
          >
            <option value="">-- Chọn người dùng --</option>
            {editing && !candidates.some(({ id }) => id === editing.user_id) && (
              <option value={editing.user_id}>{editing.user_name || 'Thành viên hiện tại'}</option>
            )}
            {candidates.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        {isNew && !candidates.length && (
          <p className="text-sm text-muted-foreground">Không còn tài khoản khả dụng trong danh sách.</p>
        )}
        <Field label="Chức danh">
          <Input
            value={f.title ?? ''}
            onChange={(e) => setF({ ...f, title: e.target.value })}
            placeholder="VD: Trưởng phòng, Chủ tịch"
          />
        </Field>
        <Field label="Phân công">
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
