import type { NextFunction, Request, Response } from 'express';

export type AppRole =
  | 'student'
  | 'teacher'
  | 'school_admin'
  | 'parent'
  | 'platform_admin';

export type AppPermission =
  | 'attempts:submit'
  | 'attempts:read_own'
  | 'attempts:read_linked_child'
  | 'courses:read'
  | 'courses:manage'
  | 'questions:author'
  | 'school:manage_roster'
  | 'school:view_analytics'
  | 'payments:checkout'
  | 'account:export_own'
  | 'account:delete_own'
  | 'platform:manage_flags'
  | 'platform:view_audit_logs'
  | 'platform:manage_users';

const ROLE_PERMISSIONS: Readonly<Record<AppRole, ReadonlySet<AppPermission>>> = {
  student: new Set<AppPermission>([
    'attempts:submit',
    'attempts:read_own',
    'courses:read',
    'payments:checkout',
    'account:export_own',
    'account:delete_own',
  ]),
  parent: new Set<AppPermission>([
    'attempts:read_linked_child',
    'courses:read',
    'payments:checkout',
    'account:export_own',
    'account:delete_own',
  ]),
  teacher: new Set<AppPermission>([
    'attempts:submit',
    'attempts:read_own',
    'courses:read',
    'courses:manage',
    'questions:author',
    'school:view_analytics',
    'account:export_own',
    'account:delete_own',
  ]),
  school_admin: new Set<AppPermission>([
    'courses:read',
    'courses:manage',
    'questions:author',
    'school:manage_roster',
    'school:view_analytics',
    'payments:checkout',
    'account:export_own',
    'account:delete_own',
  ]),
  platform_admin: new Set<AppPermission>([
    'attempts:submit',
    'attempts:read_own',
    'attempts:read_linked_child',
    'courses:read',
    'courses:manage',
    'questions:author',
    'school:manage_roster',
    'school:view_analytics',
    'payments:checkout',
    'account:export_own',
    'account:delete_own',
    'platform:manage_flags',
    'platform:view_audit_logs',
    'platform:manage_users',
  ]),
};

const ALIAS_MAP: Record<string, AppRole> = {
  student: 'student',
  learner: 'student',
  teacher: 'teacher',
  faculty: 'teacher',
  educator: 'teacher',
  school_admin: 'school_admin',
  principal: 'school_admin',
  institution_admin: 'school_admin',
  parent: 'parent',
  guardian: 'parent',
  admin: 'platform_admin',
  super_admin: 'platform_admin',
  platform_admin: 'platform_admin',
};

export function normalizeAppRole(rawRole: unknown): AppRole | null {
  if (typeof rawRole !== 'string') return null;
  const cleaned = rawRole.trim().toLowerCase();
  return ALIAS_MAP[cleaned] ?? null;
}

export function hasPermission(roleInput: unknown, permission: AppPermission): boolean {
  const role = normalizeAppRole(roleInput);
  if (!role) return false;
  return ROLE_PERMISSIONS[role].has(permission);
}

export function listRolePermissions(role: AppRole): AppPermission[] {
  return Array.from(ROLE_PERMISSIONS[role]);
}

export interface RbacAuthenticatedRequest extends Request {
  appUser?: {
    id?: string;
    role?: string;
    roles?: string[];
  };
}

function extractEffectiveRoles(req: RbacAuthenticatedRequest): AppRole[] {
  const found = new Set<AppRole>();
  const primary = normalizeAppRole(req.appUser?.role);
  if (primary) found.add(primary);
  if (Array.isArray(req.appUser?.roles)) {
    for (const r of req.appUser.roles) {
      const normalized = normalizeAppRole(r);
      if (normalized) found.add(normalized);
    }
  }
  return Array.from(found);
}

export function requireRole(...allowedRoles: AppRole[]) {
  const allowed = new Set<AppRole>(allowedRoles);
  return function rbacRoleGuard(req: Request, res: Response, next: NextFunction): void {
    const roles = extractEffectiveRoles(req as RbacAuthenticatedRequest);
    if (roles.length === 0) {
      res.status(401).json({
        error: 'Authentication is required to access this resource.',
        code: 'AUTH_REQUIRED',
      });
      return;
    }
    if (roles.includes('platform_admin') || roles.some((r) => allowed.has(r))) {
      next();
      return;
    }
    res.status(403).json({
      error: 'Your account role does not permit this action.',
      code: 'INSUFFICIENT_ROLE',
    });
  };
}

export function requirePermission(permission: AppPermission) {
  return function rbacPermissionGuard(req: Request, res: Response, next: NextFunction): void {
    const roles = extractEffectiveRoles(req as RbacAuthenticatedRequest);
    if (roles.length === 0) {
      res.status(401).json({
        error: 'Authentication is required to access this resource.',
        code: 'AUTH_REQUIRED',
      });
      return;
    }
    if (roles.some((role) => ROLE_PERMISSIONS[role].has(permission))) {
      next();
      return;
    }
    res.status(403).json({
      error: 'Your account lacks the required permission for this action.',
      code: 'INSUFFICIENT_PERMISSION',
    });
  };
}
