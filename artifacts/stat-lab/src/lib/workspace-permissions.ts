import type { WorkspaceRecord } from '@/lib/workspace-types';

/** Normalized roles from GET /workspace `access_scope`. */
export type WorkspaceAccessScope = 'viewer' | 'editor' | 'read_write' | 'admin';

export type WorkspacePermission =
  | 'view'
  | 'run'
  | 'update_files'
  | 'upload'
  | 'create_project'
  | 'invite'
  | 'manage_members';

const SCOPE_RANK: Record<WorkspaceAccessScope, number> = {
  viewer: 1,
  editor: 2,
  read_write: 3,
  admin: 4,
};

const PERMISSION_MIN_SCOPE: Record<WorkspacePermission, WorkspaceAccessScope> = {
  view: 'viewer',
  run: 'editor',
  update_files: 'editor',
  upload: 'editor',
  create_project: 'read_write',
  invite: 'admin',
  manage_members: 'admin',
};

export function normalizeAccessScope(raw: unknown): WorkspaceAccessScope | null {
  if (raw == null) return null;
  const value = String(raw).trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (!value) return null;
  if (value === 'viewer' || value === 'view' || value === 'read' || value === 'read_only') return 'viewer';
  if (value === 'editor' || value === 'edit') return 'editor';
  if (
    value === 'read_write'
    || value === 'readwrite'
    || value === 'writer'
    || value === 'write'
    || value === 'contributor'
  ) {
    return 'read_write';
  }
  if (value === 'admin' || value === 'owner' || value === 'administrator') return 'admin';
  return null;
}

/** Scope for a workspace; missing API scope defaults to admin (own/local workspaces). */
export function workspaceAccessScope(workspace: Pick<WorkspaceRecord, 'accessScope'> | null | undefined): WorkspaceAccessScope {
  return workspace?.accessScope ?? 'admin';
}

export function scopeAllowsPermission(
  scope: WorkspaceAccessScope,
  permission: WorkspacePermission,
): boolean {
  return SCOPE_RANK[scope] >= SCOPE_RANK[PERMISSION_MIN_SCOPE[permission]];
}

/** Highest-ranked scope from a list (e.g. subscription `permissions` array). */
export function highestAccessScope(
  scopes: readonly WorkspaceAccessScope[],
  fallback: WorkspaceAccessScope = 'viewer',
): WorkspaceAccessScope {
  if (!scopes.length) return fallback;
  return scopes.reduce((best, scope) => (
    SCOPE_RANK[scope] > SCOPE_RANK[best] ? scope : best
  ));
}

export function workspaceHasPermission(
  workspace: Pick<WorkspaceRecord, 'accessScope'> | null | undefined,
  permission: WorkspacePermission,
): boolean {
  return scopeAllowsPermission(workspaceAccessScope(workspace), permission);
}

export function accessScopeLabel(scope: WorkspaceAccessScope): string {
  switch (scope) {
    case 'viewer':
      return 'Viewer';
    case 'editor':
      return 'Editor';
    case 'read_write':
      return 'Read / write';
    case 'admin':
      return 'Admin';
    default:
      return scope;
  }
}

export function denyReason(permission: WorkspacePermission): string {
  switch (permission) {
    case 'run':
      return 'Your access on this workspace is view-only. Ask an admin for editor access to run analyses.';
    case 'update_files':
    case 'upload':
      return 'Your access on this workspace does not allow uploading or updating datasets.';
    case 'create_project':
      return 'Your access on this workspace does not allow creating projects. Ask an admin for read/write access.';
    case 'invite':
    case 'manage_members':
      return 'Only workspace admins can invite people or manage members.';
    default:
      return 'You do not have permission for this action on this workspace.';
  }
}
