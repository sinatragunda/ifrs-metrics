import type { Project, WorkspaceRecord } from '@/lib/workspace-types';
import {httpService} from "@/lib/http-service.ts";
import {showErrorPopup, showSuccessPopup} from "@/lib/status-popup-store.ts";



export type PendingInvite = {
  id: string;
  email: string;
  workspaceId: string;
  projectIds?: string[];
  roleId?: string | null;
  roleName?: string | null;
  invitedAt: string;
};

export type SessionUserLike = {
  id: string;
  primaryEmailAddress?: { emailAddress: string } | null;
} | null | undefined;


const invitationApiUrl = `${String(import.meta.env.VITE_INVITATION_API_URL ?? '')}/`;

export const INVITES_STORAGE_KEY = 'statlab-workspace-invites-v1';

export function readPendingInvites(): PendingInvite[] {
  try {
    const raw = localStorage.getItem(INVITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed as PendingInvite[] : [];
  } catch {
    return [];
  }
}

export function sendPendingInvites(success_callback , invites: PendingInvite[]) {

    const error =  (e : any)=> showErrorPopup(e?.message || 'Failed to send invite ,try again');

    httpService.post(invitationApiUrl, invites).then(success_callback ,error);

}

export function collaboratorsForProject(projectId: string): { email: string; invitedAt: string; inviteIds: string[] }[] {
  const byEmail = new Map<string, { email: string; invitedAt: string; inviteIds: string[] }>();
  for (const invite of readPendingInvites()) {
    if (!invite.projectIds.includes(projectId)) continue;
    const existing = byEmail.get(invite.email);
    if (!existing) {
      byEmail.set(invite.email, { email: invite.email, invitedAt: invite.invitedAt, inviteIds: [invite.id] });
      continue;
    }
    existing.inviteIds.push(invite.id);
    if (invite.invitedAt < existing.invitedAt) existing.invitedAt = invite.invitedAt;
  }
  return [...byEmail.values()].sort((a, b) => a.email.localeCompare(b.email));
}

export function addProjectCollaborator(projectId: string, workspaceId: string, email: string): PendingInvite {
  const normalized = normalizeEmail(email);
  const invites = readPendingInvites();
  const existing = invites.find(
    (invite) => invite.email === normalized && invite.workspaceId === workspaceId,
  );
  if (existing) {
    if (!existing.projectIds.includes(projectId)) {
      existing.projectIds = [...existing.projectIds, projectId];
      sendPendingInvites(null ,invites);
    }
    return existing;
  }
  const invite: PendingInvite = {
    id: `invite-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    email: normalized,
    workspaceId,
    projectIds: [projectId],
    invitedAt: new Date().toISOString(),
  };
  sendPendingInvites(null ,[...invites, invite]);
  return invite;
}

export function removeProjectCollaborator(projectId: string, email: string) {

    alert('whose calling this ');
    const normalized = normalizeEmail(email);
  const next: PendingInvite[] = [];
  for (const invite of readPendingInvites()) {
    if (invite.email !== normalized || !invite.projectIds.includes(projectId)) {
      next.push(invite);
      continue;
    }
    const projectIds = invite.projectIds.filter((id) => id !== projectId);
    if (projectIds.length > 0) next.push({ ...invite, projectIds });
  }
  sendPendingInvites(next);
}

function normalizeEmail(email: string | null | undefined) {
  return email?.trim().toLowerCase() || '';
}

export function invitesForEmail(email: string | null | undefined): PendingInvite[] {
  const normalized = normalizeEmail(email);
  if (!normalized) return [];
  return readPendingInvites().filter((invite) => invite.email === normalized);
}

export function invitedProjectIdSet(email: string | null | undefined): Set<string> {
  const ids = new Set<string>();
  for (const invite of invitesForEmail(email)) {
    for (const projectId of invite.projectIds) ids.add(projectId);
  }
  return ids;
}

export function invitedWorkspaceIdSet(email: string | null | undefined): Set<string> {
  const ids = new Set<string>();
  for (const invite of invitesForEmail(email)) ids.add(invite.workspaceId);
  return ids;
}

export function canAccessProject(project: Project, user: SessionUserLike): boolean {
  if (user) {
    if (project.ownerId === user.id) return true;
    return invitedProjectIdSet(user.primaryEmailAddress?.emailAddress).has(project.id);
  }
  return !project.ownerId;
}

export function canAccessWorkspace(workspace: WorkspaceRecord, user: SessionUserLike): boolean {
  if (workspace.isDefault) return true;
  if (user) {
    if (workspace.ownerId === user.id) return true;
    const key = String(workspace.workspaceId ?? workspace.id ?? '');
    return Boolean(key) && invitedWorkspaceIdSet(user.primaryEmailAddress?.emailAddress).has(key);
  }
  return !workspace.ownerId;
}

export function visibleWorkspaces(workspaces: WorkspaceRecord[], user: SessionUserLike): WorkspaceRecord[] {
  // GET /workspace is already scoped to the signed-in user — show the full list.
  if (user) return workspaces;
  return workspaces.filter((workspace) => canAccessWorkspace(workspace, user));
}

export function visibleProjectsInWorkspace(
  projects: Project[],
  workspaceId: any,
  user: SessionUserLike,
): Project[] {
  return projects.filter((project) => {
    if (String(project.workspaceId ?? '') !== String(workspaceId ?? '')) return false;
    // Workspace project lists come from an authorized GET; show them for signed-in users.
    if (user) return true;
    return canAccessProject(project, user);
  });
}
