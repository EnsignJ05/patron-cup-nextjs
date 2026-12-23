import type { PlayerRole } from '@/types/database';

export const authRoutes = {
  login: '/login',
  dashboard: '/dashboard',
  changePassword: '/change-password',
  unauthorized: '/unauthorized',
  adminPrefix: '/admin',
  dashboardPrefix: '/dashboard',
} as const;

export const tempPasswordPolicy = {
  length: 12,
  minLength: 8,
  chars: 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789',
} as const;

const adminRoles: PlayerRole[] = ['committee', 'admin'];
const dashboardRoles: PlayerRole[] = ['player', 'committee', 'admin'];

export function isAdminRole(role: PlayerRole | null | undefined) {
  return role ? adminRoles.includes(role) : false;
}

/**
 * Which roles a caller may grant (invite, or change on an existing player). Committee is a
 * match-day operational role: it can add players and fellow committee members, but only an
 * admin may create another admin -- otherwise committee could self-escalate.
 * Mirrored in the database by the players_guard_privileged_columns trigger.
 */
export function canAssignRole(callerRole: PlayerRole | null | undefined, targetRole: PlayerRole) {
  if (callerRole === 'admin') return true;
  if (callerRole === 'committee') return targetRole !== 'admin';
  return false;
}

/**
 * Whether a caller may reset the password of / change the login email of an account whose
 * player role is `targetRole` (null when the auth user has no players row). Committee taking
 * over an admin's login is the same escalation as minting a new admin.
 */
export function canManageAccount(
  callerRole: PlayerRole | null | undefined,
  targetRole: PlayerRole | null | undefined,
) {
  if (!isAdminRole(callerRole)) return false;
  return targetRole !== 'admin' || callerRole === 'admin';
}

export function assignableRoles(callerRole: PlayerRole | null | undefined): PlayerRole[] {
  return (['player', 'committee', 'admin'] as const).filter((role) => canAssignRole(callerRole, role));
}

/**
 * Post-login destination from the user-supplied `next` query param. Only same-origin paths
 * are allowed -- anything else (absolute URLs, protocol-relative `//host`, backslash tricks
 * browsers normalize to `//`) would make /login an open redirect.
 */
export function getSafeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) {
    return authRoutes.dashboard;
  }
  const base = 'https://patron-cup.invalid';
  try {
    const url = new URL(next, base);
    if (url.origin !== base) return authRoutes.dashboard;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return authRoutes.dashboard;
  }
}

export function canAccessDashboard(role: PlayerRole | null | undefined) {
  return role ? dashboardRoles.includes(role) : false;
}

export function isAdminPath(pathname: string) {
  return pathname.startsWith(authRoutes.adminPrefix);
}

export function isDashboardPath(pathname: string) {
  return pathname.startsWith(authRoutes.dashboardPrefix);
}

export type AuthRedirectDecision =
  | { type: 'login'; path: string; nextPath: string }
  | { type: 'change-password'; path: string }
  | { type: 'dashboard'; path: string }
  | { type: 'unauthorized'; path: string }
  | null;

export function getAuthRedirectDecision(params: {
  pathname: string;
  isAuthenticated: boolean;
  role: PlayerRole | null;
  mustChangePassword: boolean;
}): AuthRedirectDecision {
  const { pathname, isAuthenticated, role, mustChangePassword } = params;

  if (!isAuthenticated) {
    return { type: 'login', path: authRoutes.login, nextPath: pathname };
  }

  if (mustChangePassword && pathname !== authRoutes.changePassword) {
    return { type: 'change-password', path: authRoutes.changePassword };
  }

  if (pathname === authRoutes.changePassword && !mustChangePassword) {
    return { type: 'dashboard', path: authRoutes.dashboard };
  }

  if (isAdminPath(pathname) && !isAdminRole(role)) {
    return { type: 'unauthorized', path: authRoutes.unauthorized };
  }

  if (isDashboardPath(pathname) && !canAccessDashboard(role)) {
    return { type: 'unauthorized', path: authRoutes.unauthorized };
  }

  return null;
}
