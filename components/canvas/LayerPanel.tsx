'use client';

import { useCallback, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Layers,
  Frame,
  FolderPlus,
  Group as GroupIcon,
  Component,
  Type,
  Image as ImageIcon,
  MousePointerClick,
  TextCursorInput,
  PenLine,
  Square,
  Circle,
  Minus,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  LayoutPanelTop,
  Columns3,
  Rows3,
  Grid3x3,
} from 'lucide-react';
import { useCanvasStore } from '@/store/useCanvasStore';
import { LEAF_NODE_TYPES } from '@/types/ast';
import type { ASTNodeType, LayoutASTNode } from '@/types/ast';
import { cn } from '@/lib/utils';

const LEAF_TYPES = new Set<ASTNodeType>(LEAF_NODE_TYPES);

function getLayerIcon(type: ASTNodeType): React.ComponentType<{ size?: number; className?: string }> {
  switch (type) {
    case 'frame':
      return Frame;
    case 'container':
      return Square;
    case 'card':
      return LayoutPanelTop;
    case 'flex':
      return Columns3;
    case 'grid':
      return Grid3x3;
    case 'section':
      return FolderPlus;
    case 'group':
      return GroupIcon;
    case 'component-instance':
      return Component;
    case 'text':
      return Type;
    case 'image':
      return ImageIcon;
    case 'button':
      return MousePointerClick;
    case 'input':
      return TextCursorInput;
    case 'freehand':
      return PenLine;
    case 'rectangle':
      return Square;
    case 'ellipse':
      return Circle;
    case 'line':
      return Minus;
    default:
      return Frame;
  }
}

interface DropTarget {
  parentId: string;
  index: number;
}

interface LayerRowProps {
  node: LayoutASTNode;
  parentId: string | null;
  index: number;
  depth: number;
  isRoot: boolean;
}

