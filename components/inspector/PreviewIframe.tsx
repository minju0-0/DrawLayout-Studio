'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronUp,
  Laptop,
  Loader2,
  MonitorSmartphone,
  RotateCw,
  Smartphone,
  SquareArrowOutUpRight,
  TabletSmartphone,
  TriangleAlert,
  X,
} from 'lucide-react';
import type { FrameworkTarget } from '@/types/ast';
import type { CompiledFile } from '@/lib/compiler/prompts';
import type { NodeLineRange } from '@/lib/compiler/sourceMap';
import type { SSEEventMap } from '@/lib/compiler/events';
import { NODE_ID_ATTR } from '@/lib/compiler/sourceMap';
type CompileResult = SSEEventMap['done'];
const PREVIEWABLE_TARGETS: readonly FrameworkTarget[] = ['html-css'];
const TARGET_LABELS: Record<FrameworkTarget, string> = {
  'react-tailwind': 'React + Tailwind',
  'react-css-modules': 'React + CSS Modules',
  'vue-sfc': 'Vue 3 SFC',
  flutter: 'Flutter',
  'html-css': 'HTML + CSS',
};
type DeviceMode = 'desktop' | 'tablet' | 'mobile';
const DEVICE_WIDTHS: Record<DeviceMode, string> = {
  desktop: '100%',
  tablet: '768px',
  mobile: '390px',
};
function isPreviewableTarget(target: FrameworkTarget): boolean {
  return (PREVIEWABLE_TARGETS as FrameworkTarget[]).includes(target);
}
const BRIDGE_HOST_SOURCE = 'drawlayout-host';
const BRIDGE_PREVIEW_SOURCE = 'drawlayout-preview';
type RuntimeErrorKind = 'error' | 'unhandledrejection' | 'console';
interface RuntimeErrorPayload {
  source: typeof BRIDGE_PREVIEW_SOURCE;
  type: 'runtime-error';
  kind: RuntimeErrorKind;
  message: string;
  sourceUrl?: string;
  line?: number;
  col?: number;
  stack?: string;
}
interface NodeClickPayload {
  source: typeof BRIDGE_PREVIEW_SOURCE;
  type: 'node-click';
  nodeId: string | null;
}
type PreviewBridgeMessage = RuntimeErrorPayload | NodeClickPayload;
interface RuntimeErrorEntry {
  id: string;
  kind: RuntimeErrorKind;
  message: string;
  sourceUrl?: string;
  line?: number;
  col?: number;
  stack?: string;
  count: number;
}
const MAX_RUNTIME_ERRORS = 50;
// Legacy line-number heuristic. Since the HTML target stamps NODE_ID_ATTR
// directly at render time (both `renderNode` and `renderResolvedInstance`
// in generateHTMLCSS, plus the shared freehandSVGMarkup), every line this
// function looks at for fallback-compiled output already has the attribute
// and hits the `line.includes(NODE_ID_ATTR)` skip below immediately — this
// only does real work anymore for LLM-compiled output, where there's no
// render-time template to stamp and reconstructing from nodeLineRanges is
// still the only option.
function injectNodeIdAttributes(html: string, ranges: NodeLineRange[] | undefined): string {
  if (!ranges || ranges.length === 0) return html;
  const lines = html.split('\n');
  for (const range of ranges) {
    const lineIdx = range.startLine - 1;
    if (lineIdx < 0 || lineIdx >= lines.length) continue;
    const line = lines[lineIdx];
    if (line.includes(NODE_ID_ATTR)) continue;
    const tagMatch = line.match(/<([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^<>]*)?)>/);
    if (!tagMatch) continue;
    const [fullMatch, tagName, rest] = tagMatch;
    const selfClosing = /\/\s*$/.test(rest);
    const restWithoutSlash = selfClosing ? rest.replace(/\/\s*$/, '') : rest;
    const injected = selfClosing
      ? `<${tagName}${restWithoutSlash} ${NODE_ID_ATTR}="${range.nodeId}" />`
      : `<${tagName}${rest} ${NODE_ID_ATTR}="${range.nodeId}">`;
    lines[lineIdx] = line.replace(fullMatch, injected);
  }
  return lines.join('\n');
}
/**
 * Injected into the previewed document. Forwards clicks on annotated elements
 * to the parent as { source: 'drawlayout-preview', type: 'node-click', nodeId }
 * and applies/clears an outline when the parent posts
 * { source: 'drawlayout-host', type: 'highlight-node', nodeId }.
 */
