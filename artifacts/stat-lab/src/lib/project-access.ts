import type { Project, WorkspaceRecord } from '@/lib/workspace-types';
import { httpService } from '@/lib/http-service.ts';
import { showErrorPopup } from '@/lib/status-popup-store.ts';

export type PendingInvite = {
  id: string;
  email: string;
  workspaceId: string;
  projectIds?: string[];
  roleId?: string | null;
  roleName?: string | null;
  invitedAt?: string;
};

export type SessionUserLike = {
  id: string;
  primaryEmailAddress?: { emailAddress: string } | null;
} | null | undefined;

const invitationApiUrl = `${String(import.meta.env.VITE_INVITATION_API_URL ?? '')}/`;

/** Legacy key — cleared on load/send; invites are no longer persisted. */
export const INVITES_STORAGE_KEY = 'statlab-workspace-invites-v1';

function clearLegacyInviteStorage() {
  try {
    localStorage.removeItem(INVITES_STORAGE_KEY);
  } catch {
    // ignore
  }
}

clearLegacyInviteStorage();

export function readPendingInvites(): PendingInvite[] {
  return [];
}

export function sendPendingInvites(
  successCallback: ((value: unknown) => void) | null | undefined,
  invites: PendingInvite[],
): Promise<unknown> {
  clearLegacyInviteStorage();
  return httpService.post(invitationApiUrl, invites).then(
    (value) => {
      successCallback?.(value);
      return value;
    },
    (e: unknown) => {
      const message = e instanceof Error ? e.message : 'Failed to send invite, try again';
      showErrorPopup(message);
      throw e instanceof Error ? e : new Error(message);
    },
  );
}

export function collaboratorsForProject(_projectId: string): { email: string; invitedAt: string; inviteIds: string[] }[] {
  return [];
}

export async function addProjectCollaborator(
  projectId: string,
  workspaceId: string,
  email: string,
): Promise<PendingInvite> {
  const [invite] = await addProjectCollaborators(projectId, workspaceId, [email]);
  return invite;
}

/** Send one or more project collaborator invites (API only — nothing stored locally). */
export function addProjectCollaborators(
  projectId: string,
  workspaceId: string,
  emails: string[],
): Promise<PendingInvite[]> {
  const invitedAt = new Date().toISOString();
  const invites = emails
    .map((email) => normalizeEmail(email))
    .filter(Boolean)
    .map((email, index) => ({
      id: `invite-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
      email,
      workspaceId: String(workspaceId),
      projectIds: [projectId],
      invitedAt,
    }));

  if (!invites.length) return Promise.resolve([]);
  return sendPendingInvites(null, invites).then(() => invites);
}

export function removeProjectCollaborator(_projectId: string, _email: string) {
  clearLegacyInviteStorage();
}

function normalizeEmail(email: string | null | undefined) {
  return email?.trim().toLowerCase() || '';
}

export function invitesForEmail(_email: string | null | undefined): PendingInvite[] {
  return [];
}

export function invitedProjectIdSet(_email: string | null | undefined): Set<string> {
  return new Set();
}

export function invitedWorkspaceIdSet(_email: string | null | undefined): Set<string> {
  return new Set();
}

export function canAccessProject(project: Project, user: SessionUserLike): boolean {
  if (user) {
    if (project.ownerId === user.id) return true;
    return true;
  }
  return !project.ownerId;
}

export function canAccessWorkspace(workspace: WorkspaceRecord, user: SessionUserLike): boolean {
  if (workspace.isDefault) return true;
  if (user) return true;
  return !workspace.ownerId;
}

export function visibleWorkspaces(workspaces: WorkspaceRecord[], user: SessionUserLike): WorkspaceRecord[] {
  if (user) return workspaces;
  return workspaces.filter((workspace) => canAccessWorkspace(workspace, user));
}

export function visibleProjectsInWorkspace(
  projects: Project[],
  workspaceId: unknown,
  user: SessionUserLike,
): Project[] {
  return projects.filter((project) => {
    if (String(project.workspaceId ?? '') !== String(workspaceId ?? '')) return false;
    if (user) return true;
    return canAccessProject(project, user);
  });
}
