import {
  DEFAULT_WORKSPACE,
  DEFAULT_WORKSPACE_ID,
  type IFRS_STANDARD,
  type Project,
  type ProjectStore,
  type WorkspaceRecord,
} from '@/lib/workspace-types';
import { httpService } from '@/lib/http-service';

const WORKSPACE_API_URL = String(import.meta.env.VITE_WORKSPACE_API_URL ?? '').replace(/\/+$/, '');
const PROJECTS_API_URL = String(import.meta.env.VITE_PROJECTS_API_URL ?? '').replace(/\/+$/, '');

function readString(...values: unknown[]) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return '';
}

function parseIfrsStandard(value: unknown): IFRS_STANDARD | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const record = value as Record<string, unknown>;
  const id = Number(record.id);
  const code = readString(record.code);
  const label = readString(record.value, record.name, record.label);
  if (!Number.isFinite(id) && !code && !label) return undefined;
  return {
    id: Number.isFinite(id) ? id : 0,
    code: code || label,
    value: label || code,
  };
}

export function parseProject(value: unknown, fallbackWorkspaceId?: string): Project | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  const id = readString(record.id, record.project_id, record.projectId);
  const name = readString(record.name, record.project_name, record.projectName);
  if (!id && !name) return null;

  const workspaceId =
    readString(record.workspace_id, record.workspaceId, record.workspace)
    || fallbackWorkspaceId
    || DEFAULT_WORKSPACE_ID;

  const ifrsStandard =
    parseIfrsStandard(record.ifrs_standard)
    || parseIfrsStandard(record.ifrsStandard)
    || parseIfrsStandard(record.standard);

  return {
    id: id || `${workspaceId}-${name}`,
    name: name || 'Untitled project',
    createdAt: readString(record.created_at, record.createdAt) || new Date().toISOString(),
    ifrsStandard,
    workspaceId,
    ownerId: readString(record.user_id, record.owner_id, record.ownerId) || undefined,
    ownerName: readString(record.owner_name, record.ownerName) || undefined,
    files: Array.isArray(record.files) ? record.files as Project['files'] : [],
  };
}

function extractProjects(payload: unknown, workspaceId: string): Project[] {
  const list = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object' && Array.isArray((payload as { projects?: unknown }).projects)
      ? (payload as { projects: unknown[] }).projects
      : payload && typeof payload === 'object' && Array.isArray((payload as { data?: unknown }).data)
        ? (payload as { data: unknown[] }).data
        : [];

  return list
    .map((item) => parseProject(item, workspaceId))
    .filter((project): project is Project => Boolean(project));
}

/** Loads projects for a workspace via http-service. */
export async function fetchWorkspaceProjects(workspaceId: string): Promise<Project[]> {
  if (!workspaceId) return [];

  if (WORKSPACE_API_URL) {
    const payload = await httpService.get(
      `${WORKSPACE_API_URL}/${encodeURIComponent(workspaceId)}/projects`,
    );
    return extractProjects(payload, workspaceId);
  }

  if (PROJECTS_API_URL) {
    const payload = await httpService.get(PROJECTS_API_URL, {
      query: { workspace_id: workspaceId },
    });
    return extractProjects(payload, workspaceId);
  }

  return [];
}

export function mergeWorkspaceProjects(
  store: ProjectStore,
  workspaceId: string,
  projects: Project[],
): ProjectStore {
  const others = store.projects.filter((project) => project.workspaceId !== workspaceId);
  const keepActive = Boolean(
    store.activeProjectId && projects.some((project) => project.id === store.activeProjectId),
  );

  return {
    ...store,
    projects: [...others, ...projects],
    activeWorkspaceId: workspaceId,
    activeProjectId: keepActive ? store.activeProjectId : (projects[0]?.id ?? null),
    activeFileId: keepActive ? store.activeFileId : null,
  };
}

export function readProjectStore(): ProjectStore {
  try {
    const parsed = JSON.parse(localStorage.getItem('statlab-projects-v1') || '{}') as Partial<ProjectStore>;
    const workspaces = Array.isArray(parsed.workspaces)
      ? parsed.workspaces.filter((item): item is WorkspaceRecord =>
        Boolean(item && typeof item.name === 'string'))
      : [];
    if (!workspaces.some((item) => item.workspaceId === DEFAULT_WORKSPACE_ID)) {
      workspaces.unshift(DEFAULT_WORKSPACE);
    }
    const activeWorkspaceId = workspaces.some((item) => item.workspaceId === parsed.activeWorkspaceId)
      ? parsed.activeWorkspaceId as string
      : DEFAULT_WORKSPACE_ID;
    const projects = Array.isArray(parsed.projects)
      ? parsed.projects.map((project) => ({
        ...project,
        workspaceId:
          typeof project.workspaceId === 'string'
          && workspaces.some((workspace) => workspace.workspaceId === project.workspaceId)
            ? project.workspaceId
            : DEFAULT_WORKSPACE_ID,
        files: Array.isArray(project.files) ? project.files : [],
      }))
      : [];
    return {
      projects,
      activeProjectId: parsed.activeProjectId ?? null,
      activeFileId: parsed.activeFileId ?? null,
      workspaces,
      activeWorkspaceId,
    };
  } catch {
    return {
      projects: [],
      activeProjectId: null,
      activeFileId: null,
      workspaces: [DEFAULT_WORKSPACE],
      activeWorkspaceId: DEFAULT_WORKSPACE_ID,
    };
  }
}

export async function readProjectStoreAsync(
  local: ProjectStore = readProjectStore(),
): Promise<ProjectStore> {
  const res = await httpService.get('workspace/');
  const raw = Array.isArray(res) ? res : [];

  const workspaces: WorkspaceRecord[] = raw
    .map((item) => {
      const record = item as Record<string, unknown>;
      return {
        id: Number(record.id),
        workspaceId: String(record.workspace_id),
        name: String(record.name ?? ''),
        createdAt: String(record.created_at ?? record.createdAt ?? new Date().toISOString()),
        ownerId: (record.user_id ?? record.ownerId ?? null) as string | null,
      } satisfies WorkspaceRecord;
    })
    .filter((item): item is WorkspaceRecord => Boolean(item.workspaceId && item.name));

  if (!workspaces.some((workspace) => workspace.workspaceId === DEFAULT_WORKSPACE_ID)) {
    workspaces.unshift(DEFAULT_WORKSPACE);
  }

  const activeWorkspaceId = workspaces.some((workspace) => workspace.workspaceId === local.activeWorkspaceId)
    ? local.activeWorkspaceId
    : (workspaces[0]?.workspaceId ?? DEFAULT_WORKSPACE_ID);

  const projects = local.projects.map((project) => ({
    ...project,
    workspaceId: workspaces.some((workspace) => workspace.workspaceId === project.workspaceId)
      ? project.workspaceId
      : DEFAULT_WORKSPACE_ID,
    files: Array.isArray(project.files) ? project.files : [],
  }));

  return {
    projects,
    activeProjectId: local.activeProjectId ?? null,
    activeFileId: local.activeFileId ?? null,
    workspaces,
    activeWorkspaceId,
  };
}