const PREVIEW_BRIDGE_SCRIPT = `<script>(function () {
  var ATTR = '${NODE_ID_ATTR}';
  var current = null;
  function clear() {
    if (current) {
      current.style.outline = '';
      current.style.outlineOffset = '';
      current = null;
    }
  }
  function highlight(nodeId) {
    clear();
    if (!nodeId) return;
    var el = document.querySelector('[' + ATTR + '="' + CSS.escape(nodeId) + '"]');
    if (el) {
      el.style.outline = '2px solid #34d399';
      el.style.outlineOffset = '1px';
      current = el;
    }
  }
  document.addEventListener('click', function (event) {
    var target = event.target;
    while (target && target !== document.documentElement) {
      if (target.hasAttribute && target.hasAttribute(ATTR)) {
        window.parent.postMessage(
          { source: '${BRIDGE_PREVIEW_SOURCE}', type: 'node-click', nodeId: target.getAttribute(ATTR) },
          '*'
        );
        return;
      }
      target = target.parentElement;
    }
  }, true);
  window.addEventListener('message', function (event) {
    if (event.source !== window.parent) return;
    var data = event.data;
    if (!data || data.source !== '${BRIDGE_HOST_SOURCE}') return;
    if (data.type === 'highlight-node') highlight(data.nodeId);
  });
  function reportError(kind, message, sourceUrl, line, col, stack) {
    try {
      window.parent.postMessage(
        {
          source: '${BRIDGE_PREVIEW_SOURCE}',
          type: 'runtime-error',
          kind: kind,
          message: String(message == null ? 'Unknown error' : message),
          sourceUrl: sourceUrl || undefined,
          line: typeof line === 'number' ? line : undefined,
          col: typeof col === 'number' ? col : undefined,
          stack: stack || undefined,
        },
        '*'
      );
    } catch (_e) {}
  }
  window.addEventListener('error', function (event) {
    if (event instanceof ErrorEvent) {
      reportError(
        'error',
        event.message,
        event.filename,
        event.lineno,
        event.colno,
        event.error && event.error.stack
      );
    } else {
      var target = event.target;
      var tag = target && target.tagName ? target.tagName.toLowerCase() : 'resource';
      var src = target && (target.src || target.href) ? target.src || target.href : undefined;
      reportError('error', 'Failed to load ' + tag + (src ? ': ' + src : ''), src);
    }
  }, true);
  window.addEventListener('unhandledrejection', function (event) {
    var reason = event.reason;
    var message = reason && reason.message ? reason.message : String(reason);
    reportError('unhandledrejection', message, undefined, undefined, undefined, reason && reason.stack);
  });
  var originalConsoleError = console.error ? console.error.bind(console) : null;
  console.error = function () {
    var args = Array.prototype.slice.call(arguments);
    reportError(
      'console',
      args
        .map(function (a) {
          return typeof a === 'string' ? a : String(a);
        })
        .join(' ')
    );
    if (originalConsoleError) originalConsoleError.apply(console, args);
  };
})();</script>`;
function buildPreviewDocument(files: CompiledFile[], entryFile: string): string | null {
  const entry = files.find((f) => f.path === entryFile);
  if (!entry) return null;
  const looksLikeDocument =
    /<html[\s>]/i.test(entry.content) || /<!doctype html/i.test(entry.content);
  if (!looksLikeDocument) return null;
  const cssContent = files
    .filter((f) => f.path.toLowerCase().endsWith('.css'))
    .map((f) => f.content)
    .join('\n\n');
  // Node-id injection runs against the entry file's own original text, since
  // that's what its nodeLineRanges were computed against — do this before any
  // line-shifting transformations below.
  let html = injectNodeIdAttributes(entry.content, entry.nodeLineRanges);
  html = html.replace(/<link[^>]+rel=["']stylesheet["'][^>]*>/gi, '');
  const styleTag = cssContent ? `<style>\n${cssContent}\n</style>\n` : '';
  if (/<\/head>/i.test(html)) {
    html = html.replace(/<\/head>/i, `${styleTag}</head>`);
  } else if (/<html[^>]*>/i.test(html)) {
    html = html.replace(/<html([^>]*)>/i, `<html$1><head>${styleTag}</head>`);
  } else {
    html = `<!DOCTYPE html><html><head>${styleTag}</head><body>${html}</body></html>`;
  }
  if (/<\/body>/i.test(html)) {
    html = html.replace(/<\/body>/i, `${PREVIEW_BRIDGE_SCRIPT}</body>`);
  } else {
    html = `${html}${PREVIEW_BRIDGE_SCRIPT}`;
  }
  // Allow the bridge and generated inline styles inside an opaque-origin frame.
  // Previewing a draft must not initiate external scripts, form posts or fetches.
  const policy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'">`;
  return '<!doctype html>' + policy + html.replace(/<!doctype html>/i, '');
}
interface PreviewIframeProps {
  target: FrameworkTarget;
  result: CompileResult | null;
  isCompiling: boolean;
  errorMessage: string | null;
  /** Node currently highlighted elsewhere (canvas selection, code-line click, etc). Controlled. */
  highlightedNodeId?: string | null;
  /** Fired when the user clicks a node's rendered element inside the preview (or clears highlight). */
  onNodeHighlightChange?: (nodeId: string | null) => void;
}
export function PreviewIframe({
  target,
  result,
  isCompiling,
  errorMessage,
  highlightedNodeId = null,
  onNodeHighlightChange,
}: PreviewIframeProps): React.JSX.Element {
  const [device, setDevice] = useState<DeviceMode>('desktop');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [runtimeErrors, setRuntimeErrors] = useState<RuntimeErrorEntry[]>([]);
  const [errorsPanelOpen, setErrorsPanelOpen] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const runtimeErrorIdRef = useRef(0);
  const previewDoc = useMemo(() => {
    if (!result) return null;
    return buildPreviewDocument(result.files, result.entryFile);
  }, [result]);
  const targetIsPreviewable = isPreviewableTarget(target);
  useEffect(() => {
    setIframeLoaded(false);
    setRuntimeErrors([]);
  }, [previewDoc, reloadNonce, target]);
  const postHighlightToIframe = (nodeId: string | null): void => {
    iframeRef.current?.contentWindow?.postMessage(
      { source: BRIDGE_HOST_SOURCE, type: 'highlight-node', nodeId },
      '*'
    );
  };
  const handleIframeLoad = (): void => {
    setIframeLoaded(true);
    postHighlightToIframe(highlightedNodeId);
  };
  useEffect(() => {
    if (!iframeLoaded) return;
    postHighlightToIframe(highlightedNodeId);
  }, [highlightedNodeId, iframeLoaded]);
  useEffect(() => {
    function handleMessage(event: MessageEvent): void {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow || event.origin !== 'null') return;
      const data = event.data as PreviewBridgeMessage | null;
      if (!data || data.source !== BRIDGE_PREVIEW_SOURCE) return;
      if (data.type === 'node-click') {
        if (data.nodeId === null || typeof data.nodeId === 'string') onNodeHighlightChange?.(data.nodeId);
        return;
      }
      if (data.type !== 'runtime-error' || typeof data.message !== 'string' ||
          typeof data.kind !== 'string' || data.message.length > 4096 ||
          (data.sourceUrl != null && typeof data.sourceUrl !== 'string') ||
          (data.stack != null && typeof data.stack !== 'string') ||
          (data.line != null && typeof data.line !== 'number') ||
          (data.col != null && typeof data.col !== 'number')) return;
      setRuntimeErrors((prev) => {
        const last = prev[prev.length - 1];
        if (
          last &&
          last.kind === data.kind &&
          last.message === data.message &&
          last.sourceUrl === data.sourceUrl &&
          last.line === data.line
        ) {
          const bumped: RuntimeErrorEntry = { ...last, count: last.count + 1 };
          return [...prev.slice(0, -1), bumped];
        }
        const next: RuntimeErrorEntry = {
          id: String(runtimeErrorIdRef.current++),
          kind: data.kind,
          message: data.message,
          sourceUrl: data.sourceUrl,
          line: data.line,
          col: data.col,
          stack: data.stack,
          count: 1,
        };
        const merged = [...prev, next];
        return merged.length > MAX_RUNTIME_ERRORS
          ? merged.slice(merged.length - MAX_RUNTIME_ERRORS)
          : merged;
      });
    }
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onNodeHighlightChange]);
  const openInNewTab = (): void => {
    if (!previewDoc) return;
    // A bare HTML blob would run with the studio's origin. Serialize the iframe
    // with the DOM so quotes and markup in the source cannot escape srcdoc.
    const frame = document.createElement('iframe');
    frame.title = 'Layout preview';
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.referrerPolicy = 'no-referrer';
    frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0';
    frame.srcdoc = previewDoc;
    const blob = new Blob(['<!doctype html><title>DrawLayout preview</title>', frame.outerHTML], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-lg border border-white/10 bg-[#0b0b0f]">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-3 py-2">
        <div className="flex items-center gap-2">
          <MonitorSmartphone size={16} className="text-white/50" />
          <span className="text-sm font-medium text-white/80">Live Preview</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="flex items-center gap-0.5 rounded-md border border-white/10 bg-white/5 p-0.5">
            <button
              type="button"
              onClick={() => setDevice('desktop')}
              disabled={!previewDoc}
              className={`rounded p-1 transition-colors disabled:opacity-30 ${
                device === 'desktop' ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white/70'
              }`}
              title="Desktop width"
            >
              <Laptop size={13} />
            </button>
            <button
              type="button"
              onClick={() => setDevice('tablet')}
              disabled={!previewDoc}
              className={`rounded p-1 transition-colors disabled:opacity-30 ${
                device === 'tablet' ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white/70'
              }`}
              title="Tablet width (768px)"
            >
              <TabletSmartphone size={13} />
            </button>
            <button
              type="button"
              onClick={() => setDevice('mobile')}
              disabled={!previewDoc}
              className={`rounded p-1 transition-colors disabled:opacity-30 ${
                device === 'mobile' ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white/70'
              }`}
              title="Mobile width (390px)"
            >
              <Smartphone size={13} />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            disabled={!previewDoc}
            className="rounded-md border border-white/10 bg-white/5 p-1.5 text-white/50 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-30"
            title="Reload preview"
          >
            <RotateCw size={13} />
          </button>
          <button
            type="button"
            onClick={openInNewTab}
            disabled={!previewDoc}
            className="rounded-md border border-white/10 bg-white/5 p-1.5 text-white/50 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-30"
            title="Open in new tab"
          >
            <SquareArrowOutUpRight size={13} />
          </button>
        </div>
      </div>
      {errorMessage && (
        <div className="flex items-start gap-2 border-b border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          <TriangleAlert size={13} className="mt-0.5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}
      <div className="relative flex-1 overflow-auto bg-[#050506]">
        {isCompiling && (
          <div className="absolute inset-0 z-10 flex items-center justify-center gap-2 bg-[#050506]/80 text-sm text-white/50">
            <Loader2 size={14} className="animate-spin" />
            Compiling…
          </div>
        )}
        {!result && !isCompiling && (
          <div className="flex h-full items-center justify-center text-sm text-white/30">
            Compile the current layout to see a live preview.
          </div>
        )}
        {result && !targetIsPreviewable && (
          <div className="flex h-full flex-col items-center justify-center gap-1 px-6 text-center">
            <span className="text-sm text-white/50">
              Live preview isn&apos;t available for {TARGET_LABELS[target]} output yet.
            </span>
            <span className="text-xs text-white/30">
              Rendering {TARGET_LABELS[target]} requires a build step this compiler doesn&apos;t run
              in-browser. Switch the compile target to HTML + CSS for a live preview, or inspect the
              generated code directly.
            </span>
          </div>
        )}
        {result && targetIsPreviewable && !previewDoc && (
          <div className="flex h-full items-center justify-center px-6 text-center text-sm text-white/30">
            The compiled output didn&apos;t include a standalone HTML document to preview.
          </div>
        )}
        {result && targetIsPreviewable && previewDoc && (
          <div className="flex h-full justify-center overflow-auto p-3">
            <iframe
              key={reloadNonce}
              ref={iframeRef}
              onLoad={handleIframeLoad}
              title="Layout preview"
              srcDoc={previewDoc}
              sandbox="allow-scripts"
              referrerPolicy="no-referrer"
              className="h-full rounded-md border border-white/10 bg-white motion-safe:transition-[width] motion-safe:duration-200"
              style={{ width: DEVICE_WIDTHS[device] }}
            />
          </div>
        )}
        {runtimeErrors.length > 0 && (
          <div className="absolute inset-x-0 bottom-0 z-20 border-t border-red-500/30 bg-[#0b0b0f]/95 backdrop-blur-sm">
            <div className="flex items-center justify-between gap-2 px-3 py-1.5">
              <button
                type="button"
                onClick={() => setErrorsPanelOpen((open) => !open)}
                aria-expanded={errorsPanelOpen}
                aria-label={errorsPanelOpen ? 'Collapse runtime error console' : 'Expand runtime error console'}
                className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-red-300"
              >
                <TriangleAlert size={12} className="shrink-0" />
                <span className="truncate">
                  {runtimeErrors.length} runtime {runtimeErrors.length === 1 ? 'error' : 'errors'}
                </span>
                <ChevronUp
                  size={12}
                  className={`shrink-0 text-red-300/60 transition-transform ${errorsPanelOpen ? '' : 'rotate-180'}`}
                />
              </button>
              <button
                type="button"
                onClick={() => setRuntimeErrors([])}
                title="Clear runtime errors"
                aria-label="Clear runtime errors"
                className="shrink-0 rounded p-0.5 text-red-300/60 transition-colors hover:bg-red-500/10 hover:text-red-300"
              >
                <X size={12} />
              </button>
            </div>
            {errorsPanelOpen && (
              <div className="max-h-40 overflow-y-auto border-t border-red-500/20 px-3 py-2">
                <ul className="flex flex-col gap-2">
                  {runtimeErrors.map((err) => (
                    <li key={err.id} className="text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <span className="break-all font-mono text-red-300">{err.message}</span>
                        {err.count > 1 && (
                          <span className="shrink-0 rounded-full bg-red-500/20 px-1.5 py-0.5 text-[10px] text-red-300">
                            ×{err.count}
                          </span>
                        )}
                      </div>
                      {(err.sourceUrl || typeof err.line === 'number') && (
                        <div className="mt-0.5 font-mono text-[10px] text-red-300/50">
                          {err.sourceUrl ?? 'preview'}
                          {typeof err.line === 'number'
                            ? `:${err.line}${typeof err.col === 'number' ? `:${err.col}` : ''}`
                            : ''}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
export default PreviewIframe;