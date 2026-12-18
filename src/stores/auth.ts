import { create } from 'zustand';
import type { User } from '@/api/models';

export type AuthStatus = 'initializing' | 'authenticated' | 'unauthenticated';
export type SessionEndReason =
  'logged_out' | 'expired' | 'password_changed' | 'account_disabled' | 'server_unavailable';

interface AuthState {
  status: AuthStatus;
  user: User | null;
  /** Effective permissions (role baseline ∪ extra_permissions) — UI only. */
  permissions: ReadonlySet<string>;
  sessionEndReason: SessionEndReason | null;
  setAuthenticated: (user: User) => void;
  setUnauthenticated: (reason?: SessionEndReason) => void;
  /** Ghi đè effective permissions bằng set BE-resolved
   * (meta/organization.current_user.permissions). */
  setPermissions: (perms: ReadonlySet<string>) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  status: 'initializing',
  user: null,
  permissions: new Set<string>(),
  sessionEndReason: null,
  setAuthenticated: (user) =>
    set({
      status: 'authenticated',
      user,
      // V5.6-A3 + Phase 1: chỉ set quyền BE-resolved (đã gồm RBAC
      // overrides). KHÔNG fallback baseline cục bộ — khi server chưa
      // trả permissions, set rỗng = fail-closed cho tới khi
      // /meta/organization đồng bộ effective set (BE là nguồn duy
      // nhất quyết định quyền).
      permissions: new Set(user.permissions ?? []),
      sessionEndReason: null,
    }),
  setUnauthenticated: (reason?: SessionEndReason) =>
    set({
      status: 'unauthenticated',
      user: null,
      permissions: new Set<string>(),
      sessionEndReason: reason ?? null,
    }),
  setPermissions: (perms) => set({ permissions: perms }),
}));
