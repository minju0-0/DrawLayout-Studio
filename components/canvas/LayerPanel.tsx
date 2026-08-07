'use client';
import { useCallback, useState } from 'react';
import { ChevronDown, ChevronRight, Layers } from 'lucide-react';
import { useCanvasStore } from '@/store/useCanvasStore';
import { getNodeTypeColor } from '@/lib/design/tokens';
import { LEAF_NODE_TYPES } from '@/types/ast';
import type { ASTNodeType, LayoutASTNode } from '@/types/ast';
import { cn } from '@/lib/utils';

const LEAF_TYPES = new Set<ASTNodeType>(LEAF_NODE_TYPES);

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
  const selectedNodeId = useCanvasStore((state) => state.selectedNodeId);
  const selectedNodeIds = useCanvasStore((state) => state.selectedNodeIds);
  const selectNode = useCanvasStore((state) => state.selectNode);
  const toggleNodeSelection = useCanvasStore((state) => state.toggleNodeSelection);
  const moveNode = useCanvasStore((state) => state.moveNode);
  const [dropEdge, setDropEdge] = useState<'above' | 'below' | 'inside' | null>(null);

  const hasChildren = Boolean(node.children && node.children.length > 0);
  const isSelected = selectedNodeIds.has(node.id);
  const isPrimary = selectedNodeId === node.id;
  const canAcceptChildren = !LEAF_TYPES.has(node.type);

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

  const handleDragStart = useCallback(
    (e: React.DragEvent) => {
      if (isRoot) {
        e.preventDefault();
        return;
      }
      e.dataTransfer.setData('text/draw-layout-node-id', node.id);
      e.dataTransfer.effectAllowed = 'move';
    },
    [isRoot, node.id]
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
        // Root row with no siblings to reorder against — only "inside" is valid.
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
      // moveNode (store/useCanvasStore.ts) handles both cross-parent moves
      // and same-parent reordering — it accounts for the index shift caused
      // by removing the node before re-inserting it.
      moveNode(draggedId, target.parentId, target.index);
    },
    [moveNode, node.id, resolveDropTarget]
  );

  return (
    <div>
      <div
        role="treeitem"
        aria-selected={isSelected}
        draggable={!isRoot}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleClick}
        style={{ paddingLeft: 8 + depth * 14 }}
        className={cn(
          'group flex cursor-pointer items-center gap-1.5 rounded-md py-1 pr-2 text-xs transition-colors',
          isSelected
            ? 'bg-accent-primary-muted text-text-primary'
            : 'text-text-secondary hover:bg-white/5 hover:text-text-primary',
          isPrimary && 'ring-1 ring-inset ring-accent-primary',
          dropEdge === 'above' && 'border-t-2 border-accent-primary',
          dropEdge === 'below' && 'border-b-2 border-accent-primary',
          dropEdge === 'inside' && 'outline outline-1 outline-accent-primary'
        )}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setCollapsed((c) => !c);
            }}
            className="shrink-0 text-text-disabled hover:text-text-secondary"
            aria-label={collapsed ? 'Expand' : 'Collapse'}
          >
            {collapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
          </button>
        ) : (
          <span className="w-3 shrink-0" />
        )}
        <span
          className="h-2 w-2 shrink-0 rounded-sm"
          style={{ backgroundColor: getNodeTypeColor(node.type) }}
          aria-hidden
        />
        <span className="truncate">{node.name}</span>
        <span className="ml-auto shrink-0 text-[10px] uppercase tracking-wide text-text-disabled">
          {node.type}
        </span>
      </div>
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
    <div className={cn('flex flex-col', className)}>
      <div className="flex shrink-0 items-center gap-1.5 border-b border-border-default px-2 py-1.5 text-[11px] font-medium uppercase tracking-wide text-text-muted">
        <Layers size={12} />
        Layers
      </div>
      <div role="tree" className="flex-1 overflow-y-auto p-1">
        <LayerRow node={root} parentId={null} index={0} depth={0} isRoot />
      </div>
    </div>
  );
}

export default LayerPanel;