import { useOrgMetaPermissionSync } from '@/auth/org-meta';
import { useAuthStore } from '@/stores/auth';
import type { OrgMeta } from '@/api/models';
import { customerMenuModel } from '@/configs/html-fidelity';

export function verifiedOrgModel(meta: OrgMeta | undefined, role?: string) {
  if (!role || meta?.current_user?.role !== role || !Array.isArray(meta.current_user.permissions)) return undefined;
  return meta.org_model === 'SCHOOL_ATTACHED' || meta.org_model === 'INDEPENDENT' ? meta.org_model : undefined;
}

export function useVerifiedWorkspace() {
  const query = useOrgMetaPermissionSync();
  const user = useAuthStore(s=>s.user);
  const permissions = useAuthStore(s=>s.permissions);
  const meta = query.data?.data as OrgMeta | undefined;
  const model = verifiedOrgModel(meta,user?.role);
  const authoritative = meta?.current_user?.permissions;
  const synced = !!model && !!authoritative && permissions.size === new Set(authoritative).size && authoritative.every(p=>permissions.has(p));
  const menuModel = model ? customerMenuModel(user?.role, model) : undefined;
  return {query,model,menuModel,synced};
}

