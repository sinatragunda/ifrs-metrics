import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Plus, Trash2, Upload, Workflow } from 'lucide-react';
import type { ProjectFile } from '@/lib/workspace-types';
import { httpService } from '@/lib/http-service';
import '@/assets/styles/workflow/WorkflowPipeline.css';

const WORKFLOW_API_BASE = String(import.meta.env.VITE_DATASET_WORKFLOW_API_URL ?? 'dataset_workflow')
  .replace(/^\/+/, '')
  .replace(/\/+$/, '');
const WORKFLOW_TEMPLATE_API_URL = `${WORKFLOW_API_BASE}/template`;

export type WorkflowDatasetOption = {
  id: string;
  name: string;
  projectName: string;
  rows?: number;
  columns?: number;
};

export type WorkflowTemplateOption = {
  id: string;
  value: string;
};

/** @deprecated Prefer WorkflowTemplateOption */
export type PresentationOption = WorkflowTemplateOption;

type StepKind = 'scheduling' | 'input' | 'process' | 'presentation';

type WorkflowNode = {
  id: string;
  kind: StepKind;
  label: string;
  x: number;
  y: number;
  /** Selected /dataset_workflow id for input nodes */
  datasetId: string;
  /** Selected schedulingOptions.id for scheduling nodes */
  schedulingOptionId: string;
  /** Selected presentationOptions.id for presentation nodes */
  presentationOptionId: string;
};

function hasInputSocket(kind: StepKind) {
  // Scheduling is a source-only trigger; Input (and later layers) accept plugs.
  return kind !== 'scheduling';
}

function hasOutputSocket(kind: StepKind) {
  return kind !== 'presentation';
}

function kindLabel(kind: StepKind) {
  if (kind === 'scheduling') return 'Scheduling';
  if (kind === 'input') return 'Input';
  if (kind === 'process') return 'Process';
  return 'Presentation';
}

type WorkflowEdge = {
  id: string;
  from: string;
  to: string;
};

type PipelineRunResult = {
  at: string;
  summary: string;
  steps: { id: string; label: string; detail: string }[];
};

type WorkflowPipelineProps = {
  /** Project dataset versions for Input nodes. */
  datasets?: WorkflowDatasetOption[];
  projectId?: string | null;
  workspaceId?: string | null;
  canRun?: boolean;
  denyReason?: string;
};

type DragNodeState = {
  id: string;
  offsetX: number;
  offsetY: number;
};

