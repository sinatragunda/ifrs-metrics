import { useState } from 'react';
import { ArrowDownToLine, FileSpreadsheet, Filter, Upload, X } from 'lucide-react';
import type { Dataset } from '@/lib/workspace-types';

type DatasetPreviewCardProps = {
  dataset: Dataset;
  visibleRows: Dataset['rows'];
  appliedFilter: { field: string; op: string; value: string } | null;
  resultsCount: number;
  canUpdateFile?: boolean;
  updateBusy?: boolean;
  onActiveTabChange: (tab: 'data' | 'results') => void;
  onClearFilter: () => void;
  onDatasetChange: (dataset: Dataset) => void;
  onUpdateFile?: () => void;
  onDownload?: () => void;
  onError: (message: string) => void;
};

export function DatasetPreviewCard({
  dataset,
  visibleRows,
  appliedFilter,
  resultsCount,
  canUpdateFile = false,
  updateBusy = false,
  onActiveTabChange,
  onClearFilter,
  onDatasetChange,
  onUpdateFile,
  onDownload,
  onError,
}: DatasetPreviewCardProps) {
  const columns = dataset?.columns ?? [];
  const rows = visibleRows ?? [];
  const datasetRows = dataset?.rows ?? [];
  const [editingColumnIndex, setEditingColumnIndex] = useState<number | null>(null);
  const [editingCell, setEditingCell] = useState<{ rowIndex: number; columnName: string } | null>(null);
  const [editValue, setEditValue] = useState('');

  const cancelEdit = () => {
    setEditingColumnIndex(null);
    setEditingCell(null);
    setEditValue('');
  };

  const startColumnEdit = (columnIndex: number) => {
    if (!canUpdateFile) return;
    setEditingCell(null);
    setEditingColumnIndex(columnIndex);
    setEditValue(columns[columnIndex]?.name ?? '');
  };

  const saveColumnEdit = () => {
    if (editingColumnIndex === null) return;
    const currentColumn = columns[editingColumnIndex];
    if (!currentColumn) return;
    const nextName = editValue.trim();

    if (!nextName) {
      onError('Column name cannot be empty.');
      cancelEdit();
      return;
    }

    if (columns.some((column, index) => index !== editingColumnIndex && column.name === nextName)) {
      onError('Column names must be unique.');
      cancelEdit();
      return;
    }

    const nextColumns = columns.map((column, index) =>
      index === editingColumnIndex ? { ...column, name: nextName } : column,
    );
    const nextRows = datasetRows.map((row) => {
      const entries = columns.map((column, index) => [
        index === editingColumnIndex ? nextName : column.name,
        row[column.name],
      ] as const);
      return Object.fromEntries(entries);
    });

    onDatasetChange({ ...dataset, name: dataset?.name || 'Dataset', columns: nextColumns, rows: nextRows });
    cancelEdit();
  };

  const startCellEdit = (rowIndex: number, columnName: string) => {
    if (!canUpdateFile) return;
    setEditingColumnIndex(null);
    setEditingCell({ rowIndex, columnName });
    const value = rows[rowIndex]?.[columnName];
    setEditValue(value === null || value === undefined ? '' : String(value));
  };

  const saveCellEdit = () => {
    if (!editingCell) return;
    const column = columns.find((item) => item.name === editingCell.columnName);
    if (!column) return;

    const sourceRow = rows[editingCell.rowIndex];
    const datasetRowIndex = sourceRow ? datasetRows.indexOf(sourceRow) : -1;
    if (datasetRowIndex < 0) {
      cancelEdit();
      return;
    }

    let nextValue: string | number | null = editValue;
    if (column.type === 'number') {
      const trimmed = editValue.trim();
      if (!trimmed) nextValue = null;
      else {
        const parsed = Number(trimmed);
        if (Number.isNaN(parsed)) {
          onError(`"${trimmed}" is not a valid number for ${column.name}.`);
          cancelEdit();
          return;
        }
        nextValue = parsed;
      }
    } else if (!editValue.trim()) {
      nextValue = null;
    }

    const nextRows = datasetRows.map((row, rowIndex) =>
      rowIndex === datasetRowIndex ? { ...row, [editingCell.columnName]: nextValue } : row,
    );
    onDatasetChange({ ...dataset, name: dataset?.name || 'Dataset', columns, rows: nextRows });
    cancelEdit();
  };

  return (
    <section className="stat-card overflow-hidden appear">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d2dfe3] px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-[#dcece8] text-[#147b69]">
            <FileSpreadsheet size={17}/>
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#142a3d]">Dataset preview</h2>
            <p className="text-[11px] text-[#64748b]">
              {dataset?.name || 'Dataset'} <span className="px-1">·</span> {appliedFilter ? `${rows.length} filtered rows` : 'All rows'}
            </p>
            <p className="text-[11px] text-[#64748b]">
              {dataset?.version_number || 'Version'} <span className="px-1">·</span> {appliedFilter ? `${rows.length} filtered rows` : 'All rows'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 rounded-lg bg-[#e7edef] p-1">
            <button data-testid="tab-data" onClick={() => onActiveTabChange('data')} className="rounded-md bg-[#ffffff] px-3 py-1.5 text-[11px] font-semibold text-[#147b69] shadow-sm">Data</button>
            <button data-testid="tab-results" onClick={() => onActiveTabChange('results')} className="rounded-md px-3 py-1.5 text-[11px] text-[#64748b] hover:text-[#147b69]">Results {resultsCount > 0 && `(${resultsCount})`}</button>
          </div>
          {onUpdateFile && (
            <button
              type="button"
              data-testid="button-update-file"
              onClick={onUpdateFile}
              disabled={!canUpdateFile || updateBusy}
              className="btn-secondary !px-2.5 !py-1.5 !text-[11px] disabled:opacity-50"
              title={canUpdateFile ? 'Reupload and replace this dataset file' : 'Open a project file to update it'}
            >
              <Upload size={13}/>
              {updateBusy ? 'Reading…' : 'Update file'}
            </button>
          )}
          {onDownload && (
            <button
              type="button"
              data-testid="button-download-dataset"
              onClick={onDownload}
              className="btn-primary !px-2.5 !py-1.5 !text-[11px]"
              title="Download this dataset as CSV"
            >
              <ArrowDownToLine size={13}/>
              Download
            </button>
          )}
        </div>
      </div>
      <div className="fine-grid border-b border-[#e7edef] px-5 py-3">
        <div className="flex items-center gap-2 overflow-x-auto">
          {columns.map((column, index) => (
            <div key={column.name} data-testid={`field-chip-${index}`} className="flex shrink-0 items-center gap-2 rounded-md border border-[#d2dfe3] bg-[#ffffff]/95 px-2.5 py-1.5">
              <span className={`h-1.5 w-1.5 rounded-full ${column.type === 'number' ? 'bg-[#147b69]' : 'bg-[#52687a]'}`}/>
              <span className="mono text-[10px] text-[#40596b]">{column.name}</span>
              <span className="text-[9px] uppercase text-[#64748b]">{column.type === 'number' ? '123' : 'abc'}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto">
        {rows.length ? (
          <table className="w-full min-w-[680px] border-collapse text-left">
            <thead>
              <tr className="bg-[#f4f8f8]">
                {columns.map((column, columnIndex) => (
                  <th key={column.name} className="border-b border-[#d2dfe3] px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[.1em] text-[#64748b]">
                    {editingColumnIndex === columnIndex ? (
                      <input
                        autoFocus
                        value={editValue}
                        onChange={(event) => setEditValue(event.target.value)}
                        onBlur={saveColumnEdit}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') saveColumnEdit();
                          if (event.key === 'Escape') cancelEdit();
                        }}
                        className="w-full rounded border border-[#b9cbd1] bg-white px-2 py-1 text-[11px] font-semibold uppercase tracking-[.08em] text-[#142a3d]"
                      />
                    ) : (
                      <button
                        type="button"
                        onDoubleClick={() => startColumnEdit(columnIndex)}
                        className={`text-left ${canUpdateFile ? 'cursor-text' : 'cursor-default'}`}
                        title={canUpdateFile ? 'Double-click to rename' : undefined}
                      >
                        {column.name}
                      </button>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 12).map((row, rowIndex) => (
                <tr data-testid={`row-dataset-${rowIndex}`} key={rowIndex} className="border-b border-[#e7edef] last:border-0 hover:bg-[#f4f8f8]">
                  {columns.map((column) => {
                    const isEditing = editingCell?.rowIndex === rowIndex && editingCell.columnName === column.name;
                    return (
                      <td data-testid={`cell-${rowIndex}-${column.name}`} key={column.name} className={`px-4 py-2.5 text-xs ${column.type === 'number' ? 'mono text-[#40596b]' : 'text-[#40596b]'}`}>
                        {isEditing ? (
                          <input
                            autoFocus
                            value={editValue}
                            onChange={(event) => setEditValue(event.target.value)}
                            onBlur={saveCellEdit}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') saveCellEdit();
                              if (event.key === 'Escape') cancelEdit();
                            }}
                            className="w-full rounded border border-[#b9cbd1] bg-white px-2 py-1 text-xs text-[#142a3d]"
                          />
                        ) : (
                          <button
                            type="button"
                            onDoubleClick={() => startCellEdit(rowIndex, column.name)}
                            className={`w-full text-left ${canUpdateFile ? 'cursor-text' : 'cursor-default'}`}
                            title={canUpdateFile ? 'Double-click to edit' : undefined}
                          >
                            {row[column.name] === null || row[column.name] === undefined
                              ? <span className="text-[#94a3b8]">Missing</span>
                              : String(row[column.name])}
                          </button>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div data-testid="empty-filter" className="p-10 text-center">
            <div className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-[#eef4f6] text-[#64748b]"><Filter size={18}/></div>
            <p className="mt-3 text-sm font-semibold text-[#142a3d]">No rows match this filter</p>
            <button data-testid="button-clear-filter" onClick={onClearFilter} className="btn-ghost mt-2">Clear filter</button>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e7edef] px-5 py-3 text-[10px] text-[#64748b]">
        <span>Showing {Math.min(12, rows.length)} of {rows.length} rows</span>
        {appliedFilter && <button data-testid="button-remove-filter" onClick={onClearFilter} className="btn-ghost !px-2 !py-1"><X size={12}/> Remove filter</button>}
      </div>
    </section>
  );
}
