// components/canvas/NodeToolbar.tsx
'use client';

import { useCallback, useMemo } from 'react';
import {
  Square,
  Rows3,
  Columns3,
  Grid3x3,
  Type,
  MousePointerClick,
  Image as ImageIcon,
  TextCursorInput,
  LayoutPanelTop,
  Frame,
  Trash2,
  Undo2,
  Redo2,
} from 'lucide-react';
import { useCanvasStore, selectSelectedNode } from '@/store/useCanvasStore';
import type { ASTNodeType, LayoutProps } from '@/types/ast';
import { getDefaultDimensions } from '@/lib/canvas/nodeDefaults';

export interface NodePreset {
  id: string;
  type: ASTNodeType;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  build: () => {
    type: ASTNodeType;
    name: string;
    width: number;
    height: number;
    layoutProps: LayoutProps;
    textContent?: string;
    styleProps?: Record<string, string | number | boolean>;
  };
}

export const NODE_PRESETS: NodePreset[] = [
  {
    id: 'frame',
    type: 'frame',
    label: 'Frame',
    icon: Frame,
    build: () => ({
      type: 'frame',
      name: 'Frame',
      width: 1440,
      height: 900,
      layoutProps: { display: 'flex', direction: 'column', gap: 8, padding: 16, width: 1440, height: 900 },
      styleProps: { backgroundColor: '#ffffff', borderColor: '#cbd5e1', borderRadius: 0 },
    }),
  },
  {
    id: 'container',
    type: 'container',
    label: 'Container',
    icon: Square,
    build: () => ({
      type: 'container',
      name: 'Container',
      width: 400,
      height: 250,
      layoutProps: { display: 'block', width: 400, height: 250, padding: 8 },
    }),
  },
  {
    id: 'flex-row',
    type: 'flex',
    label: 'Flex Row',
    icon: Columns3,
    build: () => ({
      type: 'flex',
      name: 'FlexRow',
      width: 400,
      height: 250,
      layoutProps: { display: 'flex', direction: 'row', gap: 8, padding: 8, width: 400, height: 250 },
    }),
  },
  {
    id: 'flex-col',
    type: 'flex',
    label: 'Flex Column',
    icon: Rows3,
    build: () => ({
      type: 'flex',
      name: 'FlexCol',
      width: 400,
      height: 250,
      layoutProps: { display: 'flex', direction: 'column', gap: 8, padding: 8, width: 400, height: 250 },
    }),
  },
  {
    id: 'grid',
    type: 'grid',
    label: 'Grid',
    icon: Grid3x3,
    build: () => ({
      type: 'grid',
      name: 'Grid',
      width: 400,
      height: 250,
      layoutProps: { display: 'grid', gridCols: 2, gap: 8, padding: 8, width: 400, height: 250 },
    }),
  },
  {
    id: 'card',
    type: 'card',
    label: 'Card',
    icon: LayoutPanelTop,
    build: () => ({
      type: 'card',
      name: 'Card',
      width: 300,
      height: 180,
      layoutProps: { display: 'flex', direction: 'column', gap: 8, padding: 16, width: 300, height: 180 },
      styleProps: { backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: 8 },
    }),
  },
  {
    id: 'text',
    type: 'text',
    label: 'Text',
    icon: Type,
    build: () => ({
      type: 'text',
      name: 'Text',
      width: 150,
      height: 30,
      layoutProps: { display: 'block', width: 150, height: 30 },
      textContent: 'Text content',
      styleProps: { fontSize: 14, color: '#0f172a' },
    }),
  },
  {
    id: 'button',
    type: 'button',
    label: 'Button',
    icon: MousePointerClick,
    build: () => ({
      type: 'button',
      name: 'Button',
      width: 120,
      height: 40,
      layoutProps: { display: 'block', width: 120, height: 40, padding: [8, 16] },
      textContent: 'Click me',
      styleProps: { backgroundColor: '#388BFD', borderRadius: 4, color: '#ffffff', fontWeight: '600' },
    }),
  },
  {
    id: 'input',
    type: 'input',
    label: 'Input',
    icon: TextCursorInput,
    build: () => ({
      type: 'input',
      name: 'Input',
      width: 240,
      height: 40,
      layoutProps: { display: 'block', width: 240, height: 40 },
      styleProps: { backgroundColor: '#ffffff', borderColor: '#cbd5e1', borderRadius: 6 },
    }),
  },
  {
    id: 'image',
    type: 'image',
    label: 'Image',
    icon: ImageIcon,
    build: () => ({
      type: 'image',
      name: 'Image',
      width: 200,
      height: 150,
      layoutProps: { display: 'block', width: 200, height: 150 },
      styleProps: { backgroundColor: '#f1f5f9', borderRadius: 8 },
    }),
  },
];

export interface NodeToolbarProps {
  className?: string;
}

