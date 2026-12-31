'use client';
import { useMemo, useState } from 'react';
import type { SSEEventMap } from '@/lib/compiler/events';
import type { FileDiff, FileDiffStatus } from '@/lib/compiler/diff';
import { diffCompiledFiles } from '@/lib/compiler/diff';

const STATUS_LABEL: Record<FileDiffStatus, string> = {
  added: 'Added',
  removed: 'Removed',
  modified: 'Modified',
  unchanged: 'Unchanged',
};

const STATUS_DOT_CLASS: Record<FileDiffStatus, string> = {
  added: 'text-success',
  removed: 'text-danger',
  modified: 'text-warning',
  unchanged: 'text-text-disabled',
};

const STATUS_TEXT_CLASS: Record<FileDiffStatus, string> = {
  added: 'text-success font-semibold',
  removed: 'text-danger font-semibold',
  modified: 'text-warning font-semibold',
  unchanged: 'text-text-muted',
};

export interface CompileDiffViewProps {
  previous: SSEEventMap['done'] | null;
  current: SSEEventMap['done'];
}

export function CompileDiffView({ previous, current }: CompileDiffViewProps): React.JSX.Element {
  const fileDiffs = useMemo<FileDiff[]>(
    () => diffCompiledFiles(previous?.files ?? null, current.files),
    [previous, current]
  );
  const changedCount = useMemo(
    () => fileDiffs.filter((f) => f.status !== 'unchanged').length,
    [fileDiffs]
  );
  const [activePath, setActivePath] = useState<string | null>(null);
  const activeDiff = useMemo(() => {
    const firstChanged = fileDiffs.find((f) => f.status !== 'unchanged');
    const path = activePath ?? firstChanged?.path ?? fileDiffs[0]?.path ?? null;
    return fileDiffs.find((f) => f.path === path) ?? null;
  }, [fileDiffs, activePath]);

  if (!previous) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-text-muted">
        Compile once more to see what changed since the last run.
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-surface-modal">
      <div className="flex items-center justify-between border-b border-border-default bg-surface px-3 py-1.5">
        <span className="text-xs text-text-secondary">
          {changedCount === 0
            ? 'No files changed from baseline'
            : `${changedCount} file${changedCount === 1 ? '' : 's'} changed from baseline`}
        </span>
      </div>
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-border-default bg-surface px-2 py-1.5">
        {fileDiffs.map((file) => {
          const isActive = (activeDiff?.path ?? '') === file.path;
          return (
            <button
              key={file.path}
              type="button"
              onClick={() => setActivePath(file.path)}
              className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-xs transition ${
                isActive
                  ? 'bg-surface-raised text-text-primary border border-border-strong font-medium'
                  : 'text-text-muted hover:bg-surface-raised hover:text-text-primary'
              }`}
            >
              <span className={`mr-1 ${STATUS_DOT_CLASS[file.status]}`}>●</span>
              {file.path}
            </button>
          );
        })}
      </div>
      {activeDiff && (
        <div className="flex items-center justify-between border-b border-border-default bg-surface px-3 py-1.5">
          <span className="text-xs font-mono text-text-secondary">{activeDiff.path}</span>
          <span
            className={`text-[10px] uppercase tracking-wide ${STATUS_TEXT_CLASS[activeDiff.status]}`}
          >
            {STATUS_LABEL[activeDiff.status]}
          </span>
        </div>
      )}
      <div className="flex-1 overflow-auto bg-surface-modal">
        {!activeDiff && (
          <div className="flex h-full items-center justify-center text-sm text-text-muted">
            No files to compare.
          </div>
        )}
        {activeDiff && activeDiff.status === 'unchanged' && (
          <div className="flex h-full items-center justify-center text-sm text-text-muted">
            This file is identical to the last compile.
          </div>
        )}
        {activeDiff && activeDiff.status !== 'unchanged' && (
          <pre className="p-4 text-[13px] leading-[1.6]">
            <code className="flex flex-col font-mono text-text-primary">
              {activeDiff.lines.map((line, idx) => (
                <span
                  key={idx}
                  className={`flex whitespace-pre-wrap break-words ${
                    line.type === 'added'
                      ? 'bg-success/10 text-success'
                      : line.type === 'removed'
                        ? 'bg-danger/10 text-danger'
                        : ''
                  }`}
                >
                  <span className="mr-3 w-6 shrink-0 select-none text-right text-text-disabled">
                    {line.oldLineNumber ?? ''}
                  </span>
                  <span className="mr-3 w-6 shrink-0 select-none text-right text-text-disabled">
                    {line.newLineNumber ?? ''}
                  </span>
                  <span
                    className={`mr-2 w-3 shrink-0 select-none ${
                      line.type === 'added'
                        ? 'text-success font-bold'
                        : line.type === 'removed'
                          ? 'text-danger font-bold'
                          : 'text-text-disabled'
                    }`}
                  >
                    {line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' '}
                  </span>
                  <span className="flex-1">{line.content.length === 0 ? '\u00A0' : line.content}</span>
                </span>
              ))}
            </code>
          </pre>
        )}
      </div>
    </div>
  );
}

export default CompileDiffView;