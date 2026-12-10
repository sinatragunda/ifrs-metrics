import {
  DEFAULT_WORKSPACE,
  DEFAULT_WORKSPACE_ID,
  isMainDefaultWorkspace,
  withSingleMainWorkspace,
  type IFRS_STANDARD,
  type Project,
  type ProjectFile,
  type ProjectStore,
  type WorkspaceRecord,
} from '@/lib/workspace-types';
import { normalizeAccessScope } from '@/lib/workspace-permissions';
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

/** Sidebar / file-list label from API `datasetName` + `label`. */
export function projectFileDisplayName(datasetName?: string, label?: string, fallback = 'Untitled file') {
  const base = String(datasetName ?? '').trim();
  const version = String(label ?? '').trim();
  if (base && version) return `${base} · ${version}`;
  return base || version || fallback;
}

/** Maps GET /projects `files[]` (or a local ProjectFile) into the store shape. */
export function parseProjectFile(value: unknown): ProjectFile | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;

  const datasetName = readString(record.datasetName, record.dataset_name);
  const label = readString(record.label);
  const id = readString(
    record.versionId,
    record.version_id,
    record.datasetId,
    record.dataset_id,
    record.id,
  );
  const existingName = readString(record.name);
  const name = existingName || projectFileDisplayName(datasetName, label);
  if (!id && !name) return null;

  const dataset =
    record.dataset && typeof record.dataset === 'object'
      ? record.dataset as ProjectFile['dataset']
      : undefined;
  const mappings = Array.isArray(record.mappings)
    ? record.mappings as ProjectFile['mappings']
    : [];

  const datasetIdRaw = record.datasetId ?? record.dataset_id;
  const versionIdRaw = record.versionId ?? record.version_id;
  const sizeRaw = Number(record.size);

  return {
    id: id || `${datasetName || name}-${label || 'file'}`,
    name,
    importedAt: readString(record.importedAt, record.imported_at, record.createdAt, record.created_at)
      || new Date().toISOString(),
    dataset,
    mappings,
    datasetId: datasetIdRaw == null || datasetIdRaw === '' ? undefined : datasetIdRaw as string | number,
    datasetName: datasetName || undefined,
    label: label || undefined,
    versionId: versionIdRaw == null || versionIdRaw === '' ? undefined : versionIdRaw as string | number,
    kind: readString(record.kind) || undefined,
    storagePath: readString(record.storagePath, record.storage_path) || undefined,
    fileLink: readString(record.fileLink, record.file_link) || undefined,
    sha256: readString(record.sha256) || undefined,
    size: Number.isFinite(sizeRaw) ? sizeRaw : undefined,
  };
}

function parseIfrsStandard(value: unknown): IFRS_STANDARD | undefined {
  if (value == null || value === '') return undefined;

  if (typeof value === 'string' || typeof value === 'number') {
    const text = String(value).trim();
    if (!text) return undefined;
    const asNum = Number(text);
    const isNumericId = Number.isFinite(asNum) && String(asNum) === text;
    return {
      id: isNumericId ? asNum : 0,
      code: text,
      value: text,
    };
  }

  if (typeof value !== 'object') return undefined;
  const record = value as Record<string, unknown>;
  const nested =
    parseIfrsStandard(record.ifrs_standard)
    || parseIfrsStandard(record.ifrsStandard)
    || parseIfrsStandard(record.standard);
  if (nested) return nested;

  const idRaw = record.id ?? record.ifrs_standard_id ?? record.ifrsStandardId ?? record.standard_id;
  const idNum = Number(idRaw);
  const id = Number.isFinite(idNum) ? idNum : NaN;
  const code = readString(
    record.code,
    record.ifrs_standard_code,
    record.ifrsStandardCode,
    record.standard_code,
    record.standardCode,
  );
  const label = readString(
    record.value,
    record.name,
    record.label,
    record.ifrs_standard_value,
    record.ifrsStandardValue,
    record.standard_value,
    record.standard_name,
    record.standardName,
  );
  if (!Number.isFinite(id) && !code && !label) return undefined;
  return {
    id: Number.isFinite(id) ? id : 0,
    code: code || label,
    value: label || code,
  };
}

