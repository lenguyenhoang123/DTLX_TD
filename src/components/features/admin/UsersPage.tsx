import { useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, KeyRound, Lock, LockOpen, Pencil, Plus, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Checkbox, Switch, Dropdown } from '@/components/ui/premium-controls';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { Can } from '@/auth/PermissionGuard';
import {
  useActiveRoles,
  useAssignableRoles,
  useIsCampusCapable,
  useOrgMetaData,
} from '@/auth/org-meta';
import { KNOWN_PERMISSIONS, PERMISSION_LABELS, ROLE_LABELS, ROLE_PERMISSIONS, linkedEntityCollection } from '@/auth/permissions';
import { useServerList } from '@/hooks/use-server-list';
import { applyServerValidation } from '@/lib/api-validation';
import { toApiError } from '@/lib/api-error';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import {
  useCreateUser,
  useDeleteUser,
  useListUsers,
  useGetUser,
  useResetUserPassword,
  useUpdateUser,
} from '@/api/endpoints/users/users';
import { useListInvestors } from '@/api/endpoints/investors/investors';
import { useListInstructors } from '@/api/endpoints/instructors/instructors';
import { useListStudents } from '@/api/endpoints/students/students';
import { useListAdmissionCampuses } from '@/api/endpoints/admissions/admissions';
import { UserRole, type User, type UserCreateRequest, type UserUpdateRequest } from '@/api/models';
import { DetailRow, StatusBadge } from './common';
import { fmtDateTime } from './format';
import RolePermissionsPanel from './RolePermissionsPanel';
import UserPermissionsPanel from './UserPermissionsPanel';

const ROLE_VALUES = Object.values(UserRole);

/** Roles gắn entity (data scope) — suy ra từ catalog `scope` của
 * /meta/organization qua linkedEntityCollection; không còn list cứng. */

// Nhãn hiển thị theo module prefix (i18n — không phải authorization).
// Nhóm render derive từ permCatalog: prefix mới từ BE tự xuất hiện
// với label = prefix, không cần sửa list này.
const PERM_GROUP_LABELS: Record<string, string> = {
  user: 'Tài khoản',
  setting: 'Cài đặt',
  audit: 'Nhật ký',
  rbac: 'Phân quyền',
  org: 'Tổ chức',
  legal: 'Pháp lý',
  admission: 'Tuyển sinh',
  investor: 'Nhà đầu tư',
  vehicle: 'Xe tập lái',
  instructor: 'Giáo viên',
  course: 'Khoá học',
  quota: 'Phân bổ lưu lượng',
  student: 'Học viên',
  enrollment: 'Ghi danh',
  schedule: 'Lịch đào tạo',
  yard: 'Tập sân sát hạch',
  exam: 'Sát hạch',
  submission: 'Phiếu nộp hồ sơ',
  finance: 'Tài chính',
  document: 'Tài liệu',
  report: 'Báo cáo',
  alert: 'Cảnh báo',
  quality: 'Chất lượng',
  dashboard: 'Bảng tổng quan',
  data: 'Nhập / xuất dữ liệu',
  resolution: 'Nghị quyết',
  task: 'Công việc',
  // A03 §9 (HDSD hình 5 tr.11): quyền mở rộng riêng của OWNER —
  // quản lý độc lập, chỉ có hiệu lực trên tài khoản role OWNER.
  owner: 'Chủ sở hữu — quyền mở rộng',
  // CN-B05 (V5.6): quyền mở rộng Hội đồng trường — chỉ có hiệu lực
  // trên tài khoản BOARD_CHAIRMAN / BOARD_MEMBER.
  board: 'Hội đồng trường — quyền mở rộng',
};

const formSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, 'Tên đăng nhập tối thiểu 3 ký tự')
      .max(100, 'Tối đa 100 ký tự')
      .or(z.literal('')),
    password: z.string().min(8, 'Mật khẩu tối thiểu 8 ký tự').or(z.literal('')),
    full_name: z.string().trim().min(1, 'Vui lòng nhập họ tên').max(150),
    phone: z.string().max(20, 'Tối đa 20 ký tự').nullable().optional(),
    role: z.enum(ROLE_VALUES as [UserRole, ...UserRole[]]),
    linked_entity_id: z.string().nullable().optional(),
    campus_code: z.string().nullable().optional(),
    extra_permissions: z.array(z.string()),
    is_active: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (linkedEntityCollection(v.role) && !v.linked_entity_id) {
      ctx.addIssue({
        code: 'custom',
        path: ['linked_entity_id'],
        message: 'Vai trò này bắt buộc chọn hồ sơ liên kết',
      });
    }
  });

type UserFormValues = z.infer<typeof formSchema>;

/** Picker for the linked entity — loads the matching resource list;
 * falls back to a UUID input when the caller cannot read it (e.g.
 * SYSTEM_ADMIN lacks student:read). */
function LinkedEntityField({
  scope,
  value,
  onChange,
  error,
}: {
  scope: 'investors' | 'instructors' | 'students';
  value?: string | null;
  onChange: (v: string | null) => void;
  error?: string;
}) {
  const investors = useListInvestors(
    { per_page: 100 },
    { query: { enabled: scope === 'investors' } },
  );
  const instructors = useListInstructors(
    { per_page: 100 },
    { query: { enabled: scope === 'instructors' } },
  );
  const students = useListStudents({ per_page: 100 }, { query: { enabled: scope === 'students' } });
  const active =
    scope === 'investors' ? investors : scope === 'instructors' ? instructors : students;
  const options = useMemo(() => {
    const rows = active.data?.data ?? [];
    return rows
      .map((r) => ({
        id: r.id ?? '',
        label: [r.code, r.full_name].filter(Boolean).join(' — ') || r.id || '',
      }))
      .filter((o) => o.id);
  }, [active.data]);

  const label =
    scope === 'investors'
      ? 'Hồ sơ nhà đầu tư'
      : scope === 'instructors'
        ? 'Hồ sơ giáo viên'
        : 'Hồ sơ học viên';

  if (active.isError) {
    return (
      <Field
        label={label}
        required
        error={error}
        hint="Không tải được danh sách chọn — nhập trực tiếp mã định danh hồ sơ."
      >
        <Input
          value={value ?? ''}
          placeholder="xxxxxxxx-xxxx-..."
          onChange={(e) => onChange(e.target.value || null)}
        />
      </Field>
    );
  }
  return (
    <Field label={label} required error={error}>
      <Select
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value || null)}
        disabled={active.isPending}
      >
        <option value="">{active.isPending ? 'Đang tải danh sách...' : '-- Chọn hồ sơ --'}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </Select>
    </Field>
  );
}

