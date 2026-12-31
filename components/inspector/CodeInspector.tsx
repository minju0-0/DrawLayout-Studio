'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, FileCode2, Loader2, TriangleAlert, Play, Unlink } from 'lucide-react';
import type { Highlighter, ThemedToken } from 'shiki';
import type { FrameworkTarget } from '@/types/ast';
import { FRAMEWORK_TARGETS } from '@/types/ast';
import type { SSEEventMap } from '@/lib/compiler/events';
import type { NodeLineRange } from '@/lib/compiler/sourceMap';
import { CompileDiffView } from './CompileDiffView';
const FRAMEWORK_LABELS: Record<FrameworkTarget, string> = {
  'react-tailwind': 'React + Tailwind',
  'react-css-modules': 'React + CSS Modules',
  'vue-sfc': 'Vue 3 SFC',
  flutter: 'Flutter',
  'html-css': 'HTML + CSS',
};
const SHIKI_THEME = 'github-dark';
type ShikiLang = 'tsx' | 'vue' | 'dart' | 'html' | 'css';
const SHIKI_LANGS: ShikiLang[] = ['tsx', 'vue', 'dart', 'html', 'css'];
let highlighterPromise: Promise<Highlighter> | null = null;
function getHighlighter(): Promise<Highlighter> {
  if (!highlighterPromise) {
    highlighterPromise = import('shiki').then(({ createHighlighter }) =>
      createHighlighter({ themes: [SHIKI_THEME], langs: SHIKI_LANGS })
    );
  }
  return highlighterPromise;
}
function langForPath(path: string): ShikiLang {
  const lower = path.toLowerCase();
  if (lower.endsWith('.module.css') || lower.endsWith('.css')) return 'css';
  if (lower.endsWith('.vue')) return 'vue';
  if (lower.endsWith('.dart')) return 'dart';
  if (lower.endsWith('.html')) return 'html';
  return 'tsx';
}
function tokenStyle(token: ThemedToken): React.CSSProperties {
  const style: React.CSSProperties = {};
  if (token.color) style.color = token.color;
  const fontStyle = token.fontStyle ?? 0;
  if (fontStyle & 1) style.fontStyle = 'italic';
  if (fontStyle & 2) style.fontWeight = 700;
  if (fontStyle & 4) style.textDecoration = 'underline';
  return style;
}
function sortRangesByInnermost(ranges: NodeLineRange[]): NodeLineRange[] {
  // Innermost-first so a click on a nested node's line resolves to that node,
  // not the outer container whose range also happens to cover the line.
  return [...ranges].sort((a, b) => (a.endLine - a.startLine) - (b.endLine - b.startLine));
}
function findNodeIdForLine(ranges: NodeLineRange[] | undefined, line: number): string | null {
  if (!ranges || ranges.length === 0) return null;
  const hit = sortRangesByInnermost(ranges).find((r) => line >= r.startLine && line <= r.endLine);
  return hit ? hit.nodeId : null;
}
function findRangeForNode(
  ranges: NodeLineRange[] | undefined,
  nodeId: string | null | undefined
): NodeLineRange | null {
  if (!ranges || !nodeId) return null;
  return ranges.find((r) => r.nodeId === nodeId) ?? null;
}
interface HighlightState {
  lines: ThemedToken[][] | null;
  isLoading: boolean;
}
function useHighlightedLines(content: string, path: string | null): HighlightState {
  const [state, setState] = useState<HighlightState>({ lines: null, isLoading: false });
  useEffect(() => {
    if (!path || content.length === 0) {
      setState({ lines: null, isLoading: false });
      return;
    }
    let cancelled = false;
    setState({ lines: null, isLoading: true });
    getHighlighter()
      .then((highlighter) => {
        if (cancelled) return;
        const lang = langForPath(path);
        const { tokens } = highlighter.codeToTokens(content, {
          lang,
          theme: SHIKI_THEME,
        });
        setState({ lines: tokens, isLoading: false });
      })
      .catch(() => {
        if (!cancelled) setState({ lines: null, isLoading: false });
      });
    return () => {
      cancelled = true;
    };
  }, [content, path]);
  return state;
}
export function CopyButton({ content }: { content: string }): React.JSX.Element {
  const [copied, setCopied] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const handleCopy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(content);
      setBlocked(false);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setBlocked(true);
    }
  };
  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/70 transition-colors hover:bg-white/10 hover:text-white"
    >
      {copied ? <Check size={13} /> : <Copy size={13} />}
      {blocked ? 'Copy unavailable' : copied ? 'Copied' : 'Copy'}
    </button>
  );
}
export function CodePane({
  content,
  path,
  highlightRange,
  onLineClick,
}: {
  content: string;
  path?: string;
  highlightRange?: { startLine: number; endLine: number } | null;
  onLineClick?: (line: number) => void;
}): React.JSX.Element {
  const shouldHighlight = Boolean(path) && content.length > 0;
  const { lines, isLoading } = useHighlightedLines(
    shouldHighlight ? content : '',
    shouldHighlight ? (path as string) : null
  );
  const rawLines = useMemo(() => content.split('\n'), [content]);
  const lineCount = lines ? lines.length : rawLines.length;
  const containerRef = useRef<HTMLPreElement | null>(null);
  useEffect(() => {
    if (!highlightRange || !containerRef.current) return;
    const target = containerRef.current.querySelector<HTMLElement>(
      `[data-line="${highlightRange.startLine}"]`
    );
    target?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [highlightRange]);
  const isLineHighlighted = (lineNumber: number): boolean =>
    Boolean(
      highlightRange && lineNumber >= highlightRange.startLine && lineNumber <= highlightRange.endLine
    );
  return (
    <div className="relative h-full">
      <pre
        ref={containerRef}
        className="flex h-full overflow-auto bg-surface-modal p-4 text-[13px] leading-[1.6]"
      >
        <code className="flex w-full font-mono text-text-primary">
          <span className="mr-4 select-none text-right text-text-disabled">
            {Array.from({ length: lineCount }).map((_, idx) => (
              <span
                key={idx}
                data-line={idx + 1}
                className={`block ${isLineHighlighted(idx + 1) ? 'bg-accent-structure-muted text-accent-structure font-bold' : ''}`}
              >
                {idx + 1}
              </span>
            ))}
          </span>
          <span className="flex-1 whitespace-pre">
            {Array.from({ length: lineCount }).map((_, idx) => {
              const lineNumber = idx + 1;
              const tokenLine = lines?.[idx];
              return (
                <span
                  key={idx}
                  data-line={lineNumber}
                  onClick={onLineClick ? () => onLineClick(lineNumber) : undefined}
                  className={`block ${onLineClick ? 'cursor-pointer' : ''} ${
                    isLineHighlighted(lineNumber) ? 'bg-accent-structure-muted text-accent-structure rounded-sm px-1 -mx-1' : ''
                  }`}
                >
                  {tokenLine
                    ? tokenLine.length === 0
                      ? '\u00A0'
                      : tokenLine.map((token, tokenIdx) => (
                          <span key={tokenIdx} style={tokenStyle(token)}>
                            {token.content}
                          </span>
                        ))
                    : rawLines[idx] || '\u00A0'}
                </span>
              );
            })}
          </span>
        </code>
      </pre>
      {shouldHighlight && isLoading && (
        <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-1 rounded bg-surface/80 px-2 py-0.5 text-[10px] text-text-muted">
          <Loader2 size={10} className="animate-spin text-accent-structure" />
          highlighting
        </div>
      )}
    </div>
  );
}
export interface CodeInspectorProps {
  compileTarget: FrameworkTarget;
  onCompileTargetChange: (target: FrameworkTarget) => void;
  isCompiling: boolean;
  statusMessage: string | null;
  warnings: string[];
  streamedText: string;
  result: SSEEventMap['done'] | null;
  previousResult?: SSEEventMap['done'] | null;
  errorMessage: string | null;
  onCompile: () => void;
  highlightedNodeId?: string | null;
  onNodeHighlightChange?: (nodeId: string | null) => void;
}
export function CodeInspector({
  compileTarget,
  onCompileTargetChange,
  isCompiling,
  statusMessage,
  warnings,
  streamedText,
  result,
  previousResult = null,
  errorMessage,
  onCompile,
  highlightedNodeId = null,
  onNodeHighlightChange,
}: CodeInspectorProps): React.JSX.Element {
  const [activeFilePath, setActiveFilePath] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'code' | 'diff'>('code');
  const canShowDiff = Boolean(result && previousResult);
  const activeFile = useMemo(() => {
    if (!result) return null;
    const path = activeFilePath ?? result.entryFile;
    return result.files.find((f) => f.path === path) ?? result.files[0] ?? null;
  }, [result, activeFilePath]);
  useEffect(() => {
    setActiveFilePath(null);
    setViewMode('code');
  }, [result]);
  const activeRanges = activeFile?.nodeLineRanges;
  const hasRanges = Boolean(activeRanges && activeRanges.length > 0);
  const highlightRange = useMemo(
    () => findRangeForNode(activeRanges, highlightedNodeId),
    [activeRanges, highlightedNodeId]
  );
  const handleLineClick = hasRanges
    ? (line: number): void => onNodeHighlightChange?.(findNodeIdForLine(activeRanges, line))
    : undefined;
  const handleCompile = (): void => {
    setActiveFilePath(null);
    onCompile();
  };
  return (
    <div className="flex h-full flex-col overflow-hidden rounded border border-border-default bg-surface-modal">
      <div className="flex items-center justify-between gap-2 border-b border-border-default px-2.5 py-1.5 bg-surface">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
          <FileCode2 size={13} className="text-accent-structure" />
          <span>Code Output</span>
        </div>
        <div className="flex items-center gap-1.5">
          <select
            value={compileTarget}
            onChange={(e) => onCompileTargetChange(e.target.value as FrameworkTarget)}
            disabled={isCompiling}
            className="rounded border border-border-default bg-surface-raised px-2 py-0.5 text-xs text-text-primary disabled:opacity-50 outline-none focus:border-accent-structure"
          >
            {FRAMEWORK_TARGETS.map((target) => (
              <option key={target} value={target} className="bg-surface-raised">
                {FRAMEWORK_LABELS[target]}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleCompile}
            disabled={isCompiling}
            className="inline-flex items-center gap-1 rounded bg-accent-generative px-2.5 py-1 text-xs font-semibold text-[#0B0F14] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 shadow-sm active:translate-y-[0.5px]"
          >
            {isCompiling ? <Loader2 size={11} className="animate-spin" /> : <Play size={11} />}
            <span>{isCompiling ? 'Compiling…' : 'Compile'}</span>
          </button>
          {canShowDiff && (
            <div className="flex items-center overflow-hidden rounded border border-border-default font-mono text-[10px]">
              <button
                type="button"
                onClick={() => setViewMode('code')}
                className={`px-2 py-0.5 transition-colors ${
                  viewMode === 'code' ? 'bg-surface-raised text-accent-structure font-semibold' : 'text-text-muted hover:text-text-primary'
                }`}
              >
                CODE
              </button>
              <button
                type="button"
                onClick={() => setViewMode('diff')}
                className={`px-2 py-0.5 transition-colors ${
                  viewMode === 'diff' ? 'bg-surface-raised text-accent-generative font-semibold' : 'text-text-muted hover:text-text-primary'
                }`}
              >
                DIFF
              </button>
            </div>
          )}
        </div>
      </div>
      {warnings.length > 0 && (
        <div className="flex flex-col gap-1 border-b border-warning/20 bg-warning/10 px-3 py-1.5 font-mono text-xs text-warning">
          {warnings.map((warning, idx) => (
            <div key={idx} className="flex items-start gap-1.5 text-xs text-warning">
              <TriangleAlert size={12} className="mt-0.5 shrink-0" />
              <span>{warning}</span>
            </div>
          ))}
        </div>
      )}
      {errorMessage && (
        <div className="flex items-start gap-1.5 border-b border-danger/20 bg-danger/10 px-3 py-1.5 font-mono text-xs text-danger">
          <TriangleAlert size={12} className="mt-0.5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}
      {result && viewMode === 'code' && (
        <div className="flex items-center gap-1 overflow-x-auto border-b border-border-default bg-surface px-2 py-1">
          {result.files.map((file) => {
            const isActive = (activeFile?.path ?? result.entryFile) === file.path;
            const isEntry = file.path === result.entryFile;
            return (
              <button
                key={file.path}
                type="button"
                onClick={() => setActiveFilePath(file.path)}
                className={`shrink-0 whitespace-nowrap rounded px-2 py-0.5 font-mono text-[11px] transition ${
                  isActive
                    ? 'bg-accent-structure-muted text-accent-structure font-semibold border border-accent-structure/40 shadow-xs'
                    : 'text-text-muted hover:bg-surface-raised hover:text-text-primary border border-transparent'
                }`}
              >
                {file.path}
                {isEntry && <span className="ml-1 text-accent-structure">●</span>}
              </button>
            );
          })}
        </div>
      )}
      <div className="relative flex-1 overflow-hidden">
        {isCompiling && !result && (
          <div className="absolute inset-0 flex flex-col">
            <div className="flex items-center gap-2 border-b border-border-default bg-accent-generative-muted px-3 py-1 font-mono text-xs text-accent-generative font-medium">
              <Loader2 size={12} className="animate-spin" />
              {statusMessage ?? 'Synthesizing layout AST…'}
            </div>
            <CodePane content={streamedText || '// streaming tokens from compiler pipeline…'} />
          </div>
        )}
        {!isCompiling && !result && !errorMessage && (
          <div className="flex h-full items-center justify-center p-6 text-center font-mono text-xs text-text-muted">
            Click &quot;Compile&quot; to synthesize production code from the active layout AST.
          </div>
        )}
        {activeFile && viewMode === 'code' && !isCompiling && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-border-default bg-surface px-3 py-1">
              <div className="flex items-center gap-2 font-mono text-[11px]">
                <span className="text-text-secondary">{activeFile.path}</span>
                {!hasRanges && (
                  <span
                    className="flex items-center gap-1 text-[10px] text-text-disabled"
                    title="This file has no node-to-line mapping (e.g. LLM-compiled output)."
                  >
                    <Unlink size={10} />
                    direct AST synthesis
                  </span>
                )}
              </div>
              <CopyButton content={activeFile.content} />
            </div>
            <div className="flex-1 overflow-hidden">
              <CodePane
                content={activeFile.content}
                path={activeFile.path}
                highlightRange={highlightRange}
                onLineClick={handleLineClick}
              />
            </div>
          </div>
        )}
        {viewMode === 'diff' && canShowDiff && result && !isCompiling && (
          <div className="h-full">
            <CompileDiffView previous={previousResult} current={result} />
          </div>
        )}
      </div>
    </div>
  );
}
export default CodeInspector;