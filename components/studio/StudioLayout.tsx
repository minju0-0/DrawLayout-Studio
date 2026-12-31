'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { UserButton } from '@clerk/nextjs';
import {
  Boxes,
  Code2,
  Download,
  Eye,
  FileArchive,
  FilePlus2,
  FolderUp,
  LayoutGrid,
  Pencil,
  ChevronDown,
  ChevronUp,
  PanelLeftClose,
  PanelLeftOpen,
  SlidersHorizontal,
  Layers,
  Plus,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Sparkles,
  MousePointer2,
  Pen,
  Eraser,
  Square,
  Columns3,
  Rows3,
  Grid3x3,
  Type,
  MousePointerClick,
  TextCursorInput,
  ImageIcon,
  Frame,
} from 'lucide-react';
import { parseLayoutASTDocument } from '@/lib/validations/ast';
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
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import type { Breakpoint, FrameworkTarget, LayoutASTDocument } from '@/types/ast';
import { FRAMEWORK_TARGETS } from '@/types/ast';
import type { VectorCanvasProps } from '@/components/canvas/VectorCanvas';
import { cn } from '@/lib/utils';

const VectorCanvas = dynamic<VectorCanvasProps>(
  () => import('@/components/canvas/VectorCanvas').then((mod) => mod.VectorCanvas),
  { ssr: false, loading: () => <CanvasSkeleton /> }
);


