export type Field = { name: string; type: string };

export type Dataset = {
    name: string;
    columns: Field[];
    versio_number: number;
    rows: Record<string, string | number | null>[];
};

export type IFRS_STANDARD = {
    id: number;
    code: string;
    value:string
}

export type AnalysisResult = {
    id: string;
    title: string;
    summary: string;
    values: Record<string, unknown>;
    createdAt: string;
};

export type ChatMessage = { role: 'user' | 'assistant'; text: string };

export type Saved = {
    dataset: Dataset;
    results: AnalysisResult[];
    messages: ChatMessage[];
};

export type ProjectFile = {
    id: string;
    /** Display name in the sidebar — from API `datasetName` + `label`, or local import name. */
    name: string;
    importedAt: string;
    /** Present for locally imported files; API-listed files may omit until content is loaded. */
    dataset?: Dataset;
    mappings?: { source: string; target: string }[];
    datasetId?: string | number;
    datasetName?: string;
    label?: string;
    versionId?: string | number;
    kind?: string;
    storagePath?: string;
    /** Presigned download URL from GET /projects `files[].fileLink`. */
    fileLink?: string;
    sha256?: string;
    size?: number;
};

export type Project = {
    id: string;
    name: string;
    createdAt: string;
    ifrsStandard?: IFRS_STANDARD;
    workspaceId?: string;
    ownerId?: string;
    ownerName?: string;
    files: ProjectFile[];
};
export type ProjectRequest = {
    name: string;
    standard?: IFRS_STANDARD;
    workspaceId?: string;
};

export type WorkspaceRecord = {
    id?: number;
    name: string;
    workspaceId?: string
    createdAt?: string;
    isDefault?: boolean;
    ownerId?: string | null;
    /** From GET /workspace `access_scope` (viewer | editor | read_write | admin). */
    accessScope?: 'viewer' | 'editor' | 'read_write' | 'admin';
};

export type ProjectStore = {
    projects: Project[];
    activeProjectId: string | null;
    activeFileId: string | null;
    workspaces: WorkspaceRecord[];
    activeWorkspaceId: string | undefined;
};

export type CheckoutDraft = {
    plan: 'fortnight' | 'monthly';
    lightSupport: 'fortnight' | 'monthly' | null;
    dedicatedSupport: 'fortnight' | 'monthly' | null;
};


export const DEFAULT_WORKSPACE_ID = 'main';

/** Client-side placeholder used only when GET /workspace has no main workspace. */
export const DEFAULT_WORKSPACE: WorkspaceRecord = {
    id: 0,
    name: 'main',
    workspaceId: 'main',
    createdAt: new Date(0).toISOString(),
    isDefault: true,
    accessScope: 'admin',
};

export function isMainDefaultWorkspace(workspace: Pick<WorkspaceRecord, 'workspaceId' | 'name' | 'isDefault'>): boolean {
    const id = String(workspace.workspaceId ?? '').trim().toLowerCase();
    const name = String(workspace.name ?? '').trim().toLowerCase();
    return id === DEFAULT_WORKSPACE_ID || name === 'main';
}

/** True for the synthetic local placeholder (not a server-backed main workspace). */
export function isClientDummyMainWorkspace(workspace: WorkspaceRecord): boolean {
    return (
        workspace.isDefault === true
        && String(workspace.workspaceId ?? '') === DEFAULT_WORKSPACE_ID
        && (workspace.id === 0 || workspace.createdAt === new Date(0).toISOString())
    );
}

/** Keep a single main default: use API main when present, otherwise insert the dummy. */
export function withSingleMainWorkspace(workspaces: WorkspaceRecord[]): WorkspaceRecord[] {
    const withoutDummy = workspaces.filter((workspace) => !isClientDummyMainWorkspace(workspace));
    const mainIndex = withoutDummy.findIndex(isMainDefaultWorkspace);
    if (mainIndex >= 0) {
        return withoutDummy.map((workspace, index) => ({
            ...workspace,
            isDefault: index === mainIndex,
        }));
    }
    return [{ ...DEFAULT_WORKSPACE }, ...withoutDummy];
}