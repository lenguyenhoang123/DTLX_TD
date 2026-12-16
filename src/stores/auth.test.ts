import { beforeEach, describe, expect, it } from 'vitest';
import { useAuthStore } from './auth';
import type { User } from '@/api/models';

const director: User = {
  id: 'u-1',
  username: 'director',
  full_name: 'Giam doc',
  role: 'DIRECTOR',
  extra_permissions: ['data:import', 'not-a-perm'],
  is_active: true,
  must_change_pwd: false,
};

describe('auth store', () => {
  beforeEach(() => useAuthStore.getState().setUnauthenticated());

  it('starts unauthenticated after reset', () => {
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(useAuthStore.getState().user).toBeNull();
  });

  it('stores the user and resolves effective permissions', () => {
    useAuthStore.getState().setAuthenticated(director);
    const { status, user, permissions } = useAuthStore.getState();
    expect(status).toBe('authenticated');
    expect(user?.id).toBe('u-1');
    expect(permissions.has('course:manage')).toBe(true); // role baseline
    expect(permissions.has('data:import')).toBe(true); // extra, valid code
    expect(permissions.has('not-a-perm')).toBe(false); // unknown code ignored
    expect(permissions.has('user:manage')).toBe(false); // not in role baseline
  });

  // V5.6-A3: set BE-resolved phải thắng mirror cục bộ — mirror không
  // bao giờ rộng hơn effective perms của BE (sau REVOKE override).
  it('prefers BE-resolved permissions over the local role mirror', () => {
    // BE đã revoke course:manage của DIRECTOR → field permissions
    // phản ánh đúng effective set.
    useAuthStore.getState().setAuthenticated({
      ...director,
      permissions: ['course:read', 'data:import'],
    });
    const { permissions } = useAuthStore.getState();
    expect(permissions.has('course:read')).toBe(true);
    expect(permissions.has('data:import')).toBe(true);
    // Mirror cục bộ sẽ cấp course:manage — BE-resolved không được.
    expect(permissions.has('course:manage')).toBe(false);
  });

  it('falls back to the local mirror when BE omits permissions', () => {
    useAuthStore.getState().setAuthenticated({ ...director });
    expect(useAuthStore.getState().permissions.has('course:manage')).toBe(true);
  });

  it('marks password change required without dropping the session', () => {
    useAuthStore.getState().setAuthenticated({ ...director });
    useAuthStore.getState().markPasswordChangeRequired();
    expect(useAuthStore.getState().user?.must_change_pwd).toBe(true);
    expect(useAuthStore.getState().status).toBe('authenticated');
  });

  it('clears the session and keeps the end reason', () => {
    useAuthStore.getState().setAuthenticated({ ...director });
    useAuthStore.getState().setUnauthenticated('expired');
    const { status, user, permissions, sessionEndReason } = useAuthStore.getState();
    expect(status).toBe('unauthenticated');
    expect(user).toBeNull();
    expect(permissions.size).toBe(0);
    expect(sessionEndReason).toBe('expired');
  });
});