function parseIfrsStandardFromProjectRecord(record: Record<string, unknown>): IFRS_STANDARD | undefined {
  return (
    parseIfrsStandard(record.ifrs_standard)
    || parseIfrsStandard(record.ifrsStandard)
    || parseIfrsStandard(record.standard)
    || parseIfrsStandard({
      id: record.ifrs_standard_id ?? record.ifrsStandardId ?? record.standard_id,
      code: record.ifrs_standard_code ?? record.ifrsStandardCode ?? record.standard_code ?? record.standardCode,
      value: record.ifrs_standard_value ?? record.ifrsStandardValue ?? record.standard_value
        ?? record.standard_name ?? record.standardName,
    })
  );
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

  const ifrsStandard = parseIfrsStandardFromProjectRecord(record);

  const files = Array.isArray(record.files)
    ? record.files
      .map(parseProjectFile)
      .filter((file): file is ProjectFile => Boolean(file))
    : [];

  return {
    id: id || `${workspaceId}-${name}`,
    name: name || 'Untitled project',
    createdAt: readString(record.created_at, record.createdAt) || new Date().toISOString(),
    ifrsStandard,
    workspaceId,
    ownerId: readString(record.user_id, record.owner_id, record.ownerId) || undefined,
    ownerName: readString(record.owner_name, record.ownerName) || undefined,
    // Sidebar file list comes from GET /projects `files` (datasetName + label).
    files,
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

/** Loads every project the signed-in user can access (owned, workspace, or ProjectMember). */
export async function fetchUserProjects(): Promise<Project[]> {
  if (!PROJECTS_API_URL) return [];
  const payload = await httpService.get(PROJECTS_API_URL);
  return extractProjects(payload, '');
}

/** Loads projects for a workspace via http-service (includes ProjectMember access). */
export async function fetchWorkspaceProjects(workspaceId: string): Promise<Project[]> {
  if (!workspaceId) return [];

  // Prefer the user-wide list so ProjectMember projects from this workspace are included,
  // then keep only rows for the requested workspace.
  if (PROJECTS_API_URL) {
    const all = await fetchUserProjects();
    return all.filter((project) => String(project.workspaceId ?? '') === String(workspaceId));
  }

  if (WORKSPACE_API_URL) {
    const payload = await httpService.get(
      `${WORKSPACE_API_URL}/${encodeURIComponent(workspaceId)}/projects`,
    );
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
  const previousById = new Map(
    store.projects
      .filter((project) => project.workspaceId === workspaceId)
      .map((project) => [project.id, project]),
  );
  const mergedProjects = projects.map((project) => {
    const previous = previousById.get(project.id);
    return {
      ...project,
      ifrsStandard: project.ifrsStandard ?? previous?.ifrsStandard,
      files: mergeProjectFiles(project.files, previous?.files),
    };
  });
  const keepActive = Boolean(
    store.activeProjectId && mergedProjects.some((project) => project.id === store.activeProjectId),
  );

  return {
    ...store,
    projects: [...others, ...mergedProjects],
    activeWorkspaceId: workspaceId,
    activeProjectId: keepActive ? store.activeProjectId : (mergedProjects[0]?.id ?? null),
    activeFileId: keepActive ? store.activeFileId : null,
  };
}

/** Keep hydrated datasets only when API sha256 still matches (content unchanged). */
function mergeProjectFiles(nextFiles: ProjectFile[], previousFiles?: ProjectFile[]): ProjectFile[] {
  if (!nextFiles.length) return previousFiles ?? nextFiles;
  const previousById = new Map((previousFiles ?? []).map((file) => [file.id, file]));
  return nextFiles.map((file) => {
    const previous = previousById.get(file.id);
    if (
      previous?.dataset
      && previous.sha256
      && file.sha256
      && previous.sha256 === file.sha256
    ) {
      return {
        ...file,
        dataset: previous.dataset,
        mappings: previous.mappings ?? file.mappings,
      };
    }
    return file;
  });
}

/** Replaces the full project list with every project the user can access (any workspace). */
export function mergeUserProjects(store: ProjectStore, projects: Project[]): ProjectStore {
  const previousById = new Map(store.projects.map((project) => [project.id, project]));
  const mergedProjects = projects.map((project) => {
    const previous = previousById.get(project.id);
    return {
      ...project,
      ifrsStandard: project.ifrsStandard ?? previous?.ifrsStandard,
      files: mergeProjectFiles(project.files, previous?.files),
    };
  });
  const keepActive = Boolean(
    store.activeProjectId && mergedProjects.some((project) => project.id === store.activeProjectId),
  );
  const inActiveWorkspace = mergedProjects.filter(
    (project) => String(project.workspaceId ?? '') === String(store.activeWorkspaceId ?? ''),
  );

  return {
    ...store,
    projects: mergedProjects,
    activeProjectId: keepActive
      ? store.activeProjectId
      : (inActiveWorkspace[0]?.id ?? mergedProjects[0]?.id ?? null),
    activeFileId: keepActive ? store.activeFileId : null,
  };
}

export function readProjectStore(): ProjectStore {
  try {
    const parsed = JSON.parse(localStorage.getItem('statlab-projects-v1') || '{}') as Partial<ProjectStore>;
    const workspaces = withSingleMainWorkspace(
      Array.isArray(parsed.workspaces)
        ? parsed.workspaces.filter((item): item is WorkspaceRecord =>
          Boolean(item && typeof item.name === 'string'))
        : [],
    );
    const activeWorkspaceId = workspaces.some((item) => item.workspaceId === parsed.activeWorkspaceId)
      ? parsed.activeWorkspaceId as string
      : (workspaces.find(isMainDefaultWorkspace)?.workspaceId ?? DEFAULT_WORKSPACE_ID);
    const projects = Array.isArray(parsed.projects)
      ? parsed.projects
        .map((project) => parseProject(project, activeWorkspaceId))
        .filter((project): project is Project => Boolean(project))
        .map((project) => ({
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

function extractWorkspaceList(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (Array.isArray(record.workspaces)) return record.workspaces;
    if (Array.isArray(record.data)) return record.data;
    if (Array.isArray(record.results)) return record.results;
  }
  return [];
}

function parseWorkspaceRecord(item: unknown): WorkspaceRecord | null {
  if (!item || typeof item !== 'object') return null;
  const record = item as Record<string, unknown>;
  const workspaceId = readString(record.workspace_id, record.workspaceId, record.id);
  const name = readString(record.name, record.workspace_name, record.workspaceName);
  if (!workspaceId || !name) return null;
  const ownerRaw = record.user_id ?? record.owner_id ?? record.ownerId ?? null;
  const idNum = Number(record.id);
  const accessScope = normalizeAccessScope(
    record.access_scope ?? record.accessScope ?? record.scope ?? record.role,
  );
  return {
    id: Number.isFinite(idNum) ? idNum : undefined,
    workspaceId,
    name,
    createdAt: readString(record.created_at, record.createdAt) || new Date().toISOString(),
    ownerId: ownerRaw == null || ownerRaw === '' ? null : String(ownerRaw),
    isDefault: Boolean(record.is_default ?? record.isDefault) || isMainDefaultWorkspace({ workspaceId, name }),
    accessScope: accessScope ?? undefined,
  };
}

/** Loads workspaces from GET /workspace and merges into the local project store. */
export async function fetchWorkspacesIntoStore(
  local: ProjectStore = readProjectStore(),
): Promise<ProjectStore> {
  const res = await httpService.get('workspace/');
  const workspaces = withSingleMainWorkspace(
    extractWorkspaceList(res)
      .map(parseWorkspaceRecord)
      .filter((item): item is WorkspaceRecord => Boolean(item)),
  );

  const mainId = workspaces.find(isMainDefaultWorkspace)?.workspaceId ?? DEFAULT_WORKSPACE_ID;
  const activeWorkspaceId = workspaces.some((workspace) => workspace.workspaceId === local.activeWorkspaceId)
    ? local.activeWorkspaceId
    : mainId;

  const projects = local.projects.map((project) => ({
    ...project,
    workspaceId: workspaces.some((workspace) => workspace.workspaceId === project.workspaceId)
      ? project.workspaceId
      : mainId,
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

export async function readProjectStoreAsync(
  local: ProjectStore = readProjectStore(),
): Promise<ProjectStore> {
  return fetchWorkspacesIntoStore(local);
}