function UserFormDialog({ user, onClose }: { user: User | null | 'new'; onClose: () => void }) {
  const isNew = user === 'new';
  const editing = isNew ? null : user;
  const me = useAuthStore((s) => s.user);
  const isSelf = !!editing?.id && editing.id === me?.id;
  const create = useCreateUser();
  const update = useUpdateUser();
  const pending = create.isPending || update.isPending;

  const {
    register,
    handleSubmit,
    setError,
    watch,
    setValue,
    formState: { errors },
  } = useForm<UserFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      username: editing?.username ?? '',
      password: '',
      full_name: editing?.full_name ?? '',
      phone: editing?.phone ?? '',
      role: editing?.role ?? UserRole.ADMIN_STAFF,
      linked_entity_id: editing?.linked_entity_id ?? null,
      campus_code: editing?.campus_code ?? null,
      extra_permissions: editing?.extra_permissions ?? [],
      is_active: editing?.is_active ?? true,
    },
  });
  const role = watch('role');
  const extra = watch('extra_permissions');
  // Quyền vai trò cấp sẵn — hiển thị tích + disabled để admin thấy
  // đúng quyền hiệu lực thay vì checkbox trắng gây hiểu nhầm.
  const rolePerms = useMemo(
    () => new Set<string>(ROLE_PERMISSIONS[role] ?? []),
    [role],
  );
  const scope = linkedEntityCollection(role) as
    | 'investors'
    | 'instructors'
    | 'students'
    | '';
  // V5.1: danh sách role gán được lấy từ BE /meta/organization —
  // OWNER không hiển thị trong SCHOOL_ATTACHED; khi sửa user có
  // role ngoài danh sách assignable (ví dụ OWNER cũ), giữ option
  // đó để không mất giá trị hiện tại.
  const assignableRoles = useAssignableRoles();
  const roleOptions = useMemo(() => {
    const opts = [...assignableRoles];
    if (editing?.role && !opts.includes(editing.role)) opts.push(editing.role);
    return opts;
  }, [assignableRoles, editing?.role]);
  const assignableRoleSet = useMemo(() => new Set(assignableRoles), [assignableRoles]);
  const campusCapable = useIsCampusCapable(role);
  // Catalog quyền từ BE (/meta/organization — admin có field
  // permissions); mirror KNOWN_PERMISSIONS chỉ là fallback.
  const metaPerms = useOrgMetaData()?.permissions;
  const permCatalog = useMemo(
    () => metaPerms?.length ? [...metaPerms] : [...KNOWN_PERMISSIONS],
    [metaPerms],
  );
  // Quyền cũ đã ngừng dùng: tài khoản đang giữ vẫn phải thấy để gỡ, nhưng
  // không cấp mới được (không nằm trong danh mục quyền hiện hành).
  const legacyCodes = useMemo(
    () => extra.filter((code) => !permCatalog.includes(code)),
    [extra, permCatalog],
  );
  const campuses = useListAdmissionCampuses(undefined, {
    query: { enabled: campusCapable, staleTime: 5 * 60_000 },
  });

  const onSubmit = handleSubmit((values) => {
    if (pending) return;
    const onError = (err: unknown) => {
      const apiErr = toApiError(err);
      if (apiErr.code === 'CONFLICT') {
        setError('username', { type: 'server', message: 'Tên đăng nhập đã tồn tại.' });
        return;
      }
      const mapped = applyServerValidation(err, setError, {
        linked_entityid: 'linked_entity_id',
      });
      if (!mapped) setError('root', { type: 'server', message: getErrorMessage(err) });
    };
    if (isNew) {
      const data: UserCreateRequest = {
        username: values.username,
        password: values.password,
        full_name: values.full_name,
        role: values.role,
        ...(values.phone ? { phone: values.phone } : {}),
        ...(scope ? { linked_entity_id: values.linked_entity_id } : {}),
        ...(campusCapable && values.campus_code
          ? { campus_code: values.campus_code }
          : {}),
        ...(values.extra_permissions.length ? { extra_permissions: values.extra_permissions } : {}),
      };
      create.mutate(
        { data },
        {
          onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['/api/v1/users'] });
            toast.success(`Đã tạo tài khoản ${values.username}`);
            onClose();
          },
          onError,
        },
      );
    } else if (editing?.id) {
      const roleChanged = values.role !== editing.role;
      const previousExtras = editing.extra_permissions ?? [];
      const extrasChanged = values.extra_permissions.length !== previousExtras.length ||
        values.extra_permissions.some((code) => !previousExtras.includes(code));
      const linked = scope ? values.linked_entity_id : null;
      const campus = campusCapable ? values.campus_code : null;
      const data: UserUpdateRequest = {
        full_name: values.full_name,
        phone: values.phone || null,
        // [A03 §10] Self-edit: bỏ role/extra_permissions khỏi payload —
        // BE từ chối 403 khi tự thay đổi quyền của chính mình.
        ...(isSelf
          ? {}
          : {
              ...(roleChanged ? { role: values.role } : {}),
              ...(roleChanged || linked !== (editing.linked_entity_id ?? null) ? { linked_entity_id: linked } : {}),
              ...(roleChanged || campus !== (editing.campus_code ?? null) ? { campus_code: campus } : {}),
              ...(extrasChanged ? { extra_permissions: values.extra_permissions } : {}),
            }),
        is_active: values.is_active,
      };
      update.mutate(
        { id: editing.id, data },
        {
          onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['/api/v1/users'] });
            toast.success('Đã cập nhật tài khoản');
            onClose();
          },
          onError,
        },
      );
    }
  });

  return (
    <FormDialog
      open={user !== null}
      onOpenChange={(open) => !open && onClose()}
      pending={pending}
      title={isNew ? 'Tạo tài khoản' : `Sửa tài khoản ${editing?.username ?? ''}`}
      description={
        isNew
          ? 'Tài khoản mới bắt buộc đổi mật khẩu ở lần đăng nhập đầu tiên.'
          : 'Cập nhật vai trò, hồ sơ liên kết và quyền mở rộng.'
      }
    >
      <form onSubmit={onSubmit} className="ops-dialog-form space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tên đăng nhập" required={isNew} error={errors.username?.message}>
            <Input
              autoComplete="off"
              disabled={!isNew}
              placeholder="vd: e2e_admin"
              {...register('username')}
            />
          </Field>
          {isNew && (
            <Field
              label="Mật khẩu ban đầu"
              error={errors.password?.message}
              hint="Để trống để dùng mật khẩu mặc định — người dùng bắt buộc đổi lần đăng nhập đầu."
            >
              <Input type="password" autoComplete="new-password" {...register('password')} />
            </Field>
          )}
          <Field label="Họ tên" required error={errors.full_name?.message}>
            <Input {...register('full_name')} />
          </Field>
          <Field label="Điện thoại" error={errors.phone?.message}>
            <Input {...register('phone')} />
          </Field>
          <Field label="Vai trò" required error={errors.role?.message}>
            <Select
              value={role}
              disabled={isSelf}
              onChange={(e) => {
                const next = e.target.value as UserRole;
                setValue('role', next);
                if (!linkedEntityCollection(next)) setValue('linked_entity_id', null);
                setValue('campus_code', null);
              }}
            >
              {roleOptions.map((r) => (
                <option key={r} value={r} disabled={!assignableRoleSet.has(r)}>
                  {ROLE_LABELS[r] ?? 'Vai trò cũ đã ngừng dùng'}
                </option>
              ))}
            </Select>
          </Field>
          {campusCapable && (
            <Field
              label="Cơ sở phân công"
              error={errors.campus_code?.message}
            >
              <Select
                value={watch('campus_code') ?? ''}
                disabled={isSelf}
                onChange={(e) =>
                  setValue('campus_code', e.target.value || null)
                }
              >
                <option value="">Chưa phân cơ sở</option>
                {(campuses.data?.data ?? [])
                  .filter((cp) => cp.is_active)
                  .map((cp) => (
                    <option key={cp.code} value={cp.code}>
                      {cp.short_name} — {cp.name}
                    </option>
                  ))}
              </Select>
            </Field>
          )}
          {scope && (
            <LinkedEntityField
              scope={scope}
              value={watch('linked_entity_id')}
              onChange={(v) => setValue('linked_entity_id', v)}
              error={errors.linked_entity_id?.message}
            />
          )}
        </div>

        <fieldset className="rounded-md border p-3" disabled={isSelf}>
          <legend className="px-1 text-sm font-medium">Quyền mở rộng</legend>
          <p className="mb-2 text-xs text-muted-foreground">
            {isSelf
              ? 'Không thể tự thay đổi vai trò/quyền của chính mình — cần tài khoản quản trị khác.'
              : 'Quyền đã tích mờ thuộc vai trò (không sửa tại đây — thu hẹp qua phân quyền vai trò); ô còn lại là quyền mở rộng cho riêng tài khoản.'}
          </p>
          <div className="grid max-h-56 gap-x-4 overflow-y-auto sm:grid-cols-2">
            {[...new Set(permCatalog.map((c) => c.split(':')[0]))]
              .sort((a, b) => {
                const order = Object.keys(PERM_GROUP_LABELS);
                const ia = order.indexOf(a), ib = order.indexOf(b);
                return (ia < 0 ? order.length : ia) -
                  (ib < 0 ? order.length : ib);
              })
              .map((prefix) => {
                const label = PERM_GROUP_LABELS[prefix] ?? 'Nhóm quyền khác';
              // owner:* chỉ có hiệu lực trên tài khoản OWNER (scope
              // AggregateOnly) — ẩn khỏi các vai trò khác để tránh
              // cấp quyền không tác dụng.
              if (prefix === 'owner' && role !== UserRole.OWNER) return null;
              if (
                prefix === 'board' &&
                role !== UserRole.BOARD_CHAIRMAN &&
                role !== UserRole.BOARD_MEMBER
              )
                return null;
              const codes = permCatalog.filter((c) => c.startsWith(prefix + ':'));
              if (!codes.length) return null;
              return (
                <div key={prefix} className="mb-3">
                  <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{label}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                    {codes.map((code) => {
                      const inRole = rolePerms.has(code);
                      return (
                        <Checkbox
                          key={code}
                          label={
                            (PERMISSION_LABELS[code] ?? code) +
                            (inRole ? ' (vai trò)' : '')
                          }
                          checked={inRole || extra.includes(code)}
                          disabled={inRole}
                          onChange={(e) =>
                            setValue(
                              'extra_permissions',
                              e.target.checked
                                ? [...extra, code]
                                : extra.filter((c) => c !== code),
                            )
                          }
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          {legacyCodes.length > 0 && (
            <div className="mt-3 rounded-md border border-dashed p-2">
              <p className="mb-1.5 text-xs font-semibold text-muted-foreground">
                Quyền cũ đã ngừng dùng
              </p>
              <p className="mb-2 text-xs text-muted-foreground">
                Chỉ hiện trên tài khoản đang có. Bỏ tích để gỡ; không cấp mới được.
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                {legacyCodes.map((code, index) => (
                    <Checkbox
                      key={code}
                      label={PERMISSION_LABELS[code] ?? `Quyền cũ ${index + 1}`}
                      checked
                      onChange={() =>
                        setValue(
                          'extra_permissions',
                          extra.filter((c) => c !== code),
                        )
                      }
                    />
                ))}
              </div>
            </div>
          )}
        </fieldset>

        {!isNew && (
          <Switch
            label="Tài khoản đang hoạt động (bỏ chọn = vô hiệu hoá, thu hồi phiên đăng nhập)"
            {...register('is_active')}
          />
        )}

        {errors.root?.message && (
          <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm text-destructive">
            {errors.root.message}
          </p>
        )}
        <div className="ops-dialog-actions">
          <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
            Huỷ
          </Button>
          <Button type="submit" loading={pending}>
            {pending ? 'Đang lưu...' : isNew ? 'Tạo tài khoản' : 'Lưu thay đổi'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}

/**
 * Đặt lại mật khẩu — POST /users/{id}/reset-password (user:manage).
 * Bỏ trống new_password → BE reset về mật khẩu mặc định của hệ
 * thống; phiên đăng nhập hiện tại của tài khoản bị thu hồi.
 */
function ResetPasswordDialog({ user, onClose }: { user: User; onClose: () => void }) {
  const reset = useResetUserPassword();

  const submit = () => {
    if (!user.id || reset.isPending) return;
    reset.mutate(
      { id: user.id, data: {} },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: ['/api/v1/users'] });
          toast.success(`Đã đặt lại mật khẩu của ${user.username} về mật khẩu mặc định.`);
          onClose();
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      pending={reset.isPending}
      title={`Đặt lại mật khẩu — ${user.username ?? ''}`}
      description="Mật khẩu sẽ được đưa về mật khẩu mặc định của hệ thống; phiên đăng nhập hiện tại của tài khoản bị thu hồi."
    >
      <div className="space-y-4">
        <div className="rounded-md border border-warning/30 bg-warning-soft p-3 text-xs text-warning">
          Xác nhận: tôi hiểu tài khoản này sẽ bị đăng xuất khỏi các phiên hiện tại và đăng nhập lại
          bằng mật khẩu mặc định.
        </div>
        <div className="ops-dialog-actions">
          <Button type="button" variant="outline" onClick={onClose} disabled={reset.isPending}>
            Huỷ
          </Button>
          <Button variant="warning" onClick={submit} loading={reset.isPending} disabled={reset.isPending}>
            {reset.isPending ? 'Đang đặt lại...' : 'Đặt lại về mặc định'}
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}

export default function UsersPage() {
  // V5.5 CN-I02 + Phase 3 — 3 tab: Tài khoản | Phân quyền theo vai
  // trò | Phân quyền theo tài khoản (hai tab sau yêu cầu rbac:read).
  const [tab, setTab] = useState<'accounts' | 'permissions' | 'userPermissions'>('accounts');
  // V5.1: filter role theo active_roles của org model (BE meta).
  const activeRoles = useActiveRoles();
  const list = useServerList<{ role?: UserRole; is_active?: boolean }>({
    perPage: 10,
    sort: 'username',
  });
  const query = useListUsers(list.params);
  const [formUser, setFormUser] = useState<User | 'new' | null>(null);
  const [viewing, setViewing] = useState<User | null>(null);
  const userDetail = useGetUser(viewing?.id ?? '', { query: { enabled: !!viewing?.id } });
  const detailUser = userDetail.data?.data;
  const [deleting, setDeleting] = useState<User | null>(null);
  const [toggling, setToggling] = useState<User | null>(null);
  const [resetting, setResetting] = useState<User | null>(null);
  const me = useAuthStore((s) => s.user);
  const del = useDeleteUser();
  const update = useUpdateUser();

  const columns: ServerColumn<User>[] = [
    {
      id: 'username',
      header: 'Tên đăng nhập',
      sortKey: 'username',
      cell: (u) => <span className="font-semibold text-slate-800">{u.username}</span>,
    },
    { id: 'full_name', header: 'Họ tên', sortKey: 'full_name', cell: (u) => u.full_name || '—' },
    {
      id: 'role',
      header: 'Vai trò',
      sortKey: 'role',
      cell: (u) => (u.role ? ROLE_LABELS[u.role] : '—'),
    },
    {
      id: 'linked',
      header: 'Gắn với',
      cell: (u) => u.linked_entity_name || '—',
    },
    {
      id: 'extra',
      header: 'Quyền thêm',
      cell: (u) => (
        <span className="text-xs">
          {(u.extra_permissions ?? []).map((p) => PERMISSION_LABELS[p] ?? 'Quyền khác').join('; ') || '—'}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Trạng thái',
      cell: (u) =>
        !u.is_active ? (
          <StatusBadge label="Đã khoá" tone="bad" />
        ) : u.must_change_pwd ? (
          <StatusBadge label="Chưa đổi mật khẩu tạm" tone="warn" />
        ) : (
          <StatusBadge label="Hoạt động" tone="good" />
        ),
    },
    {
      id: 'last_login',
      header: 'Đăng nhập cuối',
      cell: (u) => fmtDateTime(u.last_login_at),
    },
    {
      id: 'actions',
      header: 'Thao tác',
      cell: (u) => {
        const self = u.id === me?.id;
        return (
          <div className="ui-row-actions">
            <Button
              variant="ghost"
              className="ops-row-action"
              title="Chi tiết"
              aria-label="Chi tiết"
              onClick={() => setViewing(u)}
            >
              <Eye className="h-4 w-4" />
            </Button>
            <Can permission="user:manage">
              <Button
                variant="ghost"
                className="ops-row-action"
                title="Chỉnh sửa"
                aria-label="Chỉnh sửa"
                onClick={() => setFormUser(u)}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Dropdown
                compact
                label={`Thao tác tài khoản ${u.username ?? ''}`}
                items={[
                  {
                    label: 'Đặt lại mật khẩu',
                    icon: <KeyRound size={16} />,
                    disabled: self || !u.is_active,
                    onSelect: () => setResetting(u),
                  },
                  {
                    label: u.is_active ? 'Khóa tài khoản' : 'Mở khóa tài khoản',
                    icon: u.is_active ? <Lock size={16} /> : <LockOpen size={16} />,
                    danger: u.is_active,
                    disabled: self,
                    onSelect: () => setToggling(u),
                  },
                  {
                    label: 'Xóa tài khoản',
                    icon: <Trash2 size={16} />,
                    danger: true,
                    disabled: self,
                    onSelect: () => setDeleting(u),
                  },
                ]}
              />
            </Can>
          </div>
        );
      },
    },
  ];

  return (
    <section>
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">Tài khoản và phân quyền</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Quản lý tài khoản đăng nhập, vai trò nghiệp vụ, phân quyền và phạm vi dữ liệu.
          </p>
        </div>
        {tab === 'accounts' && (
          <Can permission="user:manage">
            <Button onClick={() => setFormUser('new')}>
              <Plus className="h-4 w-4" />
              Tạo tài khoản
            </Button>
          </Can>
        )}
      </header>
      <div className="mb-4 flex gap-1 border-b" role="tablist" aria-label="Nhóm chức năng">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'accounts'}
          onClick={() => setTab('accounts')}
          className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${
            tab === 'accounts'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          Tài khoản
        </button>
        <Can permission="rbac:read">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'permissions'}
            onClick={() => setTab('permissions')}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${
              tab === 'permissions'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            Phân quyền theo vai trò
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'userPermissions'}
            onClick={() => setTab('userPermissions')}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${
              tab === 'userPermissions'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            Phân quyền theo tài khoản
          </button>
        </Can>
      </div>
      {tab === 'permissions' ? (
        <RolePermissionsPanel />
      ) : tab === 'userPermissions' ? (
        <UserPermissionsPanel />
      ) : (
      <>
      <ServerTable
        data={query.data?.data}
        meta={query.data?.meta}
        columns={columns}
        preferenceKey="accounts"
        onResetFilters={list.resetFilters}
        filterKey={JSON.stringify(list.filters)}
        contextActions={(u) => (
          <>
            <Button variant="outline" onClick={() => setViewing(u)}>
              <Eye size={16} />
              Xem chi tiết
            </Button>
            <Can permission="user:manage">
              <Button variant="outline" onClick={() => setFormUser(u)}>
                <Pencil size={16} />
                Chỉnh sửa
              </Button>
              <Button
                variant={u.is_active ? 'warning' : 'success'}
                disabled={u.id === me?.id}
                onClick={() => setToggling(u)}
              >
                {u.is_active ? 'Khóa tài khoản' : 'Mở khóa'}
              </Button>
            </Can>
          </>
        )}
        rowKey={(u) => u.id ?? u.username ?? ''}
        isPending={query.isPending}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        searchPlaceholder="Tìm theo tên đăng nhập, họ tên..."
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        onPage={list.setPage}
        perPage={list.perPage}
        onPerPage={list.setPageSize}
        toolbar={
          <>
            <Select
              value={list.filters.role ?? ''}
              onChange={(e) =>
                list.setFilter('role', (e.target.value || undefined) as UserRole | undefined)
              }
              aria-label="Lọc vai trò"
              className="w-52"
            >
              <option value="">Tất cả vai trò</option>
              {activeRoles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.is_active === undefined ? '' : String(list.filters.is_active)}
              onChange={(e) =>
                list.setFilter(
                  'is_active',
                  e.target.value === '' ? undefined : e.target.value === 'true',
                )
              }
              aria-label="Lọc trạng thái"
              className="w-40"
            >
              <option value="">Mọi trạng thái</option>
              <option value="true">Đang hoạt động</option>
              <option value="false">Đã khoá</option>
            </Select>
          </>
        }
      />

      {formUser !== null && <UserFormDialog user={formUser} onClose={() => setFormUser(null)} />}

      {resetting && <ResetPasswordDialog user={resetting} onClose={() => setResetting(null)} />}

      <FormDialog
        open={!!viewing}
        onOpenChange={(open) => !open && setViewing(null)}
        title={`Tài khoản ${viewing?.username ?? ''}`}
        description="Thông tin chi tiết tài khoản người dùng."
      >
        {viewing && userDetail.isPending && <p role="status" className="text-sm">Đang tải tài khoản...</p>}
        {viewing && userDetail.isError && <p role="alert" className="text-sm text-destructive">{getErrorMessage(userDetail.error)}</p>}
        {detailUser && (
          <div>
            <DetailRow label="Tên đăng nhập">{detailUser.username}</DetailRow>
            <DetailRow label="Họ tên">{detailUser.full_name || '—'}</DetailRow>
            <DetailRow label="Điện thoại">{detailUser.phone || '—'}</DetailRow>
            <DetailRow label="Vai trò">
              {detailUser.role ? ROLE_LABELS[detailUser.role] : '—'}
            </DetailRow>
            <DetailRow label="Hồ sơ liên kết">{detailUser.linked_entity_id || '—'}</DetailRow>
            <DetailRow label="Quyền mở rộng">
              {detailUser.extra_permissions?.length
                ? detailUser.extra_permissions.map((c) => PERMISSION_LABELS[c] ?? c).join(', ')
                : 'Không có'}
            </DetailRow>
            <DetailRow label="Trạng thái">
              {detailUser.is_active ? (
                <StatusBadge label="Hoạt động" tone="good" />
              ) : (
                <StatusBadge label="Đã khoá" tone="bad" />
              )}
            </DetailRow>
            <DetailRow label="Đăng nhập cuối">{fmtDateTime(detailUser.last_login_at)}</DetailRow>
            <DetailRow label="Tạo lúc">{fmtDateTime(detailUser.created_at)}</DetailRow>
            <DetailRow label="Cập nhật lúc">{fmtDateTime(detailUser.updated_at)}</DetailRow>
          </div>
        )}
      </FormDialog>

      <ConfirmDialog
        confirmLabel="Xóa tài khoản"
        tone="destructive"
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Xoá tài khoản ${deleting?.username ?? ''}?`}
        description="Hồ sơ tài khoản được lưu vết trong nhật ký kiểm toán và tên đăng nhập có thể cấp lại. Hệ thống tự động chặn thao tác xoá tài khoản Quản trị hệ thống hoạt động cuối cùng."
        pending={del.isPending}
        onConfirm={() => {
          if (!deleting?.id || del.isPending) return;
          del.mutate(
            { id: deleting.id },
            {
              onSuccess: () => {
                void queryClient.invalidateQueries({ queryKey: ['/api/v1/users'] });
                toast.success('Đã xoá tài khoản');
                setDeleting(null);
              },
              onError: (err) => toast.error(getErrorMessage(err)),
            },
          );
        }}
      />
      <ConfirmDialog
        confirmLabel={toggling?.is_active ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
        tone={toggling?.is_active ? 'destructive' : 'success'}
        open={!!toggling}
        onOpenChange={(open) => !open && setToggling(null)}
        title={
          toggling?.is_active
            ? `Khoá tài khoản ${toggling?.username ?? ''}?`
            : `Mở khoá ${toggling?.username ?? ''}?`
        }
        description={
          toggling?.is_active
            ? 'Tài khoản bị khoá sẽ không đăng nhập được; phiên hiện tại bị thu hồi ngay.'
            : 'Tài khoản sẽ được phép đăng nhập trở lại.'
        }
        pending={update.isPending}
        onConfirm={() => {
          if (!toggling?.id || update.isPending) return;
          update.mutate(
            { id: toggling.id, data: { is_active: !toggling.is_active } },
            {
              onSuccess: () => {
                void queryClient.invalidateQueries({ queryKey: ['/api/v1/users'] });
                toast.success(toggling.is_active ? 'Đã khoá tài khoản' : 'Đã mở khoá');
                setToggling(null);
              },
              onError: (err) => toast.error(getErrorMessage(err)),
            },
          );
        }}
      />
      </>
      )}
    </section>
  );
}
