import { ArrowRight, LockKeyhole } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROLE_LABELS, ROLE_ADDITIONAL_PAGES, canAccessUserPage } from '@/auth/permissions';
import { useOrgExtraRoutes } from '@/auth/org-meta';
import { ROLE_WORKSPACES } from '@/auth/role-workspaces';
import type { UserRole } from '@/api/models';
import { adminPagePath } from '@/configs/app-routes';
import { useAuthStore } from '@/stores/auth';

import RoleWorkflowView from './RoleWorkflowView';
import { NAV_GROUPS } from '@/components/features/training/modules';

export default function RoleWorkspacePage() {
  const user = useAuthStore((state) => state.user);
  const permissions = useAuthStore((state) => state.permissions);
  // Phase 2 — nghiệp vụ bổ sung resolve sẵn từ BE (extra_routes);
  // fallback mirror khi meta chưa tải. Hook phải gọi trước early-return.
  const metaExtras = useOrgExtraRoutes();
  if (
    !user?.role ||
    !Object.hasOwn(ROLE_WORKSPACES, user.role) ||
    !canAccessUserPage(user, 'workspace', permissions)
  )
    return null;
  const role = user.role as UserRole;
  const workspace = ROLE_WORKSPACES[role];
  const additional =
    metaExtras ??
    ROLE_ADDITIONAL_PAGES[role].filter((page) =>
      canAccessUserPage(user, page, permissions),
    );
  return (
    <div className="space-y-4">
    <RoleWorkflowView
      label={ROLE_LABELS[role]}
      purpose={workspace.purpose}
      steps={workspace.steps}
      notice="Quy trình tham chiếu theo vai trò; các bước không phải trạng thái hoàn thành. Mở từng phân hệ để xem dữ liệu thật và thực hiện thao tác được cấp quyền."
      renderAction={(item) => {
        const allowed =
          canAccessUserPage(user, item.page, permissions) &&
          (item.write?.every((permission) => permissions.has(permission)) ?? true);
        return allowed ? (
          <Link
            className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
            to={adminPagePath(item.page)}
          >
            Mở phân hệ <ArrowRight size={16} />
          </Link>
        ) : (
          <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
            <LockKeyhole size={15} /> Chưa được cấp quyền thao tác
          </span>
        );
      }}
    />
      {!!additional.length && <section className="rounded-lg border bg-card p-4">
        <h2 className="font-semibold">Nghiệp vụ bổ sung theo quyền hiện hành</h2>
        <p className="mt-1 text-sm text-muted-foreground">Các chức năng A06 được giữ lại nhưng không trộn vào menu chính của vai trò.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">{additional.map((page) => (
          <Link key={page} to={adminPagePath(page)} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">
            {NAV_GROUPS.flatMap((group) => group.items).find(([id]) => id === page)?.[1] ?? page}<ArrowRight size={15} />
          </Link>
        ))}</div>
      </section>}
    </div>
  );
}