function LayerRow({ node, parentId, index, depth, isRoot }: LayerRowProps): React.JSX.Element {
  const [collapsed, setCollapsed] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState(node.name);

  const selectedNodeId = useCanvasStore((state) => state.selectedNodeId);
  const selectedNodeIds = useCanvasStore((state) => state.selectedNodeIds);
  const selectNode = useCanvasStore((state) => state.selectNode);
  const toggleNodeSelection = useCanvasStore((state) => state.toggleNodeSelection);
  const moveNode = useCanvasStore((state) => state.moveNode);
  const toggleLock = useCanvasStore((state) => state.toggleLock);
  const toggleVisibility = useCanvasStore((state) => state.toggleVisibility);
  const updateNodeName = useCanvasStore((state) => state.updateNodeName);

  const [dropEdge, setDropEdge] = useState<'above' | 'below' | 'inside' | null>(null);

  const hasChildren = Boolean(node.children && node.children.length > 0);
  const isSelected = selectedNodeIds.has(node.id);
  const isPrimary = selectedNodeId === node.id;
  const canAcceptChildren = !LEAF_TYPES.has(node.type);
  const isLocked = node.locked === true;
  const isHidden = node.hidden === true;

  const Icon = getLayerIcon(node.type);

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.shiftKey || e.metaKey || e.ctrlKey) {
        toggleNodeSelection(node.id);
      } else {
        selectNode(node.id);
      }
    },
    [node.id, selectNode, toggleNodeSelection]
  );

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isRoot) {
      setNameDraft(node.name);
      setIsRenaming(true);
    }
  };

  const commitRename = () => {
    const trimmed = nameDraft.trim();
    if (trimmed && trimmed !== node.name) {
      updateNodeName(node.id, trimmed);
    }
    setIsRenaming(false);
  };

  const handleDragStart = useCallback(
    (e: React.DragEvent) => {
      if (isRoot || isLocked) {
        e.preventDefault();
        return;
      }
      e.dataTransfer.setData('text/draw-layout-node-id', node.id);
      e.dataTransfer.effectAllowed = 'move';
    },
    [isLocked, isRoot, node.id]
  );

  const resolveDropTarget = useCallback(
    (e: React.DragEvent): { target: DropTarget; edge: 'above' | 'below' | 'inside' } => {
      const rect = e.currentTarget.getBoundingClientRect();
      const relativeY = (e.clientY - rect.top) / rect.height;
      if (canAcceptChildren && relativeY > 0.25 && relativeY < 0.75) {
        return {
          target: { parentId: node.id, index: node.children?.length ?? 0 },
          edge: 'inside',
        };
      }
      if (!parentId) {
        return { target: { parentId: node.id, index: node.children?.length ?? 0 }, edge: 'inside' };
      }
      if (relativeY <= 0.5) {
        return { target: { parentId, index }, edge: 'above' };
      }
      return { target: { parentId, index: index + 1 }, edge: 'below' };
    },
    [canAcceptChildren, index, node.children?.length, node.id, parentId]
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      setDropEdge(resolveDropTarget(e).edge);
    },
    [resolveDropTarget]
  );

  const handleDragLeave = useCallback(() => setDropEdge(null), []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDropEdge(null);
      const draggedId = e.dataTransfer.getData('text/draw-layout-node-id');
      if (!draggedId || draggedId === node.id) return;
      const { target } = resolveDropTarget(e);
      moveNode(draggedId, target.parentId, target.index);
    },
    [moveNode, node.id, resolveDropTarget]
  );

  return (
    <div>
      <div
        role="treeitem"
        aria-selected={isSelected}
        draggable={!isRoot && !isLocked}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        style={{ paddingLeft: 6 + depth * 12 }}
        className={cn(
          'group flex cursor-pointer items-center gap-1.5 rounded py-1 pr-1.5 text-xs transition-colors',
          isSelected
            ? 'bg-accent-structure-muted text-text-primary font-medium'
            : 'text-text-secondary hover:bg-surface-raised hover:text-text-primary',
          isPrimary && 'ring-1 ring-inset ring-accent-structure',
          isLocked && 'opacity-60',
          isHidden && 'opacity-40 line-through',
          dropEdge === 'above' && 'border-t-2 border-accent-structure',
          dropEdge === 'below' && 'border-b-2 border-accent-structure',
          dropEdge === 'inside' && 'outline outline-1 outline-accent-structure'
        )}
      >
        {/* Expand / Collapse Chevron */}
        {hasChildren ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setCollapsed((c) => !c);
            }}
            className="shrink-0 text-text-muted hover:text-text-primary"
            aria-label={collapsed ? 'Expand' : 'Collapse'}
          >
            {collapsed ? <ChevronRight size={11} /> : <ChevronDown size={11} />}
          </button>
        ) : (
          <span className="w-2.5 shrink-0" />
        )}

        {/* Type Icon */}
        <Icon size={12} className={cn('shrink-0', isSelected ? 'text-accent-structure' : 'text-text-muted')} />

        {/* Label or Inline Input */}
        {isRenaming ? (
          <input
            autoFocus
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename();
              if (e.key === 'Escape') setIsRenaming(false);
            }}
            className="h-5 min-w-0 flex-1 rounded bg-surface-raised px-1 font-mono text-xs text-text-primary outline-none ring-1 ring-accent-structure"
          />
        ) : (
          <span className="min-w-0 flex-1 truncate font-mono text-[11px]">{node.name}</span>
        )}

        {/* Specimen Taxonomy Badge */}
        <span className="font-mono text-[9px] uppercase tracking-wider text-text-disabled group-hover:text-text-muted shrink-0">
          {node.type}
        </span>

        {/* Hover / Status Actions (Visibility & Lock) */}
        {!isRoot && (
          <div className="ml-1 flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleVisibility(node.id);
              }}
              className={cn(
                'rounded p-0.5 text-text-muted hover:text-text-primary',
                isHidden && 'opacity-100 text-accent-generative'
              )}
              aria-label={isHidden ? 'Show layer' : 'Hide layer'}
            >
              {isHidden ? <EyeOff size={11} /> : <Eye size={11} />}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleLock(node.id);
              }}
              className={cn(
                'rounded p-0.5 text-text-muted hover:text-text-primary',
                isLocked && 'opacity-100 text-accent-generative'
              )}
              aria-label={isLocked ? 'Unlock layer' : 'Lock layer'}
            >
              {isLocked ? <Lock size={11} /> : <Unlock size={11} />}
            </button>
          </div>
        )}
      </div>

      {/* Children Subtree */}
      {hasChildren && !collapsed && (
        <div role="group">
          {node.children!.map((child, childIndex) => (
            <LayerRow
              key={child.id}
              node={child}
              parentId={node.id}
              index={childIndex}
              depth={depth + 1}
              isRoot={false}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export interface LayerPanelProps {
  className?: string;
}

export function LayerPanel({ className }: LayerPanelProps): React.JSX.Element {
  const root = useCanvasStore((state) => state.document.root);

  return (
    <div className={cn('flex flex-col h-full bg-surface', className)}>
      <div className="flex shrink-0 items-center justify-between border-b border-border-default px-3 py-2 text-xs font-medium text-text-muted">
        <div className="flex items-center gap-1.5">
          <Layers size={13} className="text-accent-structure" />
          <span className="font-semibold text-text-primary">Layers</span>
        </div>
        <span className="text-[11px] text-text-muted tabular-nums">
          {root.children?.length ?? 0} items
        </span>
      </div>
      <div role="tree" className="flex-1 overflow-y-auto p-1">
        {root.children && root.children.length > 0 ? (
          root.children.map((frameOrNode, idx) => (
            <LayerRow
              key={frameOrNode.id}
              node={frameOrNode}
              parentId={root.id}
              index={idx}
              depth={0}
              isRoot={false}
            />
          ))
        ) : (
          <div className="p-4 text-center font-mono text-[11px] text-text-muted">
            No frames or layers yet. Insert a frame to begin.
          </div>
        )}
      </div>
    </div>
  );
}

export default LayerPanel;