export function NodeToolbar({ className }: NodeToolbarProps): React.JSX.Element {
  const document = useCanvasStore((state) => state.document);
  const selectedNodeId = useCanvasStore((state) => state.selectedNodeId);
  const selectedNode = useCanvasStore(selectSelectedNode);
  const addNode = useCanvasStore((state) => state.addNode);
  const addFrame = useCanvasStore((state) => state.addFrame);
  const insertNodeAt = useCanvasStore((state) => state.insertNodeAt);
  const setPendingInsertType = useCanvasStore((state) => state.setPendingInsertType);
  const pendingInsertType = useCanvasStore((state) => state.pendingInsertType);
  const removeNode = useCanvasStore((state) => state.removeNode);
  const undo = useCanvasStore((state) => state.undo);
  const redo = useCanvasStore((state) => state.redo);
  const canUndo = useCanvasStore((state) => state.canUndo());
  const canRedo = useCanvasStore((state) => state.canRedo());

  const insertionTargetId = useMemo(() => {
    const CONTAINER_TYPES: ASTNodeType[] = ['container', 'flex', 'grid', 'card', 'frame'];
    if (selectedNode && CONTAINER_TYPES.includes(selectedNode.type)) {
      return selectedNode.id;
    }
    // Default to first frame if present, else root
    const firstFrame = document.root.children?.find((c) => c.type === 'frame');
    return firstFrame ? firstFrame.id : document.root.id;
  }, [selectedNode, document.root]);

  const handleAdd = useCallback(
    (preset: NodePreset) => {
      if (preset.type === 'frame') {
        addFrame('custom');
        return;
      }
      // Arm insertion on click or insert into current target
      setPendingInsertType(preset.type);
    },
    [addFrame, setPendingInsertType]
  );

  const handleDragStart = (e: React.DragEvent, preset: NodePreset) => {
    e.dataTransfer.setData('application/x-draw-layout-node-type', preset.type);
    e.dataTransfer.setData('text/plain', preset.type);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const structurePresets = useMemo(
    () => NODE_PRESETS.filter((p) => ['frame', 'container', 'flex-row', 'flex-col', 'grid', 'card'].includes(p.id)),
    []
  );
  const primitivePresets = useMemo(
    () => NODE_PRESETS.filter((p) => ['text', 'button', 'input', 'image'].includes(p.id)),
    []
  );

  return (
    <div
      role="toolbar"
      aria-label="Canvas node tools"
      className={`flex flex-col gap-3 bg-surface p-2.5 ${className ?? ''}`}
    >
      {/* Structure Group */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between px-1">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            STRUCTURE
          </span>
          <span className="font-mono text-[9px] text-text-disabled">LAYOUT BOXES</span>
        </div>
        <div className="grid grid-cols-2 gap-1">
          {structurePresets.map((preset) => {
            const Icon = preset.icon;
            const isPending = pendingInsertType === preset.type;
            return (
              <button
                key={preset.id}
                type="button"
                draggable
                onDragStart={(e) => handleDragStart(e, preset)}
                onClick={() => handleAdd(preset)}
                title={`Click or drag to place ${preset.label}`}
                aria-label={`Add ${preset.label}`}
                className={`flex items-center gap-1.5 rounded border p-1.5 text-[11px] font-medium transition cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-1.5 focus-visible:ring-accent-structure ${
                  isPending
                    ? 'border-accent-structure bg-accent-structure-muted text-accent-structure font-semibold shadow-sm'
                    : 'border-border-default bg-surface-raised text-text-secondary hover:border-border-strong hover:bg-surface-modal hover:text-text-primary active:translate-y-[0.5px]'
                }`}
              >
                <Icon size={13} className="shrink-0 text-accent-structure" />
                <span className="truncate">{preset.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="h-px bg-border-default/60" />

      {/* Primitives Group */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between px-1">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            PRIMITIVES
          </span>
          <span className="font-mono text-[9px] text-text-disabled">ELEMENTS</span>
        </div>
        <div className="grid grid-cols-2 gap-1">
          {primitivePresets.map((preset) => {
            const Icon = preset.icon;
            const isPending = pendingInsertType === preset.type;
            return (
              <button
                key={preset.id}
                type="button"
                draggable
                onDragStart={(e) => handleDragStart(e, preset)}
                onClick={() => handleAdd(preset)}
                title={`Click or drag to place ${preset.label}`}
                aria-label={`Add ${preset.label}`}
                className={`flex items-center gap-1.5 rounded border p-1.5 text-[11px] font-medium transition cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-1.5 focus-visible:ring-accent-structure ${
                  isPending
                    ? 'border-accent-structure bg-accent-structure-muted text-accent-structure font-semibold shadow-sm'
                    : 'border-border-default bg-surface-raised text-text-secondary hover:border-border-strong hover:bg-surface-modal hover:text-text-primary active:translate-y-[0.5px]'
                }`}
              >
                <Icon size={13} className="shrink-0 text-accent-generative" />
                <span className="truncate">{preset.label}</span>
              </button>
            );
          })}
        </div>
        <p className="px-1 pt-1 font-mono text-[10px] text-text-muted">
          Click component to arm insertion, or drag onto canvas.
        </p>
      </div>

      <div className="h-px bg-border-default/60" />

      {/* History Controls */}
      <div className="flex flex-col gap-1.5">
        <span className="px-1 text-xs font-semibold text-text-muted">
          History
        </span>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            title="Undo (⌘Z)"
            aria-label="Undo"
            className="flex flex-1 items-center justify-center gap-1.5 rounded border border-border-default bg-surface-raised py-1 text-text-secondary text-xs transition hover:border-border-strong hover:bg-surface-modal hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-none focus-visible:ring-1.5 focus-visible:ring-accent-structure active:translate-y-[0.5px]"
          >
            <Undo2 size={13} />
            <span>Undo</span>
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            title="Redo (⌘⇧Z)"
            aria-label="Redo"
            className="flex flex-1 items-center justify-center gap-1.5 rounded border border-border-default bg-surface-raised py-1 text-text-secondary text-xs transition hover:border-border-strong hover:bg-surface-modal hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-none focus-visible:ring-1.5 focus-visible:ring-accent-structure active:translate-y-[0.5px]"
          >
            <Redo2 size={13} />
            <span>Redo</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default NodeToolbar;