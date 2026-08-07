'use client';

import { useMemo, useState } from 'react';
import {
  Laptop,
  Loader2,
  MonitorSmartphone,
  RotateCw,
  Smartphone,
  SquareArrowOutUpRight,
  TabletSmartphone,
  TriangleAlert,
} from 'lucide-react';
import type { FrameworkTarget } from '@/types/ast';
import type { CompiledFile } from '@/lib/compiler/prompts';
import type { SSEEventMap } from '@/lib/compiler/events';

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

/**
 * Combines a static "index.html" + any ".css" files from a compile result
 * into one self-contained HTML document suitable for a sandboxed iframe's
 * `srcdoc`. Returns null if the entry file isn't a standalone HTML document
 * — i.e. any non-"html-css" target — so callers can fail soft to an
 * explanatory empty state instead of rendering something broken.
 */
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

  // srcDoc is a fully isolated document — external stylesheet <link>s can't
  // resolve relative paths against it, so we strip them and inline the CSS.
  let html = entry.content.replace(/<link[^>]+rel=["']stylesheet["'][^>]*>/gi, '');
  const styleTag = cssContent ? `<style>\n${cssContent}\n</style>\n` : '';

  if (/<\/head>/i.test(html)) {
    html = html.replace(/<\/head>/i, `${styleTag}</head>`);
  } else if (/<html[^>]*>/i.test(html)) {
    html = html.replace(/<html([^>]*)>/i, `<html$1><head>${styleTag}</head>`);
  } else {
    html = `<!DOCTYPE html><html><head>${styleTag}</head><body>${html}</body></html>`;
  }

  return html;
}

interface PreviewIframeProps {
  target: FrameworkTarget;
  result: CompileResult | null;
  isCompiling: boolean;
  errorMessage: string | null;
}

export function PreviewIframe({
  target,
  result,
  isCompiling,
  errorMessage,
}: PreviewIframeProps): React.JSX.Element {
  const [device, setDevice] = useState<DeviceMode>('desktop');
  const [reloadNonce, setReloadNonce] = useState(0);

  const previewDoc = useMemo(() => {
    if (!result) return null;
    return buildPreviewDocument(result.files, result.entryFile);
  }, [result]);

  const targetIsPreviewable = isPreviewableTarget(target);

  const openInNewTab = (): void => {
    if (!previewDoc) return;
    const blob = new Blob([previewDoc], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    // Best-effort cleanup — the new tab has already loaded the blob by the time this fires.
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
              title="Layout preview"
              srcDoc={previewDoc}
              // Deliberately NOT combined with allow-same-origin: that pairing
              // would let generated scripts strip the sandbox / touch the
              // parent document. allow-scripts alone keeps the iframe's
              // origin opaque, so it can run interactivity but can't escape.
              sandbox="allow-scripts"
              referrerPolicy="no-referrer"
              className="h-full rounded-md border border-white/10 bg-white transition-[width] duration-200"
              style={{ width: DEVICE_WIDTHS[device] }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default PreviewIframe;