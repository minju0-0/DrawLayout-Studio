'use client';
import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, FileCode2, Loader2, TriangleAlert, Play } from 'lucide-react';
import type { Highlighter, ThemedToken } from 'shiki';
import type { FrameworkTarget } from '@/types/ast';
import { FRAMEWORK_TARGETS } from '@/types/ast';
import type { SSEEventMap } from '@/lib/compiler/events';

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

function CopyButton({ content }: { content: string }): React.JSX.Element {
  const [copied, setCopied] = useState(false);
  const handleCopy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API can throw in insecure contexts or without permission; non-fatal.
    }
  };
  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/70 transition-colors hover:bg-white/10 hover:text-white"
    >
      {copied ? <Check size={13} /> : <Copy size={13} />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

function CodePane({ content, path }: { content: string; path?: string }): React.JSX.Element {
  const shouldHighlight = Boolean(path) && content.length > 0;
  const { lines, isLoading } = useHighlightedLines(
    shouldHighlight ? content : '',
    shouldHighlight ? (path as string) : null
  );
  const rawLineCount = useMemo(() => content.split('\n').length, [content]);
  const lineCount = lines ? lines.length : rawLineCount;
  return (
    <div className="relative h-full">
      <pre className="flex h-full overflow-auto bg-[#0b0b0f] p-4 text-[13px] leading-[1.6]">
        <code className="flex w-full font-mono text-white/90">
          <span className="mr-4 select-none text-right text-white/25">
            {Array.from({ length: lineCount }).map((_, idx) => (
              <span key={idx} className="block">
                {idx + 1}
              </span>
            ))}
          </span>
          <span className="flex-1 whitespace-pre">
            {lines
              ? lines.map((lineTokens, lineIdx) => (
                  <span key={lineIdx} className="block">
                    {lineTokens.length === 0
                      ? '\u00A0'
                      : lineTokens.map((token, tokenIdx) => (
                          <span key={tokenIdx} style={tokenStyle(token)}>
                            {token.content}
                          </span>
                        ))}
                  </span>
                ))
              : content}
          </span>
        </code>
      </pre>
      {shouldHighlight && isLoading && (
        <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-1 rounded bg-black/50 px-2 py-0.5 text-[10px] text-white/40">
          <Loader2 size={10} className="animate-spin" />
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
  errorMessage: string | null;
  onCompile: () => void;
}

export function CodeInspector({
  compileTarget,
  onCompileTargetChange,
  isCompiling,
  statusMessage,
  warnings,
  streamedText,
  result,
  errorMessage,
  onCompile,
}: CodeInspectorProps): React.JSX.Element {
  const [activeFilePath, setActiveFilePath] = useState<string | null>(null);
  const activeFile = useMemo(() => {
    if (!result) return null;
    const path = activeFilePath ?? result.entryFile;
    return result.files.find((f) => f.path === path) ?? result.files[0] ?? null;
  }, [result, activeFilePath]);
  useEffect(() => {
    setActiveFilePath(null);
  }, [result]);
  const handleCompile = (): void => {
    setActiveFilePath(null);
    onCompile();
  };
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-lg border border-white/10 bg-[#0b0b0f]">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-3 py-2">
        <div className="flex items-center gap-2">
          <FileCode2 size={16} className="text-white/50" />
          <span className="text-sm font-medium text-white/80">Compiler Output</span>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={compileTarget}
            onChange={(e) => onCompileTargetChange(e.target.value as FrameworkTarget)}
            disabled={isCompiling}
            className="rounded-md border border-white/10 bg-white/5 px-2 py-1 text-xs text-white/80 disabled:opacity-50"
          >
            {FRAMEWORK_TARGETS.map((target) => (
              <option key={target} value={target} className="bg-[#0b0b0f]">
                {FRAMEWORK_LABELS[target]}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleCompile}
            disabled={isCompiling}
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/90 px-3 py-1 text-xs font-medium text-black transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isCompiling ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} />}
            {isCompiling ? 'Compiling' : 'Compile'}
          </button>
        </div>
      </div>
      {warnings.length > 0 && (
        <div className="flex flex-col gap-1 border-b border-amber-500/20 bg-amber-500/10 px-3 py-2">
          {warnings.map((warning, idx) => (
            <div key={idx} className="flex items-start gap-2 text-xs text-amber-300">
              <TriangleAlert size={13} className="mt-0.5 shrink-0" />
              <span>{warning}</span>
            </div>
          ))}
        </div>
      )}
      {errorMessage && (
        <div className="flex items-start gap-2 border-b border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          <TriangleAlert size={13} className="mt-0.5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}
      {result && (
        <div className="flex items-center gap-1 overflow-x-auto border-b border-white/10 bg-white/[0.02] px-2 py-1.5">
          {result.files.map((file) => {
            const isActive = (activeFile?.path ?? result.entryFile) === file.path;
            const isEntry = file.path === result.entryFile;
            return (
              <button
                key={file.path}
                type="button"
                onClick={() => setActiveFilePath(file.path)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs transition-colors ${
                  isActive
                    ? 'bg-white/10 text-white'
                    : 'text-white/50 hover:bg-white/5 hover:text-white/80'
                }`}
              >
                {file.path}
                {isEntry && <span className="ml-1 text-emerald-400">●</span>}
              </button>
            );
          })}
        </div>
      )}
      <div className="relative flex-1 overflow-hidden">
        {isCompiling && !result && (
          <div className="absolute inset-0 flex flex-col">
            <div className="flex items-center gap-2 border-b border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-white/50">
              <Loader2 size={12} className="animate-spin" />
              {statusMessage ?? 'Compiling…'}
            </div>
            <CodePane content={streamedText || '// waiting for the first token…'} />
          </div>
        )}
        {!isCompiling && !result && !errorMessage && (
          <div className="flex h-full items-center justify-center text-sm text-white/30">
            Compile the current layout to see generated code.
          </div>
        )}
        {activeFile && !isCompiling && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.02] px-3 py-1.5">
              <span className="text-xs text-white/60">{activeFile.path}</span>
              <CopyButton content={activeFile.content} />
            </div>
            <div className="flex-1 overflow-hidden">
              <CodePane content={activeFile.content} path={activeFile.path} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
export default CodeInspector;