export type Field = { name: string; type: string };

export type Dataset = {
    name: string;
    columns: Field[];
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
    name: string;
    importedAt: string;
    dataset: Dataset;
    mappings: { source: string; target: string }[];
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

export const DEFAULT_WORKSPACE: WorkspaceRecord = {
    id: 0,
    name: 'Main workspace',
    workspaceId: 'main',
    createdAt: new Date(0).toISOString(),
    isDefault: true,
};