type DraftWire = {
  fromId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

const NODE_W = 220;
const NODE_H_EST = 168;
const LAYER_X = { scheduling: 48, input: 320, process: 600, presentation: 880 };
const LAYER_GAP_Y = 28;

function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function stackY(index: number) {
  return 40 + index * (NODE_H_EST + LAYER_GAP_Y);
}

function defaultGraph(): { nodes: WorkflowNode[]; edges: WorkflowEdge[] } {
  const schedulingId = uid('sched');
  const inputId = uid('in');
  const processId = uid('proc');
  const presentationId = uid('pres');
  return {
    nodes: [
      { id: schedulingId, kind: 'scheduling', label: '', x: LAYER_X.scheduling, y: stackY(0), datasetId: '', schedulingOptionId: '', presentationOptionId: '' },
      { id: inputId, kind: 'input', label: '', x: LAYER_X.input, y: stackY(0), datasetId: '', schedulingOptionId: '', presentationOptionId: '' },
      { id: processId, kind: 'process', label: 'Transform / run', x: LAYER_X.process, y: stackY(0), datasetId: '', schedulingOptionId: '', presentationOptionId: '' },
      { id: presentationId, kind: 'presentation', label: '', x: LAYER_X.presentation, y: stackY(0), datasetId: '', schedulingOptionId: '', presentationOptionId: '' },
    ],
    edges: [
      { id: uid('e'), from: schedulingId, to: inputId },
      { id: uid('e'), from: inputId, to: processId },
      { id: uid('e'), from: processId, to: presentationId },
    ],
  };
}

function bezierPath(x1: number, y1: number, x2: number, y2: number) {
  const dx = Math.max(48, Math.abs(x2 - x1) * 0.45);
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
}

function boardPoint(
  board: HTMLDivElement,
  clientX: number,
  clientY: number,
) {
  const box = board.getBoundingClientRect();
  return {
    x: clientX - box.left + board.scrollLeft,
    y: clientY - box.top + board.scrollTop,
  };
}

export function workflowDatasetsFromFiles(
  files: Array<ProjectFile & { projectName?: string }>,
): WorkflowDatasetOption[] {
  return files.map((file) => ({
    id: file.id,
    name: file.name || file.datasetName || 'Untitled dataset',
    projectName: file.projectName || 'Project',
    rows: file.dataset?.rows?.length,
    columns: file.dataset?.columns?.length,
  }));
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function pickString(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return '';
}

function extractDatasetRunList(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  const root = asRecord(payload);
  if (!root) return [];
  for (const key of ['results', 'data', 'datasets', 'files', 'items', 'runs']) {
    const value = root[key];
    if (Array.isArray(value)) return value;
  }
  return [];
}

function normalizeDatasetRunOptions(payload: unknown): WorkflowDatasetOption[] {
  return extractDatasetRunList(payload).flatMap((item, index) => {
    const record = asRecord(item);
    if (!record) return [];
    const id = pickString(record, [
      'id',
      'datasetId',
      'dataset_id',
      'versionId',
      'version_id',
      'datasetVersionId',
      'dataset_version_id',
      'runId',
      'run_id',
    ]) || `run-${index}`;
    const name = pickString(record, [
      'name',
      'datasetName',
      'dataset_name',
      'label',
      'title',
      'roleInAnalysis',
      'role_in_analysis',
    ]) || `Dataset ${index + 1}`;
    const projectName = pickString(record, [
      'projectName',
      'project_name',
      'project',
      'workspaceName',
      'workspace_name',
    ]) || 'Project';
    const rowsRaw = record.rows ?? record.rowCount ?? record.row_count;
    const colsRaw = record.columns ?? record.columnCount ?? record.column_count;
    return [{
      id,
      name,
      projectName,
      rows: typeof rowsRaw === 'number' ? rowsRaw : undefined,
      columns: typeof colsRaw === 'number' ? colsRaw : Array.isArray(colsRaw) ? colsRaw.length : undefined,
    }];
  });
}

function normalizeTemplateOptions(payload: unknown, key: string, fallbackPrefix: string): WorkflowTemplateOption[] {
  const root = asRecord(payload);
  const list = root && Array.isArray(root[key]) ? root[key] as unknown[] : [];
  return list.flatMap((item, index) => {
    const record = asRecord(item);
    if (!record) return [];
    // Backend enum_template uses numeric `id` + string `code` — prefer code for stable values.
    const id = pickString(record, ['code', 'key', 'id']) || `${fallbackPrefix}-${index}`;
    const value = pickString(record, ['value', 'label', 'name', 'title']) || id;
    return [{ id, value }];
  });
}

function nodeTitle(
  node: WorkflowNode,
  datasetById: Map<string, WorkflowDatasetOption>,
  optionMaps?: {
    schedulingById?: Map<string, WorkflowTemplateOption>;
    presentationById?: Map<string, WorkflowTemplateOption>;
  },
) {
  const custom = node.label.trim();
  if (custom) return custom;
  if (node.kind === 'scheduling') {
    return optionMaps?.schedulingById?.get(node.schedulingOptionId)?.value || 'Scheduling';
  }
  if (node.kind === 'input') {
    return datasetById.get(node.datasetId)?.name || 'Input';
  }
  if (node.kind === 'process') return 'Process';
  return optionMaps?.presentationById?.get(node.presentationOptionId)?.value || 'Presentation';
}

/**
 * Interactive node compositor for dataset pipelines.
 * Removable: delete this file + WorkflowPipeline.css + Workspace "Workflow" tab wiring.
 */
export function WorkflowPipeline({
  datasets: datasetsProp = [],
  projectId,
  workspaceId,
  canRun = true,
  denyReason,
}: WorkflowPipelineProps) {
  const initial = useMemo(() => defaultGraph(), []);
  const [nodes, setNodes] = useState<WorkflowNode[]>(initial.nodes);
  const [edges, setEdges] = useState<WorkflowEdge[]>(initial.edges);
  const [busy, setBusy] = useState(false);
  const [runResult, setRunResult] = useState<PipelineRunResult | null>(null);
  const [error, setError] = useState('');
  const [schedulingOptions, setSchedulingOptions] = useState<WorkflowTemplateOption[]>([]);
  const [presentationOptions, setPresentationOptions] = useState<WorkflowTemplateOption[]>([]);
  const [templateLoading, setTemplateLoading] = useState(false);
  const [templateError, setTemplateError] = useState('');
  const [dragNode, setDragNode] = useState<DragNodeState | null>(null);
  const [draftWire, setDraftWire] = useState<DraftWire | null>(null);
  const [paths, setPaths] = useState<{ id: string; d: string }[]>([]);
  const [boardSize, setBoardSize] = useState({ w: 900, h: 480 });

  const boardRef = useRef<HTMLDivElement>(null);
  const dragNodeRef = useRef<DragNodeState | null>(null);
  const draftWireRef = useRef<DraftWire | null>(null);

  const datasets = datasetsProp;

  const schedulingNodes = useMemo(() => nodes.filter((n) => n.kind === 'scheduling'), [nodes]);
  const inputNodes = useMemo(() => nodes.filter((n) => n.kind === 'input'), [nodes]);
  const processNodes = useMemo(() => nodes.filter((n) => n.kind === 'process'), [nodes]);
  const presentationNode = useMemo(() => nodes.find((n) => n.kind === 'presentation') ?? null, [nodes]);
  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const datasetById = useMemo(
    () => new Map(datasets.map((dataset) => [dataset.id, dataset])),
    [datasets],
  );
  const schedulingById = useMemo(
    () => new Map(schedulingOptions.map((option) => [option.id, option])),
    [schedulingOptions],
  );
  const presentationById = useMemo(
    () => new Map(presentationOptions.map((option) => [option.id, option])),
    [presentationOptions],
  );
  const titleMaps = useMemo(
    () => ({ schedulingById, presentationById }),
    [schedulingById, presentationById],
  );

  useEffect(() => {
    let cancelled = false;
    setTemplateLoading(true);
    setTemplateError('');
    httpService
      .get(WORKFLOW_TEMPLATE_API_URL, {
        notifyError: false,
        showLoading: false,
        query: {
          project_id: projectId || undefined,
          workspace_id: workspaceId || undefined,
        },
      })
      .then((payload) => {
        if (cancelled) return;
        setSchedulingOptions(normalizeTemplateOptions(payload, 'schedulingOptions', 'scheduling'));
        setPresentationOptions(normalizeTemplateOptions(payload, 'presentationOptions', 'presentation'));
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setSchedulingOptions([]);
        setPresentationOptions([]);
        setTemplateError(
          err instanceof Error ? err.message.replace(/^HTTP\s+/, '') : 'Failed to load workflow template.',
        );
      })
      .finally(() => {
        if (!cancelled) setTemplateLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, workspaceId]);

  const updateNode = (id: string, patch: Partial<WorkflowNode>) => {
    setNodes((current) => current.map((node) => (node.id === id ? { ...node, ...patch } : node)));
    setRunResult(null);
  };

  const addSchedulingNode = () => {
    const index = schedulingNodes.length;
    const next: WorkflowNode = {
      id: uid('sched'),
      kind: 'scheduling',
      label: '',
      x: LAYER_X.scheduling,
      y: stackY(index),
      datasetId: '',
      schedulingOptionId: '',
      presentationOptionId: '',
    };
    setNodes((current) => [...current, next]);
    setRunResult(null);
  };

  const addInputNode = () => {
    const index = inputNodes.length;
    const next: WorkflowNode = {
      id: uid('in'),
      kind: 'input',
      label: '',
      x: LAYER_X.input,
      y: stackY(index),
      datasetId: '',
      schedulingOptionId: '',
      presentationOptionId: '',
    };
    setNodes((current) => [...current, next]);
    setRunResult(null);
  };

  const addProcessNode = () => {
    const index = processNodes.length;
    const next: WorkflowNode = {
      id: uid('proc'),
      kind: 'process',
      label: `Process ${index + 1}`,
      x: LAYER_X.process,
      y: stackY(index),
      datasetId: '',
      schedulingOptionId: '',
      presentationOptionId: '',
    };
    setNodes((current) => [...current, next]);
    setRunResult(null);
  };

  const removeNode = (id: string) => {
    const target = nodeById.get(id);
    if (!target || target.kind === 'presentation') return;
    if (target.kind === 'input' && inputNodes.length <= 1) {
      setError('Keep at least one data input node.');
      return;
    }
    if (target.kind === 'process' && processNodes.length <= 1) {
      setError('Keep at least one process node.');
      return;
    }
    setError('');
    setNodes((current) => current.filter((node) => node.id !== id));
    setEdges((current) => current.filter((edge) => edge.from !== id && edge.to !== id));
    setRunResult(null);
  };

  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;

  const connect = useCallback((fromId: string, toId: string) => {
    if (fromId === toId) return;
    const from = nodesRef.current.find((node) => node.id === fromId);
    const to = nodesRef.current.find((node) => node.id === toId);
    if (!from || !to) return;
    if (!hasOutputSocket(from.kind) || !hasInputSocket(to.kind)) return;
    // Scheduling → Input → Process → Presentation (and process may chain).
    if (from.kind === 'scheduling' && to.kind !== 'input') return;
    if (from.kind === 'input' && to.kind !== 'process' && to.kind !== 'presentation') return;
    if (from.kind === 'process' && to.kind !== 'presentation' && to.kind !== 'process') return;
    setEdges((current) => {
      if (current.some((edge) => edge.from === fromId && edge.to === toId)) return current;
      return [...current, { id: uid('e'), from: fromId, to: toId }];
    });
    setRunResult(null);
  }, []);

  const runPipeline = () => {
    if (!canRun) {
      setError(denyReason || 'You do not have permission to run workflows.');
      return;
    }
    setError('');
    const missingSchedule = schedulingNodes.find((node) => !node.schedulingOptionId);
    if (missingSchedule) {
      setError(`Choose a scheduling option on “${nodeTitle(missingSchedule, datasetById, titleMaps)}”.`);
      return;
    }
    const missingInput = inputNodes.find((node) => !node.datasetId);
    if (missingInput) {
      setError(`Choose a dataset run on “${nodeTitle(missingInput, datasetById, titleMaps)}”.`);
      return;
    }
    if (!presentationNode) {
      setError('Presentation node is missing.');
      return;
    }
    if (!presentationNode.presentationOptionId) {
      setError('Choose a presentation option on the Presentation node.');
      return;
    }

    const inbound = new Map<string, string[]>();
    for (const edge of edges) {
      const list = inbound.get(edge.to) || [];
      list.push(edge.from);
      inbound.set(edge.to, list);
    }

    setBusy(true);
    window.setTimeout(() => {
      const trail = [...schedulingNodes, ...inputNodes, ...processNodes, presentationNode].map((node) => {
        if (node.kind === 'scheduling') {
          const option = schedulingById.get(node.schedulingOptionId);
          return {
            id: node.id,
            label: nodeTitle(node, datasetById, titleMaps),
            detail: option
              ? `Schedule · ${option.value} (no inbound plug)`
              : 'Scheduling option missing',
          };
        }
        if (node.kind === 'input') {
          const dataset = datasetById.get(node.datasetId);
          const sources = (inbound.get(node.id) || [])
            .map((id) => {
              const source = nodeById.get(id);
              return source ? nodeTitle(source, datasetById, titleMaps) : '';
            })
            .filter(Boolean);
          return {
            id: node.id,
            label: nodeTitle(node, datasetById, titleMaps),
            detail: [
              dataset
                ? `${dataset.name} (${dataset.projectName})${dataset.rows != null ? ` · ${dataset.rows} rows` : ''}`
                : 'Source dataset missing',
              sources.length ? `Fed by ${sources.map((label) => `“${label}”`).join(', ')}` : null,
            ].filter(Boolean).join(' · '),
          };
        }
        if (node.kind === 'presentation') {
          const option = presentationById.get(node.presentationOptionId);
          const sources = (inbound.get(node.id) || [])
            .map((id) => {
              const source = nodeById.get(id);
              return source ? nodeTitle(source, datasetById, titleMaps) : '';
            })
            .filter(Boolean);
          return {
            id: node.id,
            label: nodeTitle(node, datasetById, titleMaps),
            detail: [
              option ? `Option · ${option.value}` : 'Presentation option missing',
              sources.length ? `Fed by ${sources.map((label) => `“${label}”`).join(', ')}` : null,
            ].filter(Boolean).join(' · '),
          };
        }
        const sources = (inbound.get(node.id) || [])
          .map((id) => {
            const source = nodeById.get(id);
            return source ? nodeTitle(source, datasetById, titleMaps) : '';
          })
          .filter(Boolean);
        return {
          id: node.id,
          label: nodeTitle(node, datasetById, titleMaps),
          detail: sources.length
            ? `Fed by ${sources.map((label) => `“${label}”`).join(', ')}`
            : 'No inbound connection',
        };
      });

      setRunResult({
        at: new Date().toISOString(),
        summary: `Presented ${schedulingNodes.length} schedule${schedulingNodes.length === 1 ? '' : 's'} · ${inputNodes.length} input${inputNodes.length === 1 ? '' : 's'} through ${processNodes.length} process node${processNodes.length === 1 ? '' : 's'}.`,
        steps: trail,
      });
      setBusy(false);
    }, 420);
  };

  const measureWires = useCallback(() => {
    const board = boardRef.current;
    if (!board) return;
    const box = board.getBoundingClientRect();
    const next = edges.map((edge) => {
      const fromEl = board.querySelector(`[data-node-id="${edge.from}"] .wf-sock-out`) as HTMLElement | null;
      const toEl = board.querySelector(`[data-node-id="${edge.to}"] .wf-sock-in`) as HTMLElement | null;
      if (!fromEl || !toEl) return null;
      const a = fromEl.getBoundingClientRect();
      const b = toEl.getBoundingClientRect();
      const x1 = a.left + a.width / 2 - box.left + board.scrollLeft;
      const y1 = a.top + a.height / 2 - box.top + board.scrollTop;
      const x2 = b.left + b.width / 2 - box.left + board.scrollLeft;
      const y2 = b.top + b.height / 2 - box.top + board.scrollTop;
      return { id: edge.id, d: bezierPath(x1, y1, x2, y2) };
    }).filter(Boolean) as { id: string; d: string }[];
    setPaths(next);

    const maxX = Math.max(board.clientWidth, ...nodes.map((n) => n.x + NODE_W + 80));
    const maxY = Math.max(board.clientHeight, ...nodes.map((n) => n.y + NODE_H_EST + 80));
    setBoardSize({ w: maxX, h: maxY });
  }, [edges, nodes]);

  useEffect(() => {
    measureWires();
    const board = boardRef.current;
    if (!board) return;
    const observer = new ResizeObserver(measureWires);
    observer.observe(board);
    window.addEventListener('resize', measureWires);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measureWires);
    };
  }, [measureWires, runResult]);

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const board = boardRef.current;
      if (!board) return;

      const activeDrag = dragNodeRef.current;
      if (activeDrag) {
        const point = boardPoint(board, event.clientX, event.clientY);
        const x = Math.max(8, point.x - activeDrag.offsetX);
        const y = Math.max(8, point.y - activeDrag.offsetY);
        setNodes((current) => current.map((node) => (
          node.id === activeDrag.id ? { ...node, x, y } : node
        )));
        return;
      }

      const draft = draftWireRef.current;
      if (draft) {
        const point = boardPoint(board, event.clientX, event.clientY);
        const next = { ...draft, x2: point.x, y2: point.y };
        draftWireRef.current = next;
        setDraftWire(next);
      }
    };

    const onUp = (event: PointerEvent) => {
      if (dragNodeRef.current) {
        dragNodeRef.current = null;
        setDragNode(null);
        measureWires();
      }

      const draft = draftWireRef.current;
      if (draft) {
        const hit = document.elementFromPoint(event.clientX, event.clientY);
        const target = hit?.closest?.('[data-sock-in]') as HTMLElement | null;
        const toId = target?.getAttribute('data-node-id');
        if (toId) connect(draft.fromId, toId);
        draftWireRef.current = null;
        setDraftWire(null);
        measureWires();
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [connect, measureWires]);

  const startNodeDrag = (event: React.PointerEvent, id: string) => {
    if ((event.target as HTMLElement).closest('button, input, select, .wf-sock')) return;
    const board = boardRef.current;
    const node = nodeById.get(id);
    if (!board || !node) return;
    event.preventDefault();
    const point = boardPoint(board, event.clientX, event.clientY);
    const next = { id, offsetX: point.x - node.x, offsetY: point.y - node.y };
    dragNodeRef.current = next;
    setDragNode(next);
  };

  const startWireDrag = (event: React.PointerEvent, fromId: string) => {
    const board = boardRef.current;
    if (!board) return;
    event.preventDefault();
    event.stopPropagation();
    const point = boardPoint(board, event.clientX, event.clientY);
    const sock = event.currentTarget as HTMLElement;
    const box = board.getBoundingClientRect();
    const sockBox = sock.getBoundingClientRect();
    const x1 = sockBox.left + sockBox.width / 2 - box.left + board.scrollLeft;
    const y1 = sockBox.top + sockBox.height / 2 - box.top + board.scrollTop;
    const next = { fromId, x1, y1, x2: point.x, y2: point.y };
    draftWireRef.current = next;
    setDraftWire(next);
  };

  return (
    <section className="wf-panel" data-testid="workflow-pipeline">
      <header className="wf-toolbar">
        <div>
          <p className="wf-kicker"><Workflow size={13} /> Node compositor</p>
          <h2 className="wf-title">Dataset workflow</h2>
          <p className="wf-hint">Drag nodes to move. Drag an output plug onto an input plug to wire layers.</p>
        </div>
        <div className="wf-toolbar-actions">
          <button type="button" className="wf-btn wf-btn-ghost" onClick={addSchedulingNode}>
            <Plus size={14} /> Scheduling
          </button>
          <button type="button" className="wf-btn wf-btn-ghost" onClick={addInputNode}>
            <Plus size={14} /> Input
          </button>
          <button type="button" className="wf-btn wf-btn-ghost" onClick={addProcessNode}>
            <Plus size={14} /> Process
          </button>
          <button
            type="button"
            className="wf-btn wf-btn-primary"
            onClick={runPipeline}
            disabled={busy || !canRun}
            title={canRun ? undefined : denyReason}
          >
            <Play size={14} /> {busy ? 'Running…' : 'Run pipeline'}
          </button>
        </div>
      </header>

      {!datasets.length && (
        <div className="wf-empty">
          <Upload size={16} />
          <p>Import a dataset in Data & explore to populate Input dropdowns.</p>
        </div>
      )}

      {!templateLoading && templateError && (
        <div className="wf-error" role="alert">
          <span>Could not load /{WORKFLOW_TEMPLATE_API_URL}: {templateError}</span>
          <button type="button" onClick={() => setTemplateError('')} aria-label="Dismiss">×</button>
        </div>
      )}

      {error && (
        <div className="wf-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} aria-label="Dismiss">×</button>
        </div>
      )}

      <div className="wf-board" ref={boardRef} aria-label="Workflow node graph">
        <svg
          className="wf-wires"
          width={boardSize.w}
          height={boardSize.h}
          aria-hidden="true"
        >
          {paths.map((path) => (
            <path key={path.id} d={path.d} className="wf-wire" />
          ))}
          {draftWire && (
            <path
              d={bezierPath(draftWire.x1, draftWire.y1, draftWire.x2, draftWire.y2)}
              className="wf-wire wf-wire-draft"
            />
          )}
        </svg>

        {nodes.map((node) => (
          <article
            key={node.id}
            className={`wf-node wf-node-${node.kind}${dragNode?.id === node.id ? ' is-dragging' : ''}`}
            data-node-id={node.id}
            style={{ transform: `translate(${node.x}px, ${node.y}px)` }}
          >
            <header
              className="wf-node-header"
              onPointerDown={(event) => startNodeDrag(event, node.id)}
            >
              <span>{kindLabel(node.kind)}</span>
              {node.kind !== 'presentation' && (
                <button
                  type="button"
                  className="wf-node-remove"
                  onClick={() => removeNode(node.id)}
                  aria-label={`Remove ${node.label || kindLabel(node.kind)}`}
                >
                  <Trash2 size={12} />
                </button>
              )}
            </header>

            <div className="wf-node-body">
              {node.kind === 'input' ? (
                <>
                  <label className="wf-field">
                    <span>Optional name</span>
                    <input
                      value={node.label}
                      placeholder="Optional"
                      onChange={(event) => updateNode(node.id, { label: event.target.value })}
                    />
                  </label>
                  <label className="wf-field">
                    <span>Dataset</span>
                    <select
                      value={node.datasetId}
                      onChange={(event) => updateNode(node.id, { datasetId: event.target.value })}
                      disabled={!datasets.length}
                    >
                      <option value="">Select dataset…</option>
                      {datasets.map((dataset) => (
                        <option key={dataset.id} value={dataset.id}>
                          {dataset.name}{dataset.projectName ? ` · ${dataset.projectName}` : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              ) : node.kind === 'scheduling' ? (
                <>
                  <label className="wf-field">
                    <span>Optional name</span>
                    <input
                      value={node.label}
                      placeholder="Optional"
                      onChange={(event) => updateNode(node.id, { label: event.target.value })}
                    />
                  </label>
                  <label className="wf-field">
                    <span>Scheduling</span>
                    <select
                      value={node.schedulingOptionId}
                      onChange={(event) => updateNode(node.id, { schedulingOptionId: event.target.value })}
                      disabled={templateLoading || !schedulingOptions.length}
                    >
                      <option value="">
                        {templateLoading ? 'Loading…' : 'Select scheduling…'}
                      </option>
                      {schedulingOptions.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.value}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              ) : node.kind === 'presentation' ? (
                <>
                  <label className="wf-field">
                    <span>Optional name</span>
                    <input
                      value={node.label}
                      placeholder="Optional"
                      onChange={(event) => updateNode(node.id, { label: event.target.value })}
                    />
                  </label>
                  <label className="wf-field">
                    <span>Presentation</span>
                    <select
                      value={node.presentationOptionId}
                      onChange={(event) => updateNode(node.id, { presentationOptionId: event.target.value })}
                      disabled={templateLoading || !presentationOptions.length}
                    >
                      <option value="">
                        {templateLoading ? 'Loading…' : 'Select presentation…'}
                      </option>
                      {presentationOptions.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.value}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              ) : (
                <label className="wf-field">
                  <span>Name</span>
                  <input
                    value={node.label}
                    onChange={(event) => updateNode(node.id, { label: event.target.value })}
                  />
                </label>
              )}

              {node.kind === 'scheduling' && (
                <p className="wf-node-note">Source trigger — no input plug. Wire into Input.</p>
              )}
              {node.kind === 'process' && (
                <p className="wf-node-note">Receives vertical inputs from the left layer.</p>
              )}
              {node.kind === 'presentation' && (
                <p className="wf-node-note">Final presentation — options from /dataset_workflow/template.</p>
              )}
            </div>

            {hasInputSocket(node.kind) && (
              <button
                type="button"
                className="wf-sock wf-sock-in"
                data-sock-in=""
                data-node-id={node.id}
                aria-label={`Input plug for ${node.label || kindLabel(node.kind)}`}
                title="Drop a wire here"
              />
            )}
            {hasOutputSocket(node.kind) && (
              <button
                type="button"
                className="wf-sock wf-sock-out"
                data-sock-out=""
                data-node-id={node.id}
                aria-label={`Output plug for ${node.label || kindLabel(node.kind)}`}
                title="Drag to connect"
                onPointerDown={(event) => startWireDrag(event, node.id)}
              />
            )}
          </article>
        ))}
      </div>

      {runResult && (
        <div className="wf-results" data-testid="workflow-results">
          <div className="wf-results-head">
            <h3>Viewer</h3>
            <span>{new Date(runResult.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
          <p>{runResult.summary}</p>
          <ol>
            {runResult.steps.map((item) => (
              <li key={item.id}>
                <strong>{item.label}</strong>
                <span>{item.detail}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