const TARGET_SHORT_LABELS: Record<FrameworkTarget, string> = {
  'react-tailwind': 'React · TW',
  'react-css-modules': 'React · CSS',
  'vue-sfc': 'Vue 3',
  flutter: 'Flutter',
  'html-css': 'HTML / CSS',
};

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
        className="rounded-md border border-accent-structure bg-surface-raised px-2 py-0.5 text-xs font-semibold text-text-primary outline-none focus:ring-1 focus:ring-accent-structure"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setIsEditing(true)}
      className="group flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-text-primary transition hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-structure"
      title="Click to rename layout"
    >
      <span className="truncate max-w-[160px]">{title}</span>
      <Pencil size={11} className="text-text-disabled group-hover:text-text-muted transition-colors" />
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
  const selectedNodeId = useCanvasStore((state) => state.selectedNodeId);
  const selectedNodeIds = useCanvasStore((state) => state.selectedNodeIds);
  const selectNode = useCanvasStore((state) => state.selectNode);
  const selectAll = useCanvasStore((state) => state.selectAll);
  const clearSelection = useCanvasStore((state) => state.clearSelection);
  const removeNode = useCanvasStore((state) => state.removeNode);
  const duplicateSelected = useCanvasStore((state) => state.duplicateSelected);
  const nudgeSelected = useCanvasStore((state) => state.nudgeSelected);
  const resetView = useCanvasStore((state) => state.resetView);
  const fitToContent = useCanvasStore((state) => state.fitToContent);
  const viewport = useCanvasStore((state) => state.viewport);
  const setZoom = useCanvasStore((state) => state.setZoom);
  const activeTool = useCanvasStore((state) => state.activeTool);
  const setActiveTool = useCanvasStore((state) => state.setActiveTool);
  const setPendingInsertType = useCanvasStore((state) => state.setPendingInsertType);
  const setTargetFramework = useCanvasStore((state) => state.setTargetFramework);

  const compileTarget = document.metadata.targetFramework;
  const handleTargetChange = setTargetFramework;
  const compileStream = useCompileStream();
  const { compile } = compileStream;
  const { toast } = useToast();
  const [isNewLayoutDialogOpen, setIsNewLayoutDialogOpen] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { ref: canvasWrapRef, size: canvasSize } = useElementSize<HTMLDivElement>();
  const [hydrated, setHydrated] = useState(false);

  // Collapsible panels state
  const [isLeftSidebarOpen, setIsLeftSidebarOpen] = useState(true);
  const [leftTab, setLeftTab] = useState<'elements' | 'layers' | 'components'>('elements');
  const [isCompilerOpen, setIsCompilerOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isPropertiesOpen, setIsPropertiesOpen] = useState(true);

  // Resizable Panels State
  const [leftSidebarWidth, setLeftSidebarWidth] = useState(240);
  const [inspectorWidth, setInspectorWidth] = useState(288);
  const [codeDrawerWidth, setCodeDrawerWidth] = useState(560);

  // Left Sidebar Resizing
  const isResizingLeft = useRef(false);
  const handleLeftResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isResizingLeft.current = true;
    const startX = e.clientX;
    const startWidth = leftSidebarWidth;

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (!isResizingLeft.current) return;
      const newWidth = Math.max(180, Math.min(480, startWidth + (moveEvent.clientX - startX)));
      setLeftSidebarWidth(newWidth);
    };

    const onMouseUp = () => {
      isResizingLeft.current = false;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  }, [leftSidebarWidth]);

  // Inspector Resizing
  const isResizingInspector = useRef(false);
  const handleInspectorResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isResizingInspector.current = true;
    const startX = e.clientX;
    const startWidth = inspectorWidth;

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (!isResizingInspector.current) return;
      const newWidth = Math.max(240, Math.min(520, startWidth - (moveEvent.clientX - startX)));
      setInspectorWidth(newWidth);
    };

    const onMouseUp = () => {
      isResizingInspector.current = false;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  }, [inspectorWidth]);

  // Code Drawer Resizing
  const isResizingCode = useRef(false);
  const handleCodeResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isResizingCode.current = true;
    const startX = e.clientX;
    const startWidth = codeDrawerWidth;

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (!isResizingCode.current) return;
      const newWidth = Math.max(380, Math.min(960, startWidth - (moveEvent.clientX - startX)));
      setCodeDrawerWidth(newWidth);
    };

    const onMouseUp = () => {
      isResizingCode.current = false;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  }, [codeDrawerWidth]);

  // Automatically reopen properties panel when a new node is selected
  useEffect(() => {
    if (selectedNodeId) {
      setIsPropertiesOpen(true);
    }
  }, [selectedNodeId]);

  useEffect(() => {
    if (hydrated || !initialDocument) return;
    const result = loadDocument(initialDocument);
    if (result.success) {
      setHydrated(true);
    } else {
      toast({
        variant: 'destructive',
        title: 'Could not load layout',
        description: result.error ?? 'The saved document failed validation.',
      });
    }
  }, [hydrated, initialDocument, loadDocument, toast]);

  const autosave = useAutosave({
    layoutId: layoutId ?? null,
    document,
    enabled: hydrated,
  });

  const handleCompile = useCallback(() => {
    setIsCompilerOpen(true);
    void compile(document, compileTarget);
  }, [compile, document, compileTarget]);

  const handleConfirmNewLayout = useCallback(() => {
    resetDocument(compileTarget);
    toast({ title: 'New layout started', description: 'Canvas and undo history cleared.' });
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

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleDownloadZip = useCallback(() => {
    const result = compileStream.result;
    if (!result || isZipping) return;
    setIsZipping(true);
    downloadCompiledProjectZip(result, document.metadata.title)
      .catch((err: unknown) => {
        if (isMountedRef.current) {
          toast({
            variant: 'destructive',
            title: 'ZIP export failed',
            description: err instanceof Error ? err.message : 'Failed to build project zip.',
          });
        }
      })
      .finally(() => {
        if (isMountedRef.current) setIsZipping(false);
      });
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
          if (!isMountedRef.current) return;
          let parsed: unknown;
          try {
            parsed = JSON.parse(text);
          } catch {
            toast({ variant: 'destructive', title: 'Import failed', description: 'Selected file is not valid JSON.' });
            return;
          }
          // loadDocument clears invalid documents. Check imports first so a bad file
          // cannot wipe the open project and then be autosaved over its last revision.
          const checked = parseLayoutASTDocument(parsed);
          if (!checked.success) {
            toast({ variant: 'destructive', title: 'Import failed', description: checked.error });
            return;
          }
          const result = loadDocument(checked.data);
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
        .catch(() => {
          if (isMountedRef.current) {
            toast({ variant: 'destructive', title: 'Import failed', description: 'Unable to read the selected file.' });
          }
        });
    },
    [loadDocument, toast]
  );

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        Boolean(target?.isContentEditable);
      if (isEditable) return;

      const isMeta = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      // Toggle Code Drawer (Cmd+\)
      if (isMeta && key === '\\') {
        e.preventDefault();
        setIsCompilerOpen((prev) => !prev);
        return;
      }

      // Toggle Properties Panel (Cmd+B)
      if (isMeta && key === 'b') {
        e.preventDefault();
        setIsPropertiesOpen((prev) => !prev);
        return;
      }

      // Tool shortcuts
      if (!isMeta && key === 'v') {
        setActiveTool('select');
        return;
      }
      if (!isMeta && key === 'p') {
        setActiveTool('pen');
        return;
      }
      if (!isMeta && key === 'e') {
        setActiveTool('eraser');
        return;
      }

      // Undo / Redo
      if (isMeta && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }

      // Save
      if (isMeta && key === 's') {
        e.preventDefault();
        void autosave.saveNow();
        return;
      }

      if (isMeta && (key === 'c' || key === 'v') && !window.getSelection()?.toString()) {
        if (key === 'c') useCanvasStore.getState().copySelected();
        else useCanvasStore.getState().pasteSelected();
        e.preventDefault();
        return;
      }

      // Duplicate (Cmd+D)
      if (isMeta && key === 'd') {
        e.preventDefault();
        duplicateSelected();
        return;
      }

      // Select All
      if (isMeta && key === 'a') {
        e.preventDefault();
        selectAll();
        return;
      }

      // Reset Zoom to 100% (Cmd+0)
      if (isMeta && (key === '0' || key === 'num0')) {
        e.preventDefault();
        resetView();
        return;
      }

      // Fit to Content (Shift+1)
      if (e.shiftKey && key === '1') {
        e.preventDefault();
        fitToContent(1200, 800, canvasSize.width, canvasSize.height);
        return;
      }

      // Arrow Nudges
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        if (key === 'arrowleft') nudgeSelected(-step, 0);
        if (key === 'arrowright') nudgeSelected(step, 0);
        if (key === 'arrowup') nudgeSelected(0, -step);
        if (key === 'arrowdown') nudgeSelected(0, step);
        return;
      }

      // Delete
      if (key === 'backspace' || key === 'delete') {
        if (selectedNodeIds.size > 0) {
          e.preventDefault();
          const ids = Array.from(selectedNodeIds);
          ids.forEach((id) => removeNode(id));
          clearSelection();
        }
        return;
      }

      // Escape clear selection / close properties
      if (key === 'escape') {
        if (selectedNodeIds.size > 0) {
          clearSelection();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    undo,
    redo,
    autosave,
    duplicateSelected,
    selectAll,
    resetView,
    fitToContent,
    canvasSize.width,
    canvasSize.height,
    nudgeSelected,
    selectedNodeIds,
    removeNode,
    clearSelection,
    setActiveTool,
  ]);

  const handleReturnToDashboard = useCallback(async () => {
    try {
      await autosave.saveNow();
    } catch {}
    router.push('/dashboard');
    router.refresh();
  }, [autosave, router]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-app text-text-primary">
      {/* Calibrated 44px Top Navigation Bar */}
      <header className="flex h-11 shrink-0 items-center justify-between border-b border-border-default bg-surface px-3 z-30 select-none">
        {/* Left: Dashboard breadcrumb & Title */}
        <div className="flex items-center gap-2 min-w-0">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={handleReturnToDashboard}
                className="flex items-center gap-1.5 rounded px-2 py-1 text-xs font-semibold text-text-secondary transition hover:bg-surface-raised hover:text-text-primary focus-visible:outline-none focus-visible:ring-1.5 focus-visible:ring-accent-structure"
                aria-label="Return to Dashboard"
              >
                <LayoutGrid size={13} className="text-accent-structure" />
                <span className="hidden sm:inline font-mono text-[11px] tracking-tight">INDEX</span>
              </button>
            </TooltipTrigger>
            <TooltipContent>Back to Blueprint Archive</TooltipContent>
          </Tooltip>

          <span className="text-border-strong text-xs font-mono" aria-hidden>/</span>
          <TitleField />
          <SaveStatusIndicator
            status={autosave.status}
            error={autosave.error}
            lastSavedAt={autosave.lastSavedAt}
            onRetry={() => void autosave.saveNow()}
            className="hidden md:flex ml-1"
          />
        </div>

        {/* Center: Zoom & Target Framework */}
        <div className="hidden md:flex items-center gap-2">
          {/* Zoom Readout */}
          <div className="flex items-center rounded border border-border-default bg-surface-raised px-1 py-0.5 text-xs font-mono text-text-secondary">
            <button
              type="button"
              onClick={() => setZoom(viewport.zoom / 1.2)}
              className="p-0.5 text-text-muted hover:text-text-primary transition-colors"
              aria-label="Zoom out"
            >
              <ZoomOut size={12} />
            </button>
            <button
              type="button"
              onClick={resetView}
              className="px-1.5 text-[11px] tabular-nums font-mono font-medium text-text-primary hover:text-accent-structure transition-colors"
              title="Click to reset zoom to 100% (Cmd+0)"
            >
              {Math.round(viewport.zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom(viewport.zoom * 1.2)}
              className="p-0.5 text-text-muted hover:text-text-primary transition-colors"
              aria-label="Zoom in"
            >
              <ZoomIn size={12} />
            </button>
          </div>

          {/* Target Framework Selector */}
          <div className="flex items-center rounded border border-border-default bg-surface-raised p-0.5 text-xs">
            {FRAMEWORK_TARGETS.map((target) => {
              const isSelected = compileTarget === target;
              return (
                <button
                  key={target}
                  type="button"
                  onClick={() => handleTargetChange(target)}
                  className={cn(
                    'rounded px-2 py-0.5 text-[10px] font-mono tracking-tight transition',
                    isSelected
                      ? 'bg-accent-generative text-[#0B0F14] font-semibold shadow-sm'
                      : 'text-text-muted hover:bg-surface hover:text-text-primary'
                  )}
                >
                  {TARGET_SHORT_LABELS[target]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Compile Action, Code Toggle & Profile */}
        <div className="flex items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={handleImportFile}
          />

          {/* Code Drawer Toggle */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant={isCompilerOpen ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setIsCompilerOpen((prev) => !prev)}
                className={cn(
                  'gap-1.5 relative font-mono text-[11px]',
                  isCompilerOpen && 'border-accent-structure text-accent-structure bg-accent-structure-muted'
                )}
              >
                <Code2 size={12} />
                <span className="hidden sm:inline">CODE</span>
                {compileStream.result && (
                  <span className="h-1.5 w-1.5 rounded-full bg-success inline-block animate-pulse" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>Toggle Code Drawer (⌘\)</TooltipContent>
          </Tooltip>

          {/* Compile CTA */}
          <Button
            type="button"
            variant="generative"
            size="sm"
            onClick={handleCompile}
            isLoading={compileStream.isCompiling}
            className="gap-1.5 font-mono text-[11px] uppercase tracking-wider"
          >
            {!compileStream.isCompiling && <Sparkles size={12} />}
            <span>{compileStream.isCompiling ? 'Compiling…' : 'Compile'}</span>
          </Button>

          {/* Export Actions */}
          <div className="flex items-center gap-0.5">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button type="button" variant="ghost" size="icon" onClick={handleExport} aria-label="Export AST JSON">
                  <Download size={13} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Export AST JSON</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleDownloadZip}
                  disabled={!compileStream.result}
                  isLoading={isZipping}
                  aria-label="Download Project ZIP"
                >
                  {!isZipping && <FileArchive size={13} />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{compileStream.result ? 'Download Project ZIP' : 'Compile first to download ZIP'}</TooltipContent>
            </Tooltip>
          </div>

          <div className="ml-1 flex items-center gap-1.5 border-l border-border-default pl-2">
            <ThemeToggle size="sm" />
            <UserButton
              afterSignOutUrl="/login"
              userProfileUrl="/profile"
              userProfileMode="navigation"
              appearance={{
                elements: {
                  userButtonAvatarBox: 'h-6 w-6 rounded ring-1 ring-border-default hover:ring-accent-structure transition',
                  userButtonPopoverCard: 'bg-surface-modal border border-border-default shadow-2xl text-text-primary rounded-md p-1 min-w-[240px]',
                  userButtonPopoverActionButton: 'text-text-primary hover:bg-surface-raised hover:text-text-primary rounded text-xs font-medium px-2.5 py-2 transition-colors flex items-center gap-2',
                  userButtonPopoverActionButtonText: 'text-text-primary text-xs font-medium',
                  userButtonPopoverActionButtonIcon: 'text-text-secondary',
                  userPreviewMainIdentifier: 'text-text-primary font-semibold text-xs',
                  userPreviewSecondaryIdentifier: 'text-text-muted text-[11px]',
                  userButtonPopoverFooter: 'border-t border-border-subtle pt-2 mt-1 text-text-disabled',
                },
              }}
            />
          </div>
        </div>
      </header>

      {/* Main Studio Body */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* Left Toolbar & Docked Panels */}
        {isLeftSidebarOpen ? (
          <div
            style={{ width: `${leftSidebarWidth}px` }}
            className="relative flex shrink-0 flex-col overflow-hidden border-r border-border-default bg-surface z-20"
          >
            {/* Left Sidebar Resize Handle */}
            <div
              onMouseDown={handleLeftResizeStart}
              className="absolute top-0 right-0 bottom-0 w-1 cursor-col-resize hover:bg-accent-structure transition-colors z-30"
              title="Drag to resize sidebar"
            />
            {/* Left Header with Tabs & Collapse Button */}
            <div className="flex items-center justify-between border-b border-border-default bg-surface px-2 py-1">
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => setLeftTab('elements')}
                  className={cn(
                    'flex items-center gap-1 rounded px-2 py-1 text-[11px] font-mono uppercase tracking-wider transition',
                    leftTab === 'elements'
                      ? 'bg-accent-structure-muted text-accent-structure font-semibold'
                      : 'text-text-muted hover:bg-surface-raised hover:text-text-primary'
                  )}
                  title="Element palette"
                >
                  <Plus size={12} />
                  <span>Insert</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLeftTab('layers')}
                  className={cn(
                    'flex items-center gap-1 rounded px-2 py-1 text-[11px] font-mono uppercase tracking-wider transition',
                    leftTab === 'layers'
                      ? 'bg-accent-structure-muted text-accent-structure font-semibold'
                      : 'text-text-muted hover:bg-surface-raised hover:text-text-primary'
                  )}
                  title="Document layers"
                >
                  <Layers size={12} />
                  <span>Layers</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLeftTab('components')}
                  className={cn(
                    'flex items-center gap-1 rounded px-2 py-1 text-[11px] font-mono uppercase tracking-wider transition',
                    leftTab === 'components'
                      ? 'bg-accent-structure-muted text-accent-structure font-semibold'
                      : 'text-text-muted hover:bg-surface-raised hover:text-text-primary'
                  )}
                  title="Reusable symbols"
                >
                  <Boxes size={12} />
                  <span>Symbols</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setIsLeftSidebarOpen(false)}
                className="rounded p-1 text-text-muted transition hover:bg-surface-raised hover:text-text-primary"
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose size={13} />
              </button>
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto min-h-0">
              {leftTab === 'elements' && (
                <ErrorBoundary fallbackTitle="Toolbar failed to render">
                  <NodeToolbar className="h-full" />
                </ErrorBoundary>
              )}
              {leftTab === 'layers' && (
                <ErrorBoundary fallbackTitle="Layers panel failed to render">
                  <LayerPanel className="h-full" />
                </ErrorBoundary>
              )}
              {leftTab === 'components' && (
                <ErrorBoundary fallbackTitle="Components panel failed to render">
                  <ComponentPanel className="h-full" />
                </ErrorBoundary>
              )}
            </div>
          </div>
        ) : (
          /* Fixed Precision Left Rail (56px) */
          <div className="flex w-14 shrink-0 flex-col items-center gap-1 border-r border-border-default bg-surface p-1.5 z-20">
            <button
              type="button"
              onClick={() => setIsLeftSidebarOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded border border-border-default bg-surface-raised text-text-secondary hover:border-accent-structure hover:text-accent-structure transition"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen size={14} />
            </button>

            <div className="my-1 h-[1px] w-6 bg-border-default" aria-hidden />

            {/* Direct Tool Buttons */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTool('select');
                    setPendingInsertType(null);
                  }}
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded transition',
                    activeTool === 'select'
                      ? 'bg-accent-structure text-[#09151D] font-semibold shadow-sm'
                      : 'text-text-muted hover:bg-surface-raised hover:text-text-primary'
                  )}
                  aria-label="Select Tool (V)"
                >
                  <MousePointer2 size={14} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">Select (V)</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTool('pen');
                    setPendingInsertType(null);
                  }}
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded transition',
                    activeTool === 'pen'
                      ? 'bg-accent-structure text-[#09151D] font-semibold shadow-sm'
                      : 'text-text-muted hover:bg-surface-raised hover:text-text-primary'
                  )}
                  aria-label="Freehand Pen (P)"
                >
                  <Pen size={14} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">Pen (P)</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTool('eraser');
                    setPendingInsertType(null);
                  }}
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded transition',
                    activeTool === 'eraser'
                      ? 'bg-accent-structure text-[#09151D] font-semibold shadow-sm'
                      : 'text-text-muted hover:bg-surface-raised hover:text-text-primary'
                  )}
                  aria-label="Eraser (E)"
                >
                  <Eraser size={14} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">Eraser (E)</TooltipContent>
            </Tooltip>

            <div className="my-1 h-[1px] w-6 bg-border-default" aria-hidden />

            {/* Quick Panel Flyouts */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => {
                    setLeftTab('elements');
                    setIsLeftSidebarOpen(true);
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded text-text-muted hover:bg-surface-raised hover:text-text-primary transition"
                  aria-label="Insert Elements"
                >
                  <Plus size={15} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">Insert Palette</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => {
                    setLeftTab('layers');
                    setIsLeftSidebarOpen(true);
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded text-text-muted hover:bg-surface-raised hover:text-text-primary transition"
                  aria-label="Document Layers"
                >
                  <Layers size={15} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">Layers</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => {
                    setLeftTab('components');
                    setIsLeftSidebarOpen(true);
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded text-text-muted hover:bg-surface-raised hover:text-text-primary transition"
                  aria-label="Symbols & Components"
                >
                  <Boxes size={15} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">Symbols & Components</TooltipContent>
            </Tooltip>
          </div>
        )}

        {/* Center Canvas Area */}
        <div ref={canvasWrapRef} className="relative flex-1 overflow-hidden bg-canvas">
          <ErrorBoundary
            fallbackTitle="Canvas failed to render"
            fallbackDescription="Try starting a new layout or reloading the page."
          >
            {canvasSize.width > 0 && canvasSize.height > 0 && (
              <VectorCanvas width={canvasSize.width} height={canvasSize.height} />
            )}
          </ErrorBoundary>
        </div>

        {/* Clean Top Progress Bar on Compile */}
        {compileStream.isCompiling && (
          <div className="absolute top-0 left-0 right-0 h-0.5 z-50 animate-compile-strip pointer-events-none" />
        )}

        {/* Contextual Properties Inspector (Right Docked) */}
        {isPropertiesOpen && (
          <div
            style={{ width: `${inspectorWidth}px` }}
            className="relative flex shrink-0 flex-col overflow-hidden border-l border-border-default z-20"
          >
            {/* Inspector Resize Handle */}
            <div
              onMouseDown={handleInspectorResizeStart}
              className="absolute top-0 left-0 bottom-0 w-1 cursor-col-resize hover:bg-accent-structure transition-colors z-30"
              title="Drag to resize inspector"
            />
            <ErrorBoundary fallbackTitle="Properties panel failed">
              <PropertiesPanel
                className="w-full h-full overflow-y-auto"
                onClose={() => setIsPropertiesOpen(false)}
              />
            </ErrorBoundary>
          </div>
        )}

        {/* Collapsed Properties Rail Button */}
        {!isPropertiesOpen && (
          <div className="flex shrink-0 flex-col items-center border-l border-border-default bg-surface p-1.5 z-20">
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => setIsPropertiesOpen(true)}
                  title="Show Inspector (Cmd+B)"
                  aria-label="Show Inspector"
                  className="flex h-8 w-8 items-center justify-center rounded border border-border-default bg-surface-raised text-accent-structure hover:border-accent-structure transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-structure"
                >
                  <SlidersHorizontal size={14} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="left">Show Inspector (⌘B)</TooltipContent>
            </Tooltip>
          </div>
        )}

        {/* Collapsible Code & Live Review Drawer */}
        {isCompilerOpen && (
          <div
            style={{ width: `${codeDrawerWidth}px` }}
            className="relative flex shrink-0 flex-col gap-2 border-l border-border-default bg-surface-raised p-2 z-30 animate-in slide-in-from-right-4 duration-240"
          >
            {/* Code Drawer Resize Handle */}
            <div
              onMouseDown={handleCodeResizeStart}
              className="absolute top-0 left-0 bottom-0 w-1.5 cursor-col-resize hover:bg-accent-structure transition-colors z-40"
              title="Drag to resize code drawer"
            />
            {/* Compiler Code Section */}
            <div className="min-h-0 flex-1 flex flex-col border border-border-default rounded bg-surface overflow-hidden shadow-2xl">
              <div className="flex items-center justify-between border-b border-border-default bg-surface px-3 py-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
                  <Code2 size={13} className="text-accent-structure" />
                  <span>Code Stream</span>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsPreviewOpen((prev) => !prev)}
                    className="h-6 text-xs gap-1 px-2"
                  >
                    <Eye size={12} />
                    <span>{isPreviewOpen ? 'Hide Preview' : 'Live Preview'}</span>
                  </Button>
                  <button
                    type="button"
                    onClick={() => setIsCompilerOpen(false)}
                    className="rounded p-1 text-text-muted hover:bg-surface-raised hover:text-text-primary transition"
                    title="Close Code Drawer (Cmd+\)"
                    aria-label="Close Code Drawer"
                  >
                    <PanelLeftClose size={13} className="rotate-180" />
                  </button>
                </div>
              </div>
              <div className="flex-1 min-h-0">
                <ErrorBoundary fallbackTitle="Code inspector failed">
                  <CodeInspector
                    compileTarget={compileTarget}
                    onCompileTargetChange={handleTargetChange}
                    isCompiling={compileStream.isCompiling}
                    statusMessage={compileStream.statusMessage}
                    warnings={compileStream.warnings}
                    streamedText={compileStream.streamedText}
                    result={compileStream.result}
                    previousResult={compileStream.previousResult}
                    errorMessage={compileStream.errorMessage}
                    onCompile={handleCompile}
                    highlightedNodeId={selectedNodeId}
                    onNodeHighlightChange={selectNode}
                  />
                </ErrorBoundary>
              </div>
            </div>

            {/* Optional Live Review Split */}
            {isPreviewOpen && (
              <div className="min-h-0 flex-1 flex flex-col border border-border-default rounded bg-surface overflow-hidden shadow-2xl animate-in fade-in-0 duration-180">
                <div className="flex items-center justify-between border-b border-border-default bg-surface px-3 py-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
                    <Eye size={13} className="text-success" />
                    <span>Live Sandbox Preview</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsPreviewOpen(false)}
                    className="rounded p-1 text-text-muted hover:bg-surface-raised hover:text-text-primary transition"
                    title="Close Live Review"
                  >
                    <ChevronDown size={13} />
                  </button>
                </div>
                <div className="flex-1 min-h-0">
                  <ErrorBoundary fallbackTitle="Preview failed to render">
                    <PreviewIframe
                      target={compileTarget}
                      result={compileStream.result}
                      isCompiling={compileStream.isCompiling}
                      errorMessage={compileStream.errorMessage}
                      highlightedNodeId={selectedNodeId}
                      onNodeHighlightChange={selectNode}
                    />
                  </ErrorBoundary>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={isNewLayoutDialogOpen}
        onOpenChange={setIsNewLayoutDialogOpen}
        title="Start a new layout?"
        description="This clears the canvas and its undo history. Export a copy first to keep this layout."
        confirmLabel="Start new layout"
        variant="destructive"
        onConfirm={handleConfirmNewLayout}
      />
    </div>
  );
}

export default StudioLayout;