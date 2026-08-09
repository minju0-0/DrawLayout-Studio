'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Stage, Layer, Rect, Text, Line } from 'react-konva';
import type Konva from 'konva';
import { useCanvasStore } from '@/store/useCanvasStore';
import type { ToolMode } from '@/store/useCanvasStore';
import { useResolvedLayout } from '@/lib/layout/useResolvedLayout';
import { computeSnap } from '@/lib/canvas/snapping';
import type { SnapBox, SnapGuide } from '@/lib/canvas/snapping';
import { COMPONENT_DRAG_MIME_TYPE } from '@/lib/canvas/dnd';
import { colors, getNodeTypeColor } from '@/lib/design/tokens';
import { CanvasControls } from '@/components/canvas/CanvasControls';
import { BreakpointSwitcher } from '@/components/canvas/BreakpointSwitcher';
import { PenToolbar } from '@/components/canvas/PenToolbar';
import { isContainerNode, isOverlayNode } from '@/types/ast';
import type { LayoutASTNode, ResolvedPosition } from '@/types/ast';
import { cn } from '@/lib/utils';
const MIN_NODE_SIZE = 20;
const HANDLE_SCREEN_SIZE = 9;
const ZOOM_STEP = 1.2;
interface Rect2D {
  x: number;
  y: number;
  width: number;
  height: number;
}
interface FlatEntry {
  node: LayoutASTNode;
  parent: LayoutASTNode | null;
  siblingIndex: number;
  depth: number;
}
function flattenTree(root: LayoutASTNode): FlatEntry[] {
  const out: FlatEntry[] = [{ node: root, parent: null, siblingIndex: 0, depth: 0 }];
  const walk = (node: LayoutASTNode, depth: number): void => {
    node.children?.forEach((child, i) => {
      out.push({ node: child, parent: node, siblingIndex: i, depth });
      walk(child, depth + 1);
    });
  };
  walk(root, 1);
  return out;
}
function intersects(a: Rect2D, b: Rect2D): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}
function normalizeRect(p1: { x: number; y: number }, p2: { x: number; y: number }): Rect2D {
  return {
    x: Math.min(p1.x, p2.x),
    y: Math.min(p1.y, p2.y),
    width: Math.abs(p1.x - p2.x),
    height: Math.abs(p1.y - p2.y),
  };
}
function hitTestContainer(
  pos: { x: number; y: number },
  entries: FlatEntry[],
  positions: Record<string, ResolvedPosition>,
  fallbackId: string
): string {
  let best: { id: string; depth: number } | null = null;
  for (const entry of entries) {
    if (isOverlayNode(entry.node)) continue;
    if (entry.parent !== null && !isContainerNode(entry.node)) continue;
    const box = positions[entry.node.id];
    if (!box) continue;
    const withinX = pos.x >= box.x && pos.x <= box.x + box.width;
    const withinY = pos.y >= box.y && pos.y <= box.y + box.height;
    if (withinX && withinY && (!best || entry.depth > best.depth)) {
      best = { id: entry.node.id, depth: entry.depth };
    }
  }
  return best?.id ?? fallbackId;
}
interface NodeBoxProps {
  entry: FlatEntry;
  box: ResolvedPosition;
  isSelected: boolean;
  isRoot: boolean;
  interactive: boolean;
  onSelect: (id: string, additive: boolean) => void;
  onDragEnd: (entry: FlatEntry, e: Konva.KonvaEventObject<DragEvent>) => void;
}
function NodeBox({ entry, box, isSelected, isRoot, interactive, onSelect, onDragEnd }: NodeBoxProps): React.JSX.Element {
  const { node } = entry;
  const isInstance = node.type === 'component-instance';
  const handleClick = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
      e.cancelBubble = true;
      const additive = e.evt.shiftKey || e.evt.metaKey || e.evt.ctrlKey;
      onSelect(node.id, additive);
    },
    [node.id, onSelect]
  );
  const handleDragEnd = useCallback(
    (e: Konva.KonvaEventObject<DragEvent>) => onDragEnd(entry, e),
    [entry, onDragEnd]
  );
  return (
    <>
      <Rect
        x={box.x}
        y={box.y}
        width={box.width}
        height={box.height}
        fill={isRoot ? colors.background.canvas : getNodeTypeColor(node.type)}
        opacity={isRoot ? 1 : node.children && node.children.length > 0 ? 0.15 : 0.35}
        stroke={isSelected ? colors.accent.primaryHover : isInstance ? colors.accent.primary : '#cbd5e1'}
        strokeWidth={isSelected ? 2.5 : isInstance ? 1.5 : 1}
        dash={isInstance && !isSelected ? [5, 3] : undefined}
        cornerRadius={4}
        listening={!isRoot && interactive}
        draggable={!isRoot && interactive}
        onClick={handleClick}
        onTap={handleClick}
        onDragEnd={handleDragEnd}
      />
      {!isRoot && (
        <Text
          x={box.x + 6}
          y={box.y + 4}
          text={`${node.name}${node.textContent ? `: ${node.textContent}` : ''}`}
          fontSize={11}
          fill="#1e293b"
          listening={false}
        />
      )}
    </>
  );
}
interface FreehandInkProps {
  node: LayoutASTNode;
  box: ResolvedPosition;
  isSelected: boolean;
  activeTool: ToolMode;
  zoom: number;
  erasingRef: React.RefObject<boolean>;
  onSelect: (id: string, additive: boolean) => void;
  onErase: (id: string) => void;
}
function FreehandInk({
  node,
  box,
  isSelected,
  activeTool,
  zoom,
  erasingRef,
  onSelect,
  onErase,
}: FreehandInkProps): React.JSX.Element | null {
  const stroke = node.strokeData?.[0];
  const handleClick = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
      e.cancelBubble = true;
      if (activeTool === 'eraser') {
        onErase(node.id);
        return;
      }
      const additive = e.evt.shiftKey || e.evt.metaKey || e.evt.ctrlKey;
      onSelect(node.id, additive);
    },
    [activeTool, node.id, onErase, onSelect]
  );
  const handleMouseEnter = useCallback(() => {
    if (activeTool === 'eraser' && erasingRef.current) onErase(node.id);
  }, [activeTool, erasingRef, node.id, onErase]);
  if (!stroke) return null;
  return (
    <>
      <Line
        x={box.x}
        y={box.y}
        points={stroke.points}
        stroke={stroke.color}
        strokeWidth={stroke.strokeWidth}
        opacity={stroke.opacity ?? (stroke.tool === 'highlighter' ? 0.4 : 1)}
        lineCap="round"
        lineJoin="round"
        globalCompositeOperation={stroke.tool === 'highlighter' ? 'multiply' : 'source-over'}
        hitStrokeWidth={Math.max(stroke.strokeWidth, 14 / zoom)}
        listening={activeTool !== 'pen'}
        onClick={handleClick}
        onTap={handleClick}
        onMouseEnter={handleMouseEnter}
      />
      {isSelected && (
        <Rect
          x={box.x}
          y={box.y}
          width={box.width}
          height={box.height}
          stroke={colors.accent.primaryHover}
          strokeWidth={1.5 / zoom}
          dash={[4 / zoom, 3 / zoom]}
          cornerRadius={4}
          listening={false}
        />
      )}
    </>
  );
}
interface ResizeHandlesProps {
  box: ResolvedPosition;
  zoom: number;
  siblings: SnapBox[];
  onResizeEnd: (width: number, height: number) => void;
  onGuidesChange: (guides: SnapGuide[]) => void;
}
function ResizeHandles({ box, zoom, siblings, onResizeEnd, onGuidesChange }: ResizeHandlesProps): React.JSX.Element {
  const size = HANDLE_SCREEN_SIZE / zoom;
  const [live, setLive] = useState<{ width: number; height: number } | null>(null);
  const width = live?.width ?? box.width;
  const height = live?.height ?? box.height;
  const snapCandidate = useCallback(
    (candidateWidth: number, candidateHeight: number) => {
      const moving: SnapBox = { id: 'resize-preview', x: box.x, y: box.y, width: candidateWidth, height: candidateHeight };
      const result = computeSnap(moving, siblings);
      onGuidesChange(result.guides);
      return {
        width: Math.max(MIN_NODE_SIZE, candidateWidth + result.dx),
        height: Math.max(MIN_NODE_SIZE, candidateHeight + result.dy),
      };
    },
    [box.x, box.y, onGuidesChange, siblings]
  );
  const finish = useCallback(
    (finalWidth: number, finalHeight: number) => {
      onResizeEnd(Math.round(Math.max(MIN_NODE_SIZE, finalWidth)), Math.round(Math.max(MIN_NODE_SIZE, finalHeight)));
      setLive(null);
      onGuidesChange([]);
    },
    [onGuidesChange, onResizeEnd]
  );
  const handleFill = colors.accent.primary;
  return (
    <>
      <Rect
        x={box.x + width - size / 2}
        y={box.y + height / 2 - size / 2}
        width={size}
        height={size}
        fill={handleFill}
        cornerRadius={size / 2}
        draggable
        dragBoundFunc={(pos) => ({ x: pos.x, y: box.y + height / 2 - size / 2 })}
        onDragMove={(e) => {
          const snapped = snapCandidate(e.target.x() + size / 2 - box.x, height);
          setLive({ width: snapped.width, height });
        }}
        onDragEnd={(e) => finish(e.target.x() + size / 2 - box.x, height)}
      />
      <Rect
        x={box.x + width / 2 - size / 2}
        y={box.y + height - size / 2}
        width={size}
        height={size}
        fill={handleFill}
        cornerRadius={size / 2}
        draggable
        dragBoundFunc={(pos) => ({ x: box.x + width / 2 - size / 2, y: pos.y })}
        onDragMove={(e) => {
          const snapped = snapCandidate(width, e.target.y() + size / 2 - box.y);
          setLive({ width, height: snapped.height });
        }}
        onDragEnd={(e) => finish(width, e.target.y() + size / 2 - box.y)}
      />
      <Rect
        x={box.x + width - size / 2}
        y={box.y + height - size / 2}
        width={size}
        height={size}
        fill={handleFill}
        cornerRadius={size / 4}
        draggable
        onDragMove={(e) => {
          const snapped = snapCandidate(
            e.target.x() + size / 2 - box.x,
            e.target.y() + size / 2 - box.y
          );
          setLive(snapped);
        }}
        onDragEnd={(e) =>
          finish(e.target.x() + size / 2 - box.x, e.target.y() + size / 2 - box.y)
        }
      />
    </>
  );
}
export interface VectorCanvasProps {
  width: number;
  height: number;
  className?: string;
}
export function VectorCanvas({ width, height, className }: VectorCanvasProps): React.JSX.Element {
  const stageRef = useRef<Konva.Stage>(null);
  const isMarqueeing = useRef(false);
  const document = useCanvasStore((state) => state.document);
  const viewport = useCanvasStore((state) => state.viewport);
  const selectedNodeIds = useCanvasStore((state) => state.selectedNodeIds);
  const selectNode = useCanvasStore((state) => state.selectNode);
  const toggleNodeSelection = useCanvasStore((state) => state.toggleNodeSelection);
  const setSelection = useCanvasStore((state) => state.setSelection);
  const clearSelection = useCanvasStore((state) => state.clearSelection);
  const reorderChildren = useCanvasStore((state) => state.reorderChildren);
  const updateNodeProps = useCanvasStore((state) => state.updateNodeProps);
  const zoomAt = useCanvasStore((state) => state.zoomAt);
  const panBy = useCanvasStore((state) => state.panBy);
  const resetView = useCanvasStore((state) => state.resetView);
  const fitToContent = useCanvasStore((state) => state.fitToContent);
  const activeTool = useCanvasStore((state) => state.activeTool);
  const setActiveTool = useCanvasStore((state) => state.setActiveTool);
  const addFreehandNode = useCanvasStore((state) => state.addFreehandNode);
  const eraseFreehandNode = useCanvasStore((state) => state.eraseFreehandNode);
  const addComponentInstance = useCanvasStore((state) => state.addComponentInstance);
  const strokeColor = useCanvasStore((state) => state.strokeColor);
  const strokeWidth = useCanvasStore((state) => state.strokeWidth);
  const resolved = useResolvedLayout(document.root, width, height);
  const flatEntries = useMemo(() => flattenTree(document.root), [document.root]);
  const [marquee, setMarquee] = useState<{ start: { x: number; y: number }; current: { x: number; y: number } } | null>(null);
  const marqueeRef = useRef<{ start: { x: number; y: number }; current: { x: number; y: number } } | null>(null);
  const [snapGuides, setSnapGuides] = useState<SnapGuide[]>([]);
  const isDrawingRef = useRef(false);
  const drawPointsRef = useRef<number[]>([]);
  const drawParentIdRef = useRef<string>('');
  const [livePoints, setLivePoints] = useState<number[] | null>(null);
  const isErasingRef = useRef(false);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'v' || e.key === 'V') setActiveTool('select');
      else if (e.key === 'p' || e.key === 'P') setActiveTool('pen');
      else if (e.key === 'e' || e.key === 'E') setActiveTool('eraser');
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [setActiveTool]);
  const visibleRect: Rect2D = useMemo(
    () => ({
      x: -viewport.pan.x / viewport.zoom,
      y: -viewport.pan.y / viewport.zoom,
      width: width / viewport.zoom,
      height: height / viewport.zoom,
    }),
    [viewport.pan.x, viewport.pan.y, viewport.zoom, width, height]
  );
  const culledEntries = useMemo(
    () =>
      flatEntries.filter((entry) => {
        const box = resolved.positions[entry.node.id];
        if (!box) return false;
        if (entry.parent === null) return true;
        return intersects(box, visibleRect);
      }),
    [flatEntries, resolved.positions, visibleRect]
  );
  const handleSelect = useCallback(
    (id: string, additive: boolean) => {
      if (additive) toggleNodeSelection(id);
      else selectNode(id);
    },
    [selectNode, toggleNodeSelection]
  );
  const handleNodeDragEnd = useCallback(
    (entry: FlatEntry, e: Konva.KonvaEventObject<DragEvent>) => {
      const { parent, siblingIndex } = entry;
      if (!parent?.children) return;
      const isRow = parent.layoutProps.display === 'flex' && parent.layoutProps.direction === 'row';
      const draggedCenter = isRow ? e.target.x() + e.target.width() / 2 : e.target.y() + e.target.height() / 2;
      let targetIndex = siblingIndex;
      let minDist = Infinity;
      parent.children.forEach((sibling, i) => {
        const box = resolved.positions[sibling.id];
        if (!box) return;
        const center = isRow ? box.x + box.width / 2 : box.y + box.height / 2;
        const dist = Math.abs(center - draggedCenter);
        if (dist < minDist) {
          minDist = dist;
          targetIndex = i;
        }
      });
      if (targetIndex !== siblingIndex) {
        reorderChildren(parent.id, siblingIndex, targetIndex);
      }
    },
    [reorderChildren, resolved.positions]
  );
  const handleWheel = useCallback(
    (e: Konva.KonvaEventObject<WheelEvent>) => {
      e.evt.preventDefault();
      const stage = stageRef.current;
      if (!stage) return;
      const pointer = stage.getPointerPosition() ?? { x: width / 2, y: height / 2 };
      if (e.evt.ctrlKey || e.evt.metaKey) {
        const factor = e.evt.deltaY > 0 ? 1 / 1.05 : 1.05;
        zoomAt(factor, pointer);
      } else {
        panBy(-e.evt.deltaX, -e.evt.deltaY);
      }
    },
    [panBy, width, height, zoomAt]
  );
  const handleStageMouseDown = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
      const stage = stageRef.current;
      if (!stage) return;
      if (activeTool === 'pen') {
        const pos = stage.getRelativePointerPosition();
        if (!pos) return;
        isDrawingRef.current = true;
        drawParentIdRef.current = hitTestContainer(pos, flatEntries, resolved.positions, document.root.id);
        drawPointsRef.current = [pos.x, pos.y];
        setLivePoints([pos.x, pos.y]);
        return;
      }
      if (activeTool === 'eraser') {
        isErasingRef.current = true;
        return;
      }
      if (e.target !== stage) return;
      const pos = stage.getRelativePointerPosition();
      if (!pos) return;
      isMarqueeing.current = true;
      marqueeRef.current = { start: pos, current: pos };
      setMarquee(marqueeRef.current);
    },
    [activeTool, document.root.id, flatEntries, resolved.positions]
  );
  const handleStageMouseMove = useCallback(() => {
    const stage = stageRef.current;
    if (isDrawingRef.current) {
      const pos = stage?.getRelativePointerPosition();
      if (!pos) return;
      drawPointsRef.current.push(pos.x, pos.y);
      setLivePoints(drawPointsRef.current.slice());
      return;
    }
    if (isErasingRef.current) return;
    if (!isMarqueeing.current) return;
    const pos = stage?.getRelativePointerPosition();
    if (!pos) return;
    if (!marqueeRef.current) return;
    marqueeRef.current = { ...marqueeRef.current, current: pos };
    setMarquee(marqueeRef.current);
  }, []);
  const handleStageMouseUp = useCallback(() => {
    if (isDrawingRef.current) {
      isDrawingRef.current = false;
      const points = drawPointsRef.current;
      drawPointsRef.current = [];
      setLivePoints(null);
      if (points.length >= 4) {
        addFreehandNode(drawParentIdRef.current, points);
      }
      return;
    }
    if (isErasingRef.current) {
      isErasingRef.current = false;
      return;
    }
    if (!isMarqueeing.current) {
      marqueeRef.current = null;
      setMarquee(null);
      return;
    }
    isMarqueeing.current = false;
    const m = marqueeRef.current;
    marqueeRef.current = null;
    setMarquee(null);
    if (!m) return;
    const rect = normalizeRect(m.start, m.current);
    if (rect.width < 4 && rect.height < 4) {
      clearSelection();
      return;
    }
    const hitIds = flatEntries
      .filter((entry) => entry.parent !== null && !isOverlayNode(entry.node))
      .filter((entry) => {
        const box = resolved.positions[entry.node.id];
        return box ? intersects(box, rect) : false;
      })
      .map((entry) => entry.node.id);
    setSelection(hitIds);
  }, [addFreehandNode, clearSelection, flatEntries, resolved.positions, setSelection]);
  const containerRef = useRef<HTMLDivElement>(null);
  const handleCanvasDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes(COMPONENT_DRAG_MIME_TYPE)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  }, []);
  const handleCanvasDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      const componentId = e.dataTransfer.getData(COMPONENT_DRAG_MIME_TYPE);
      if (!componentId) return;
      e.preventDefault();
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const pos = {
        x: (e.clientX - rect.left - viewport.pan.x) / viewport.zoom,
        y: (e.clientY - rect.top - viewport.pan.y) / viewport.zoom,
      };
      const parentId = hitTestContainer(pos, flatEntries, resolved.positions, document.root.id);
      addComponentInstance(parentId, componentId);
    },
    [addComponentInstance, document.root.id, flatEntries, resolved.positions, viewport.pan.x, viewport.pan.y, viewport.zoom]
  );
  const selectedEntry =
    selectedNodeIds.size === 1
      ? flatEntries.find((entry) => selectedNodeIds.has(entry.node.id) && entry.parent !== null)
      : undefined;
  const selectedBox = selectedEntry ? resolved.positions[selectedEntry.node.id] : undefined;
  const siblingSnapBoxes: SnapBox[] = useMemo(() => {
    if (!selectedEntry?.parent) return [];
    return (selectedEntry.parent.children ?? [])
      .filter((c) => c.id !== selectedEntry.node.id)
      .map((c) => resolved.positions[c.id])
      .filter((b): b is ResolvedPosition => Boolean(b))
      .map((b, i) => ({ id: `sibling-${i}`, ...b }));
  }, [selectedEntry, resolved.positions]);
  const handleResizeEnd = useCallback(
    (nodeId: string) => (w: number, h: number) => updateNodeProps(nodeId, { width: w, height: h }),
    [updateNodeProps]
  );
  const rootBox = resolved.positions[document.root.id];
  const handleZoomIn = useCallback(() => zoomAt(ZOOM_STEP, { x: width / 2, y: height / 2 }), [zoomAt, width, height]);
  const handleZoomOut = useCallback(() => zoomAt(1 / ZOOM_STEP, { x: width / 2, y: height / 2 }), [zoomAt, width, height]);
  const handleFit = useCallback(() => {
    if (!rootBox) return;
    fitToContent(rootBox.width, rootBox.height, width, height);
  }, [fitToContent, rootBox, width, height]);
  return (
    <div
      ref={containerRef}
      onDragOver={handleCanvasDragOver}
      onDrop={handleCanvasDrop}
      className={cn(
        'relative h-full w-full',
        activeTool === 'pen' && 'cursor-crosshair',
        activeTool === 'eraser' && 'cursor-cell',
        className
      )}
    >
      <Stage
        ref={stageRef}
        width={width}
        height={height}
        scaleX={viewport.zoom}
        scaleY={viewport.zoom}
        x={viewport.pan.x}
        y={viewport.pan.y}
        onWheel={handleWheel}
        onMouseDown={handleStageMouseDown}
        onMouseMove={handleStageMouseMove}
        onMouseUp={handleStageMouseUp}
        onTouchStart={handleStageMouseDown}
        onTouchMove={handleStageMouseMove}
        onTouchEnd={handleStageMouseUp}
      >
        <Layer>
          {culledEntries.map((entry) => {
            const box = resolved.positions[entry.node.id];
            if (!box) return null;
            const isRoot = entry.parent === null;
            if (isOverlayNode(entry.node)) {
              return (
                <FreehandInk
                  key={entry.node.id}
                  node={entry.node}
                  box={box}
                  isSelected={selectedNodeIds.has(entry.node.id)}
                  activeTool={activeTool}
                  zoom={viewport.zoom}
                  erasingRef={isErasingRef}
                  onSelect={handleSelect}
                  onErase={eraseFreehandNode}
                />
              );
            }
            return (
              <NodeBox
                key={entry.node.id}
                entry={entry}
                box={box}
                isRoot={isRoot}
                interactive={activeTool === 'select'}
                isSelected={selectedNodeIds.has(entry.node.id)}
                onSelect={handleSelect}
                onDragEnd={handleNodeDragEnd}
              />
            );
          })}
          {livePoints && livePoints.length >= 2 && (
            <Line
              points={livePoints}
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              opacity={0.85}
              lineCap="round"
              lineJoin="round"
              listening={false}
            />
          )}
          {selectedEntry && selectedBox && (
            <ResizeHandles
              box={selectedBox}
              zoom={viewport.zoom}
              siblings={siblingSnapBoxes}
              onResizeEnd={handleResizeEnd(selectedEntry.node.id)}
              onGuidesChange={setSnapGuides}
            />
          )}
          {snapGuides.map((guide, i) => (
            <Line
              key={`${guide.orientation}-${guide.position}-${i}`}
              points={
                guide.orientation === 'vertical'
                  ? [guide.position, visibleRect.y, guide.position, visibleRect.y + visibleRect.height]
                  : [visibleRect.x, guide.position, visibleRect.x + visibleRect.width, guide.position]
              }
              stroke={colors.semantic.info}
              strokeWidth={1 / viewport.zoom}
              dash={[4 / viewport.zoom, 3 / viewport.zoom]}
              listening={false}
            />
          ))}
          {marquee && (
            <Rect
              {...normalizeRect(marquee.start, marquee.current)}
              fill={colors.accent.primaryMuted}
              stroke={colors.accent.primary}
              strokeWidth={1 / viewport.zoom}
              listening={false}
            />
          )}
        </Layer>
      </Stage>
      <CanvasControls
        zoom={viewport.zoom}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onFitToContent={handleFit}
        onResetView={resetView}
        className="absolute bottom-3 left-3 z-10"
      />
      <PenToolbar className="absolute left-3 top-3 z-10" />
      <BreakpointSwitcher className="absolute right-3 top-3 z-10" />
      {resolved.error && (
        <div className="absolute right-3 top-14 z-20 max-w-xs rounded-md border border-danger/30 bg-danger-muted px-3 py-2 text-xs text-danger shadow-md">
          Layout resolution failed: {resolved.error}
        </div>
      )}
    </div>
  );
}
export default VectorCanvas;