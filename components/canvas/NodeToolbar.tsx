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
  Trash2,
  Undo2,
  Redo2,
} from 'lucide-react';
import { useCanvasStore, selectSelectedNode } from '@/store/useCanvasStore';
import type { ASTNodeType, LayoutProps } from '@/types/ast';
import type { AddNodeInput } from '@/store/useCanvasStore';

// ---------------------------------------------------------------------------
// Node presets — each toolbar button maps to a concrete AddNodeInput.
// Presets live here (not in the store) because they encode *authoring*
// defaults, not persisted schema truth.
// ---------------------------------------------------------------------------

interface NodePreset {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  build: () => AddNodeInput;
}

function baseLayout(overrides: Partial<LayoutProps> = {}): LayoutProps {
  return {
    display: 'flex',
    direction: 'column',
    gap: 8,
    padding: 8,
    width: 'auto',
    height: 'auto',
    ...overrides,
  };
}

const NODE_PRESETS: NodePreset[] = [
  {
    id: 'container',
    label: 'Container',
    icon: Square,
    build: () => ({
      type: 'container' satisfies ASTNodeType,
      name: 'Container',
      layoutProps: baseLayout({ display: 'block' }),
    }),
  },
  {
    id: 'flex-row',
    label: 'Flex Row',
    icon: Columns3,
    build: () => ({
      type: 'flex' satisfies ASTNodeType,
      name: 'FlexRow',
      layoutProps: baseLayout({ display: 'flex', direction: 'row', alignment: 'start' }),
    }),
  },
  {
    id: 'flex-col',
    label: 'Flex Column',
    icon: Rows3,
    build: () => ({
      type: 'flex' satisfies ASTNodeType,
      name: 'FlexCol',
      layoutProps: baseLayout({ display: 'flex', direction: 'column', alignment: 'start' }),
    }),
  },
  {
    id: 'grid',
    label: 'Grid',
    icon: Grid3x3,
    build: () => ({
      type: 'grid' satisfies ASTNodeType,
      name: 'Grid',
      layoutProps: baseLayout({ display: 'grid', gridCols: 2 }),
    }),
  },
  {
    id: 'card',
    label: 'Card',
    icon: LayoutPanelTop,
    build: () => ({
      type: 'card' satisfies ASTNodeType,
      name: 'Card',
      layoutProps: baseLayout({ display: 'flex', direction: 'column', padding: 16 }),
    }),
  },
  {
    id: 'text',
    label: 'Text',
    icon: Type,
    build: () => ({
      type: 'text' satisfies ASTNodeType,
      name: 'Text',
      layoutProps: baseLayout({ display: 'block', width: 'auto', height: 'auto' }),
      textContent: 'Text content',
    }),
  },
  {
    id: 'button',
    label: 'Button',
    icon: MousePointerClick,
    build: () => ({
      type: 'button' satisfies ASTNodeType,
      name: 'Button',
      layoutProps: baseLayout({ display: 'block', width: 'auto', height: 'auto', padding: [8, 16] }),
      textContent: 'Click me',
    }),
  },
  {
    id: 'input',
    label: 'Input',
    icon: TextCursorInput,
    build: () => ({
      type: 'input' satisfies ASTNodeType,
      name: 'Input',
      layoutProps: baseLayout({ display: 'block', width: 'full', height: 'auto' }),
    }),
  },
  {
    id: 'image',
    label: 'Image',
    icon: ImageIcon,
    build: () => ({
      type: 'image' satisfies ASTNodeType,
      name: 'Image',
      layoutProps: baseLayout({ display: 'block', width: 'full', height: 200 }),
    }),
  },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export interface NodeToolbarProps {
  className?: string;
}

export function NodeToolbar({ className }: NodeToolbarProps) {
  const document = useCanvasStore((state) => state.document);
  const selectedNodeId = useCanvasStore((state) => state.selectedNodeId);
  const selectedNode = useCanvasStore(selectSelectedNode);
  const addNode = useCanvasStore((state) => state.addNode);
  const removeNode = useCanvasStore((state) => state.removeNode);
  const undo = useCanvasStore((state) => state.undo);
  const redo = useCanvasStore((state) => state.redo);
  const canUndo = useCanvasStore((state) => state.canUndo());
  const canRedo = useCanvasStore((state) => state.canRedo());

  // Only container-type nodes (container, flex, grid, card) make sensible
  // insertion targets. Leaf nodes (text, button, input, image) can't nest.
  const insertionTargetId = useMemo(() => {
    const CONTAINER_TYPES: ASTNodeType[] = ['container', 'flex', 'grid', 'card'];
    if (selectedNode && CONTAINER_TYPES.includes(selectedNode.type)) {
      return selectedNode.id;
    }
    return document.root.id;
  }, [selectedNode, document.root.id]);

  const handleAdd = useCallback(
    (preset: NodePreset) => {
      addNode(insertionTargetId, preset.build());
    },
    [addNode, insertionTargetId]
  );

  const handleDelete = useCallback(() => {
    if (!selectedNodeId || selectedNodeId === document.root.id) return;
    removeNode(selectedNodeId);
  }, [removeNode, selectedNodeId, document.root.id]);

  const isRootSelected = selectedNodeId === document.root.id;

  return (
    <div
      role="toolbar"
      aria-label="Canvas node tools"
      className={`flex flex-col gap-3 border-r border-slate-200 bg-white p-3 ${className ?? ''}`}
    >
      <div className="flex flex-col gap-1">
        <span className="px-1 text-xs font-medium uppercase tracking-wide text-slate-400">
          Add Node
        </span>
        <div className="grid grid-cols-3 gap-1">
          {NODE_PRESETS.map((preset) => {
            const Icon = preset.icon;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleAdd(preset)}
                title={`Add ${preset.label}`}
                aria-label={`Add ${preset.label}`}
                className="flex flex-col items-center gap-1 rounded-md border border-slate-200 p-2 text-slate-600 transition hover:border-sky-400 hover:bg-sky-50 hover:text-sky-600"
              >
                <Icon size={16} />
                <span className="text-[10px] leading-none">{preset.label}</span>
              </button>
            );
          })}
        </div>
        <p className="px-1 pt-1 text-[11px] text-slate-400">
          {selectedNode
            ? `Inserting into: ${
                insertionTargetId === document.root.id ? 'Root' : selectedNode.name
              }`
            : 'Inserting into: Root'}
        </p>
      </div>

      <div className="h-px bg-slate-200" />

      <div className="flex flex-col gap-1">
        <span className="px-1 text-xs font-medium uppercase tracking-wide text-slate-400">
          Edit
        </span>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            title="Undo"
            aria-label="Undo"
            className="flex flex-1 items-center justify-center gap-1 rounded-md border border-slate-200 p-2 text-slate-600 transition hover:border-sky-400 hover:bg-sky-50 hover:text-sky-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-slate-200 disabled:hover:bg-transparent"
          >
            <Undo2 size={16} />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            title="Redo"
            aria-label="Redo"
            className="flex flex-1 items-center justify-center gap-1 rounded-md border border-slate-200 p-2 text-slate-600 transition hover:border-sky-400 hover:bg-sky-50 hover:text-sky-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-slate-200 disabled:hover:bg-transparent"
          >
            <Redo2 size={16} />
          </button>
        </div>
        <button
          type="button"
          onClick={handleDelete}
          disabled={!selectedNodeId || isRootSelected}
          title={isRootSelected ? 'Root node cannot be deleted' : 'Delete selected node'}
          aria-label="Delete selected node"
          className="flex items-center justify-center gap-2 rounded-md border border-red-200 p-2 text-red-500 transition hover:border-red-400 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-red-200 disabled:hover:bg-transparent"
        >
          <Trash2 size={16} />
          <span className="text-xs">Delete Node</span>
        </button>
      </div>
    </div>
  );
}