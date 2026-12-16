import { create } from 'zustand';
import type { User } from '@/api/models';
import { resolvePermissions } from '@/auth/permissions';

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
  /** Raised when an API call hits 403 PASSWORD_CHANGE_REQUIRED mid-session. */
  markPasswordChangeRequired: () => void;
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
      // V5.6-A3: ưu tiên set BE-resolved (đã gồm RBAC overrides) —
      // mirror cục bộ chỉ là fallback khi server cũ không trả field,
      // không bao giờ được rộng hơn effective set của BE.
      permissions: user.permissions?.length
        ? new Set(user.permissions)
        : resolvePermissions(user.role, user.extra_permissions),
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
  markPasswordChangeRequired: () =>
    set((state) => (state.user ? { user: { ...state.user, must_change_pwd: true } } : state)),
}));
