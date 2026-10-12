import {
  authRoutes,
  canAssignRole,
  canManageAccount,
  canAccessDashboard,
  getAuthRedirectDecision,
  getSafeNextPath,
  isAdminPath,
  isAdminRole,
  isDashboardPath,
} from '@/lib/authConfig';

describe('getAuthRedirectDecision', () => {
  it('redirects unauthenticated users to login with next path', () => {
    const decision = getAuthRedirectDecision({
      pathname: '/admin/dashboard',
      isAuthenticated: false,
      role: null,
      mustChangePassword: false,
    });

    expect(decision).toEqual({
      type: 'login',
      path: authRoutes.login,
      nextPath: '/admin/dashboard',
    });
  });

  it('forces password change when required', () => {
    const decision = getAuthRedirectDecision({
      pathname: '/dashboard',
      isAuthenticated: true,
      role: 'player',
      mustChangePassword: true,
    });

    expect(decision).toEqual({
      type: 'change-password',
      path: authRoutes.changePassword,
    });
  });

  it('redirects away from change-password when not required', () => {
    const decision = getAuthRedirectDecision({
      pathname: authRoutes.changePassword,
      isAuthenticated: true,
      role: 'player',
      mustChangePassword: false,
    });

    expect(decision).toEqual({
      type: 'dashboard',
      path: authRoutes.dashboard,
    });
  });

  it('blocks non-admin users from admin routes', () => {
    const decision = getAuthRedirectDecision({
      pathname: '/admin/players',
      isAuthenticated: true,
      role: 'player',
      mustChangePassword: false,
    });

    expect(decision).toEqual({
      type: 'unauthorized',
      path: authRoutes.unauthorized,
    });
  });

  it('allows authorized dashboard access', () => {
    const decision = getAuthRedirectDecision({
      pathname: '/dashboard',
      isAuthenticated: true,
      role: 'committee',
      mustChangePassword: false,
    });

    expect(decision).toBeNull();
  });

  it('blocks dashboard routes when role is missing', () => {
    const decision = getAuthRedirectDecision({
      pathname: '/dashboard',
      isAuthenticated: true,
      role: null,
      mustChangePassword: false,
    });

    expect(decision).toEqual({
      type: 'unauthorized',
      path: authRoutes.unauthorized,
    });
  });

  it('evaluates role and path helpers', () => {
    expect(isAdminRole('admin')).toBe(true);
    expect(isAdminRole('player')).toBe(false);
    expect(canAccessDashboard('player')).toBe(true);
    expect(canAccessDashboard(null)).toBe(false);
    expect(isAdminPath('/admin/teams')).toBe(true);
    expect(isDashboardPath('/dashboard')).toBe(true);
  });
});

describe('canAssignRole', () => {
  it('lets admins assign any role', () => {
    expect(canAssignRole('admin', 'admin')).toBe(true);
    expect(canAssignRole('admin', 'committee')).toBe(true);
    expect(canAssignRole('admin', 'player')).toBe(true);
  });

  it('never lets committee mint admins', () => {
    expect(canAssignRole('committee', 'admin')).toBe(false);
    expect(canAssignRole('committee', 'committee')).toBe(true);
    expect(canAssignRole('committee', 'player')).toBe(true);
  });

  it('lets players and unknown callers assign nothing', () => {
    expect(canAssignRole('player', 'player')).toBe(false);
    expect(canAssignRole(null, 'player')).toBe(false);
  });
});

describe('canManageAccount', () => {
  it('only lets admins manage admin accounts', () => {
    expect(canManageAccount('admin', 'admin')).toBe(true);
    expect(canManageAccount('committee', 'admin')).toBe(false);
  });

  it('lets committee manage non-admin accounts, including ones with no players row', () => {
    expect(canManageAccount('committee', 'committee')).toBe(true);
    expect(canManageAccount('committee', 'player')).toBe(true);
    expect(canManageAccount('committee', null)).toBe(true);
  });

  it('never lets players manage accounts', () => {
    expect(canManageAccount('player', 'player')).toBe(false);
    expect(canManageAccount(null, null)).toBe(false);
  });
});

describe('getSafeNextPath', () => {
  it('keeps same-origin relative paths, including query and hash', () => {
    expect(getSafeNextPath('/admin/teams')).toBe('/admin/teams');
    expect(getSafeNextPath('/matches?day=2#m3')).toBe('/matches?day=2#m3');
  });

  it.each([
    'https://example.com/evil',
    '//example.com/evil',
    '/\\example.com',
    '\\\\example.com',
    'javascript:alert(1)',
    'dashboard',
    '',
  ])('falls back to the dashboard for %p', (value) => {
    expect(getSafeNextPath(value)).toBe(authRoutes.dashboard);
  });

  it('falls back to the dashboard when next is missing', () => {
    expect(getSafeNextPath(null)).toBe(authRoutes.dashboard);
  });
});
