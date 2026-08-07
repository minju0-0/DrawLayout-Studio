'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { UserButton } from '@clerk/nextjs';
import {
  Boxes,
  Download,
  FileArchive,
  FilePlus2,
  FolderUp,
  LayoutGrid,
  Pencil,
} from 'lucide-react';
import { useCanvasStore } from '@/store/useCanvasStore';
import { useCompileStream } from '@/lib/compiler/useCompileStream';
import { useAutosave } from '@/lib/persistence/useAutosave';
import { downloadCompiledProjectZip } from '@/lib/exporter/zip';
import { useToast } from '@/hooks/use-toast';
import { NodeToolbar } from '@/components/canvas/NodeToolbar';
import { LayerPanel } from '@/components/canvas/LayerPanel';
import { ComponentPanel } from '@/components/canvas/ComponentPanel';
import { PropertiesPanel } from '@/components/inspector/PropertiesPanel';
import { CodeInspector } from '@/components/inspector/CodeInspector';
import { PreviewIframe } from '@/components/inspector/PreviewIframe';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { CanvasSkeleton } from '@/components/ui/skeleton';
import { SaveStatusIndicator } from '@/components/studio/SaveStatusIndicator';
import type { FrameworkTarget, LayoutASTDocument } from '@/types/ast';
import type { VectorCanvasProps } from '@/components/canvas/VectorCanvas';
const VectorCanvas = dynamic<VectorCanvasProps>(
  () => import('@/components/canvas/VectorCanvas').then((mod) => mod.VectorCanvas),
  { ssr: false, loading: () => <CanvasSkeleton /> }
);
interface ElementSize {
  width: number;
  height: number;
}
function useElementSize<T extends HTMLElement>(): {
  ref: React.RefObject<T | null>;
  size: ElementSize;
} {
  const ref = useRef<T | null>(null);
  const [size, setSize] = useState<ElementSize>({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setSize((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height }
      );
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, size };
}
function TitleField(): React.JSX.Element {
  const title = useCanvasStore((state) => state.document.metadata.title);
  const renameLayout = useCanvasStore((state) => state.renameLayout);
  const [draft, setDraft] = useState(title);
  const [isEditing, setIsEditing] = useState(false);
  useEffect(() => {
    if (!isEditing) setDraft(title);
  }, [title, isEditing]);
  const commit = useCallback(() => {
    const trimmed = draft.trim();
    if (trimmed.length > 0 && trimmed !== title) {
      renameLayout(trimmed);
    } else {
      setDraft(title);
    }
    setIsEditing(false);
  }, [draft, title, renameLayout]);
  if (isEditing) {
    return (
      <input
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          if (e.key === 'Escape') {
            setDraft(title);
            setIsEditing(false);
          }
        }}
        className="rounded-md border border-border-default bg-white/5 px-2 py-1 text-sm text-text-primary outline-none focus:border-accent-primary"
      />
    );
  }
  return (
    <button
      type="button"
      onClick={() => setIsEditing(true)}
      className="group flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium text-text-primary/90 transition-colors hover:bg-white/5"
    >
      <Boxes size={16} className="text-accent-primary" />
      {title}
      <Pencil size={11} className="text-text-disabled group-hover:text-text-muted" />
    </button>
  );
}
export interface StudioLayoutProps {
  layoutId?: string;
  initialDocument?: LayoutASTDocument;
}
export function StudioLayout({ layoutId, initialDocument }: StudioLayoutProps = {}): React.JSX.Element {
  const router = useRouter();
  const document = useCanvasStore((state) => state.document);
  const resetDocument = useCanvasStore((state) => state.resetDocument);
  const loadDocument = useCanvasStore((state) => state.loadDocument);
  const undo = useCanvasStore((state) => state.undo);
  const redo = useCanvasStore((state) => state.redo);
  const [compileTarget, setCompileTarget] = useState<FrameworkTarget>(
    initialDocument?.metadata.targetFramework ?? document.metadata.targetFramework
  );
  const compileStream = useCompileStream();
  const { compile } = compileStream;
  const { toast } = useToast();
  const [isNewLayoutDialogOpen, setIsNewLayoutDialogOpen] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { ref: canvasWrapRef, size: canvasSize } = useElementSize<HTMLDivElement>();
  const hydratedRef = useRef(false);
  useEffect(() => {
    if (hydratedRef.current || !initialDocument) return;
    hydratedRef.current = true;
    const result = loadDocument(initialDocument);
    if (result.success) {
      setCompileTarget(initialDocument.metadata.targetFramework);
    } else {
      toast({
        variant: 'destructive',
        title: 'Could not load layout',
        description: result.error ?? 'The saved document failed validation.',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDocument]);
  const autosave = useAutosave({
    layoutId: layoutId ?? null,
    document,
    enabled: hydratedRef.current || !initialDocument,
  });
  const handleCompile = useCallback(() => {
    void compile(document, compileTarget);
  }, [compile, document, compileTarget]);
  const handleConfirmNewLayout = useCallback(() => {
    resetDocument(compileTarget);
    toast({ title: 'New layout started', description: 'Canvas cleared — undo history preserved.' });
  }, [resetDocument, compileTarget, toast]);
  const handleExport = useCallback(() => {
    const blob = new Blob([JSON.stringify(document, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const filename = `${
      document.metadata.title.trim().replace(/\s+/g, '-').toLowerCase() || 'layout'
    }.ast.json`;
    const anchor = window.document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  }, [document]);
  const handleDownloadZip = useCallback(() => {
    const result = compileStream.result;
    if (!result || isZipping) return;
    setIsZipping(true);
    downloadCompiledProjectZip(result, document.metadata.title)
      .catch((err: unknown) => {
        toast({
          variant: 'destructive',
          title: 'ZIP export failed',
          description: err instanceof Error ? err.message : 'Failed to build project zip.',
        });
      })
      .finally(() => setIsZipping(false));
  }, [compileStream.result, document.metadata.title, isZipping, toast]);
  const handleImportClick = useCallback(() => fileInputRef.current?.click(), []);
  const handleImportFile = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      file
        .text()
        .then((text) => {
          let parsed: unknown;
          try {
            parsed = JSON.parse(text);
          } catch {
            toast({ variant: 'destructive', title: 'Import failed', description: 'Selected file is not valid JSON.' });
            return;
          }
          const result = loadDocument(parsed);
          if (result.success) {
            toast({ title: 'Layout imported', description: 'AST document loaded onto the canvas.' });
          } else {
            toast({
              variant: 'destructive',
              title: 'Import failed AST validation',
              description: result.error ?? 'The file does not match the LayoutASTDocument schema.',
            });
          }
        })
        .catch(() =>
          toast({ variant: 'destructive', title: 'Import failed', description: 'Unable to read the selected file.' })
        );
    },
    [loadDocument, toast]
  );
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      const isMeta = e.metaKey || e.ctrlKey;
      if (isMeta && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void autosave.saveNow();
        return;
      }
      if (!isMeta || e.key.toLowerCase() !== 'z') return;
      const target = e.target as HTMLElement | null;
      const isEditable =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        Boolean(target?.isContentEditable);
      if (isEditable) return;
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo, autosave]);
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-app text-text-primary">
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-border-default bg-surface px-4 py-2">
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" size="icon" onClick={() => router.push('/dashboard')}>
                <LayoutGrid size={13} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Back to dashboard</TooltipContent>
          </Tooltip>
          <TitleField />
        </div>
        <div className="flex items-center gap-2">
          {layoutId && (
            <SaveStatusIndicator
              status={autosave.status}
              error={autosave.error}
              lastSavedAt={autosave.lastSavedAt}
              onRetry={() => void autosave.saveNow()}
            />
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={handleImportFile}
          />
          <Button type="button" onClick={() => setIsNewLayoutDialogOpen(true)}>
            <FilePlus2 size={13} />
            New
          </Button>
          <Button type="button" onClick={handleImportClick}>
            <FolderUp size={13} />
            Import AST
          </Button>
          <Button type="button" onClick={handleExport}>
            <Download size={13} />
            Export AST
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                onClick={handleDownloadZip}
                disabled={!compileStream.result}
                isLoading={isZipping}
              >
                {!isZipping && <FileArchive size={13} />}
                Download ZIP
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {compileStream.result
                ? 'Download the compiled project as a .zip'
                : 'Compile a target first to enable this'}
            </TooltipContent>
          </Tooltip>
          <div className="ml-1 border-l border-border-default pl-2">
            <UserButton afterSignOutUrl="/login" />
          </div>
        </div>
      </header>
      <div className="flex flex-1 overflow-hidden">
        <div className="flex w-56 shrink-0 flex-col overflow-hidden border-r border-border-default">
          <ErrorBoundary fallbackTitle="Toolbar failed to render">
            <NodeToolbar className="max-h-[40%] shrink-0 overflow-y-auto border-b border-border-default" />
          </ErrorBoundary>
          <ErrorBoundary fallbackTitle="Layers panel failed to render">
            <LayerPanel className="min-h-0 flex-1 border-b border-border-default" />
          </ErrorBoundary>
          <ErrorBoundary fallbackTitle="Components panel failed to render">
            <ComponentPanel className="max-h-[30%] shrink-0 overflow-y-auto" />
          </ErrorBoundary>
        </div>
        <div ref={canvasWrapRef} className="relative flex-1 overflow-hidden bg-canvas">
          <ErrorBoundary fallbackTitle="Canvas failed to render" fallbackDescription="Try starting a new layout or reloading the page.">
            {canvasSize.width > 0 && canvasSize.height > 0 && (
              <VectorCanvas width={canvasSize.width} height={canvasSize.height} />
            )}
          </ErrorBoundary>
        </div>
        <ErrorBoundary fallbackTitle="Properties panel failed">
          <PropertiesPanel className="w-64 shrink-0 overflow-y-auto border-l border-border-default" />
        </ErrorBoundary>
        <div className="flex w-[560px] shrink-0 flex-col gap-2 border-l border-border-default bg-app p-2">
          <div className="min-h-0 flex-[3]">
            <ErrorBoundary fallbackTitle="Code inspector failed">
              <CodeInspector
                compileTarget={compileTarget}
                onCompileTargetChange={setCompileTarget}
                isCompiling={compileStream.isCompiling}
                statusMessage={compileStream.statusMessage}
                warnings={compileStream.warnings}
                streamedText={compileStream.streamedText}
                result={compileStream.result}
                errorMessage={compileStream.errorMessage}
                onCompile={handleCompile}
              />
            </ErrorBoundary>
          </div>
          <div className="min-h-0 flex-[2]">
            <ErrorBoundary fallbackTitle="Preview failed to render">
              <PreviewIframe
                target={compileTarget}
                result={compileStream.result}
                isCompiling={compileStream.isCompiling}
                errorMessage={compileStream.errorMessage}
              />
            </ErrorBoundary>
          </div>
        </div>
      </div>
      <ConfirmDialog
        open={isNewLayoutDialogOpen}
        onOpenChange={setIsNewLayoutDialogOpen}
        title="Start a new layout?"
        description="The current canvas will be cleared. Undo history is preserved, so you can still step back if this was a mistake."
        confirmLabel="Start new layout"
        variant="destructive"
        onConfirm={handleConfirmNewLayout}
      />
    </div>
  );
}
export default StudioLayout;