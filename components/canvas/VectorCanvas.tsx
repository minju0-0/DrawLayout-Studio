// components/canvas/VectorCanvas.tsx
'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Stage, Layer, Rect, Text, Line, Group, Image as KonvaImage } from 'react-konva';
import type Konva from 'konva';
import { useCanvasStore } from '@/store/useCanvasStore';
import { useResolvedLayout } from '@/lib/layout/useResolvedLayout';
import { computeSnap } from '@/lib/canvas/snapping';
import type { SnapBox, SnapGuide } from '@/lib/canvas/snapping';
import { CanvasControls } from '@/components/canvas/CanvasControls';
import { CanvasRuler } from '@/components/canvas/CanvasRuler';
import { UnifiedCreationPill } from '@/components/canvas/UnifiedCreationPill';
import { NodeDirectivePopover } from '@/components/canvas/NodeDirectivePopover';
import { UploadCloud } from 'lucide-react';
import { isOverlayNode } from '@/types/ast';
import type { ASTNodeType, LayoutASTNode, ResolvedPosition } from '@/types/ast';
import { getDefaultDimensions } from '@/lib/canvas/nodeDefaults';
import { cn } from '@/lib/utils';

const MIN_NODE_SIZE = 15;
const HANDLE_SIZE = 8;
const ZOOM_STEP = 1.25;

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
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function normalizeRect(p1: { x: number; y: number }, p2: { x: number; y: number }): Rect2D {
  return {
    x: Math.min(p1.x, p2.x),
    y: Math.min(p1.y, p2.y),
    width: Math.abs(p1.x - p2.x),
    height: Math.abs(p1.y - p2.y),
  };
}

// ---------------------------------------------------------------------------
// Canvas Image Component
// ---------------------------------------------------------------------------

function CanvasImageRenderer({
  src,
  box,
  radius,
}: {
  src: string;
  box: ResolvedPosition;
  radius: number;
}): React.JSX.Element | null {
  const [image, setImage] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    let isMounted = true;
    if (!src) {
      setImage(null);
      return;
    }
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.src = src;
    img.onload = () => {
      if (isMounted) setImage(img);
    };
    return () => {
      isMounted = false;
      img.onload = null;
    };
  }, [src]);

  if (!image) return null;

  return (
    <KonvaImage
      x={box.x}
      y={box.y}
      width={box.width}
      height={box.height}
      image={image}
      cornerRadius={radius}
      listening={false}
    />
  );
}

// ---------------------------------------------------------------------------
// 8-Handle Transform System
// ---------------------------------------------------------------------------

interface TransformBoxProps {
  box: ResolvedPosition;
  zoom: number;
  snapTargets: SnapBox[];
  onTransformChange: (patch: { x?: number; y?: number; width?: number; height?: number }) => void;
  onTransformEnd: (patch: { x?: number; y?: number; width?: number; height?: number }) => void;
  onGuidesChange: (guides: SnapGuide[]) => void;
}

function TransformBox({
  box,
  zoom,
  snapTargets,
  onTransformChange,
  onTransformEnd,
  onGuidesChange,
}: TransformBoxProps): React.JSX.Element {
  const handleSize = HANDLE_SIZE / zoom;
  const [live, setLive] = useState<{ x: number; y: number; width: number; height: number } | null>(null);

  const curX = live?.x ?? box.x;
  const curY = live?.y ?? box.y;
  const curWidth = live?.width ?? box.width;
  const curHeight = live?.height ?? box.height;

  const startDragState = useRef<{
    startX: number;
    startY: number;
    initialX: number;
    initialY: number;
    initialWidth: number;
    initialHeight: number;
    handle: string;
  } | null>(null);

  const handleDragStart = (handle: string, e: Konva.KonvaEventObject<DragEvent>) => {
    startDragState.current = {
      startX: e.evt.clientX,
      startY: e.evt.clientY,
      initialX: box.x,
      initialY: box.y,
      initialWidth: box.width,
      initialHeight: box.height,
      handle,
    };
  };

  const handleHandleDragMove = (
    handle: string,
    e: Konva.KonvaEventObject<DragEvent>
  ) => {
    if (!startDragState.current) return;
    const { initialX, initialY, initialWidth, initialHeight } = startDragState.current;

    const dx = (e.evt.clientX - startDragState.current.startX) / zoom;
    const dy = (e.evt.clientY - startDragState.current.startY) / zoom;

    let newX = initialX;
    let newY = initialY;
    let newWidth = initialWidth;
    let newHeight = initialHeight;

    if (handle.includes('r')) newWidth = Math.max(MIN_NODE_SIZE, initialWidth + dx);
    if (handle.includes('l')) {
      const w = Math.max(MIN_NODE_SIZE, initialWidth - dx);
      newX = initialX + (initialWidth - w);
      newWidth = w;
    }
    if (handle.includes('b')) newHeight = Math.max(MIN_NODE_SIZE, initialHeight + dy);
    if (handle.includes('t')) {
      const h = Math.max(MIN_NODE_SIZE, initialHeight - dy);
      newY = initialY + (initialHeight - h);
      newHeight = h;
    }

    const moving: SnapBox = {
      id: 'transform-preview',
      x: newX,
      y: newY,
      width: newWidth,
      height: newHeight,
    };
    const snap = computeSnap(moving, snapTargets);
    onGuidesChange(snap.guides);

    const snappedX = Math.round(newX + snap.dx);
    const snappedY = Math.round(newY + snap.dy);
    const snappedW = Math.round(newWidth);
    const snappedH = Math.round(newHeight);

    setLive({ x: snappedX, y: snappedY, width: snappedW, height: snappedH });
    onTransformChange({ x: snappedX, y: snappedY, width: snappedW, height: snappedH });
  };

  const handleDragEnd = () => {
    if (live) {
      onTransformEnd({ x: live.x, y: live.y, width: live.width, height: live.height });
    }
    startDragState.current = null;
    setLive(null);
    onGuidesChange([]);
  };

  const handleColor = '#388BFD';
  const handleStroke = '#0B0F14';

  return (
    <Group x={curX} y={curY}>
      <Rect
        x={0}
        y={0}
        width={curWidth}
        height={curHeight}
        stroke={handleColor}
        strokeWidth={1.5 / zoom}
        listening={false}
      />

      {/* 4 Corner Handles */}
      <Rect
        x={-handleSize / 2}
        y={-handleSize / 2}
        width={handleSize}
        height={handleSize}
        fill={handleStroke}
        stroke={handleColor}
        strokeWidth={1.5 / zoom}
        draggable
        onDragStart={(e) => handleDragStart('tl', e)}
        onDragMove={(e) => handleHandleDragMove('tl', e)}
        onDragEnd={handleDragEnd}
      />
      <Rect
        x={curWidth - handleSize / 2}
        y={-handleSize / 2}
        width={handleSize}
        height={handleSize}
        fill={handleStroke}
        stroke={handleColor}
        strokeWidth={1.5 / zoom}
        draggable
        onDragStart={(e) => handleDragStart('tr', e)}
        onDragMove={(e) => handleHandleDragMove('tr', e)}
        onDragEnd={handleDragEnd}
      />
      <Rect
        x={curWidth - handleSize / 2}
        y={curHeight - handleSize / 2}
        width={handleSize}
        height={handleSize}
        fill={handleStroke}
        stroke={handleColor}
        strokeWidth={1.5 / zoom}
        draggable
        onDragStart={(e) => handleDragStart('br', e)}
        onDragMove={(e) => handleHandleDragMove('br', e)}
        onDragEnd={handleDragEnd}
      />
      <Rect
        x={-handleSize / 2}
        y={curHeight - handleSize / 2}
        width={handleSize}
        height={handleSize}
        fill={handleStroke}
        stroke={handleColor}
        strokeWidth={1.5 / zoom}
        draggable
        onDragStart={(e) => handleDragStart('bl', e)}
        onDragMove={(e) => handleHandleDragMove('bl', e)}
        onDragEnd={handleDragEnd}
      />

      {/* 4 Edge Midpoint Handles */}
      <Rect
        x={curWidth / 2 - handleSize / 2}
        y={-handleSize / 2}
        width={handleSize}
        height={handleSize}
        fill={handleStroke}
        stroke={handleColor}
        strokeWidth={1.5 / zoom}
        draggable
        onDragStart={(e) => handleDragStart('t', e)}
        onDragMove={(e) => handleHandleDragMove('t', e)}
        onDragEnd={handleDragEnd}
      />
      <Rect
        x={curWidth / 2 - handleSize / 2}
        y={curHeight - handleSize / 2}
        width={handleSize}
        height={handleSize}
        fill={handleStroke}
        stroke={handleColor}
        strokeWidth={1.5 / zoom}
        draggable
        onDragStart={(e) => handleDragStart('b', e)}
        onDragMove={(e) => handleHandleDragMove('b', e)}
        onDragEnd={handleDragEnd}
      />
      <Rect
        x={-handleSize / 2}
        y={curHeight / 2 - handleSize / 2}
        width={handleSize}
        height={handleSize}
        fill={handleStroke}
        stroke={handleColor}
        strokeWidth={1.5 / zoom}
        draggable
        onDragStart={(e) => handleDragStart('l', e)}
        onDragMove={(e) => handleHandleDragMove('l', e)}
        onDragEnd={handleDragEnd}
      />
      <Rect
        x={curWidth - handleSize / 2}
        y={curHeight / 2 - handleSize / 2}
        width={handleSize}
        height={handleSize}
        fill={handleStroke}
        stroke={handleColor}
        strokeWidth={1.5 / zoom}
        draggable
        onDragStart={(e) => handleDragStart('r', e)}
        onDragMove={(e) => handleHandleDragMove('r', e)}
        onDragEnd={handleDragEnd}
      />
    </Group>
  );
}

// ---------------------------------------------------------------------------
// Node Box (Renders component visuals)
// ---------------------------------------------------------------------------

interface NodeBoxProps {
  entry: FlatEntry;
  box: ResolvedPosition;
  isSelected: boolean;
  isRoot: boolean;
  isFrameDropTarget: boolean;
  zoom: number;
  activeTool?: string;
  onSelect: (id: string, additive: boolean) => void;
  onEraseNode?: (id: string) => void;
  onDragStart: (entry: FlatEntry, e: Konva.KonvaEventObject<DragEvent>) => void;
  onDragMove: (entry: FlatEntry, e: Konva.KonvaEventObject<DragEvent>) => void;
  onDragEnd: (entry: FlatEntry, e: Konva.KonvaEventObject<DragEvent>) => void;
}

function NodeBox({
  entry,
  box,
  isSelected,
  isRoot,
  isFrameDropTarget,
  zoom,
  activeTool,
  onSelect,
  onEraseNode,
  onDragStart,
  onDragMove,
  onDragEnd,
}: NodeBoxProps): React.JSX.Element | null {
  const { node } = entry;
  if (node.hidden) return null;

  const isFreehand = node.type === 'freehand';
  const isFrame = node.type === 'frame';
  const isButton = node.type === 'button';
  const isInput = node.type === 'input';
  const isText = node.type === 'text';
  const isImage = node.type === 'image';
  const isCard = node.type === 'card';
  const isFlex = node.type === 'flex';
  const isGrid = node.type === 'grid';
  const isContainer = node.type === 'container';

  const isInteractive = !isRoot && !node.locked && activeTool !== 'pen';

  const handleClick = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
      e.cancelBubble = true;
      if (activeTool === 'eraser') {
        if (onEraseNode) onEraseNode(node.id);
        return;
      }
      if (!isInteractive) return;
      const additive = e.evt.shiftKey || e.evt.metaKey || e.evt.ctrlKey;
      onSelect(node.id, additive);
    },
    [activeTool, isInteractive, node.id, onEraseNode, onSelect]
  );

  // Freehand nodes render purely as vector strokes, selectable and draggable on canvas
  if (isFreehand) {
    return (
      <Group
        x={box.x}
        y={box.y}
        draggable={isInteractive}
        listening={isInteractive || activeTool === 'eraser'}
        onClick={handleClick}
        onTap={handleClick}
        onDragStart={(e) => onDragStart(entry, e)}
        onDragMove={(e) => onDragMove(entry, e)}
        onDragEnd={(e) => onDragEnd(entry, e)}
      >
        {node.strokeData?.map((stroke, index) => (
          <Line
            key={index}
            points={stroke.points}
            stroke={isSelected ? '#388BFD' : stroke.color || '#388BFD'}
            strokeWidth={Number(stroke.strokeWidth || 3)}
            tension={0.4}
            lineCap="round"
            lineJoin="round"
            hitStrokeWidth={Math.max(16, Number(stroke.strokeWidth || 3) + 12)}
            listening={true}
          />
        ))}
      </Group>
    );
  }

  let fill = isRoot ? 'transparent' : '#ffffff';
  if (isButton) fill = String(node.styleProps?.backgroundColor ?? '#388BFD');
  if (isInput) fill = String(node.styleProps?.backgroundColor ?? '#ffffff');
  if (isImage) fill = String(node.styleProps?.backgroundColor ?? '#f1f5f9');
  if (isText) fill = 'transparent';
  if (isCard) fill = String(node.styleProps?.backgroundColor ?? '#ffffff');
  if (isFlex || isGrid || isContainer)
    fill = String(node.styleProps?.backgroundColor ?? 'rgba(255,255,255,0.03)');
  if (isFrame) fill = String(node.styleProps?.backgroundColor ?? '#ffffff');

  let stroke = isSelected
    ? '#388BFD'
    : isFrameDropTarget
      ? '#388BFD'
      : node.type === 'component-instance'
        ? '#0969DA'
        : isFrame
          ? '#202D3D'
          : isCard
            ? '#CBD5E1'
            : isInput
              ? '#CBD5E1'
              : isText
                ? 'transparent'
                : 'rgba(0, 0, 0, 0.12)';

  const strokeWidth = isFrameDropTarget ? 3 / zoom : isSelected ? 2 / zoom : 1 / zoom;
  const radius = Number(
    node.styleProps?.borderRadius ?? (isButton ? 4 : isCard ? 6 : isFrame ? 0 : 4)
  );

  const imageSrc = isImage ? String(node.styleProps?.src ?? '') : '';

  return (
    <Group>
      {/* Frame Header (Page Size) */}
      {isFrame && (
        <Group x={box.x} y={box.y - 20 / zoom} onClick={handleClick}>
          <Text
            x={2}
            y={0}
            text={`${node.name}  ${Math.round(box.width)} × ${Math.round(box.height)}`}
            fontSize={10 / zoom}
            fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
            fill={isSelected ? '#388BFD' : '#8B93A1'}
            fontStyle={isSelected ? 'bold' : 'normal'}
          />
        </Group>
      )}

      {/* Main Shape */}
      <Rect
        x={box.x}
        y={box.y}
        width={box.width}
        height={box.height}
        fill={fill}
        opacity={isRoot ? 0 : isFrame ? 1 : 0.98}
        stroke={stroke}
        strokeWidth={strokeWidth}
        cornerRadius={radius}
        listening={isInteractive}
        draggable={isInteractive}
        onClick={handleClick}
        onTap={handleClick}
        onDragStart={(e) => onDragStart(entry, e)}
        onDragMove={(e) => onDragMove(entry, e)}
        onDragEnd={(e) => onDragEnd(entry, e)}
        shadowColor="rgba(0,0,0,0.08)"
        shadowBlur={isFrame ? 14 : isCard ? 8 : 0}
        shadowOffset={isFrame ? { x: 0, y: 4 } : { x: 0, y: 2 }}
      />

      {/* Image Rendering */}
      {isImage && imageSrc && (
        <CanvasImageRenderer src={imageSrc} box={box} radius={radius} />
      )}

      {/* Empty Image Placeholder State */}
      {isImage && !imageSrc && (
        <Group x={box.x} y={box.y} listening={false}>
          <Rect
            x={0}
            y={0}
            width={box.width}
            height={box.height}
            fill="#f8fafc"
            stroke="#cbd5e1"
            strokeWidth={1 / zoom}
            dash={[4 / zoom, 4 / zoom]}
            cornerRadius={radius}
          />
          <Text
            x={0}
            y={box.height / 2 - 12 / zoom}
            width={box.width}
            align="center"
            text="🖼️ Image"
            fontSize={13 / zoom}
            fill="#64748b"
            fontStyle="bold"
          />
          <Text
            x={0}
            y={box.height / 2 + 6 / zoom}
            width={box.width}
            align="center"
            text="Upload in Properties"
            fontSize={10 / zoom}
            fill="#94a3b8"
          />
        </Group>
      )}

      {/* Button Content */}
      {isButton && (
        <Text
          x={box.x}
          y={box.y + box.height / 2 - 7 / zoom}
          width={box.width}
          align="center"
          text={node.textContent || 'Button'}
          fontSize={13 / zoom}
          fill={String(node.styleProps?.color ?? '#ffffff')}
          fontStyle={String(node.styleProps?.fontWeight ?? 'bold')}
          listening={false}
        />
      )}

      {/* Text Node */}
      {isText && (
        <Text
          x={box.x}
          y={box.y}
          width={box.width}
          text={node.textContent || 'Enter text here'}
          fontSize={Number(node.styleProps?.fontSize ?? 16) / zoom}
          fill={String(node.styleProps?.color ?? '#0f172a')}
          align={(node.styleProps?.textAlign as string) || 'left'}
          fontStyle={String(node.styleProps?.fontWeight ?? 'normal')}
          listening={false}
        />
      )}

      {/* Input Element Placeholder */}
      {isInput && (
        <Group x={box.x} y={box.y} listening={false}>
          <Text
            x={10 / zoom}
            y={box.height / 2 - 6 / zoom}
            text={
              String(node.styleProps?.defaultValue || '') ||
              String(node.styleProps?.placeholder || 'Type something...')
            }
            fontSize={12 / zoom}
            fill={node.styleProps?.defaultValue ? '#0f172a' : '#94a3b8'}
          />
        </Group>
      )}

      {/* Freehand Strokes Rendering */}
      {isFreehand && node.strokeData && (
        <Group x={box.x} y={box.y}>
          {node.strokeData.map((stroke, index) => (
            <Line
              key={index}
              points={stroke.points}
              stroke={stroke.color || '#388BFD'}
              strokeWidth={Number(stroke.strokeWidth || 3)}
              tension={0.4}
              lineCap="round"
              lineJoin="round"
              listening={!node.locked}
              onClick={handleClick}
              onTap={handleClick}
            />
          ))}
        </Group>
      )}

      {/* Compile Amber Prompt Directive Badge */}
      {node.promptDirective && !isRoot && (
        <Group x={box.x + box.width - 24 / zoom} y={box.y - 10 / zoom} listening={false}>
          <Rect
            x={0}
            y={0}
            width={22 / zoom}
            height={16 / zoom}
            fill="#E9A23B"
            cornerRadius={4 / zoom}
            shadowColor="rgba(0,0,0,0.35)"
            shadowBlur={4}
          />
          <Text
            x={0}
            y={2 / zoom}
            width={22 / zoom}
            text="✨"
            align="center"
            fontSize={10 / zoom}
          />
        </Group>
      )}
    </Group>
  );
}

// ---------------------------------------------------------------------------
// VectorCanvas Main Component
// ---------------------------------------------------------------------------

export interface VectorCanvasProps {
  width: number;
  height: number;
  className?: string;
}

export function VectorCanvas({ width, height, className }: VectorCanvasProps): React.JSX.Element {
  const stageRef = useRef<Konva.Stage>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const isMarqueeing = useRef(false);
  const isPanning = useRef(false);
  const panStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const isSpacePressed = useRef(false);
  const isDrawingInsert = useRef(false);
  const drawInsertStart = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const document = useCanvasStore((state) => state.document);
  const viewport = useCanvasStore((state) => state.viewport);
  const selectedNodeIds = useCanvasStore((state) => state.selectedNodeIds);
  const selectNode = useCanvasStore((state) => state.selectNode);
  const toggleNodeSelection = useCanvasStore((state) => state.toggleNodeSelection);
  const setSelection = useCanvasStore((state) => state.setSelection);
  const clearSelection = useCanvasStore((state) => state.clearSelection);
  const updateNodeTransform = useCanvasStore((state) => state.updateNodeTransform);
  const updateNodeStyle = useCanvasStore((state) => state.updateNodeStyle);
  const loadDocument = useCanvasStore((state) => state.loadDocument);
  const insertNodeAt = useCanvasStore((state) => state.insertNodeAt);
  const reparentChild = useCanvasStore((state) => state.reparentChild);
  const removeNode = useCanvasStore((state) => state.removeNode);
  const pendingInsertType = useCanvasStore((state) => state.pendingInsertType);
  const setPendingInsertType = useCanvasStore((state) => state.setPendingInsertType);
  const activeTool = useCanvasStore((state) => state.activeTool);
  const strokeColor = useCanvasStore((state) => state.strokeColor);
  const strokeWidth = useCanvasStore((state) => state.strokeWidth);
  const addFreehandNode = useCanvasStore((state) => state.addFreehandNode);
  const eraseFreehandNode = useCanvasStore((state) => state.eraseFreehandNode);
  const zoomAt = useCanvasStore((state) => state.zoomAt);
  const panBy = useCanvasStore((state) => state.panBy);
  const resetView = useCanvasStore((state) => state.resetView);
  const fitToContent = useCanvasStore((state) => state.fitToContent);

  const resolved = useResolvedLayout(document.root, width, height);
  const flatEntries = useMemo(() => flattenTree(document.root), [document.root]);

  const [livePenPoints, setLivePenPoints] = useState<number[] | null>(null);
  const isDrawingPen = useRef(false);
  const penPointsRef = useRef<number[]>([]);

  const [marquee, setMarquee] = useState<{
    start: { x: number; y: number };
    current: { x: number; y: number };
  } | null>(null);
  const marqueeRef = useRef<{
    start: { x: number; y: number };
    current: { x: number; y: number };
  } | null>(null);
  const [snapGuides, setSnapGuides] = useState<SnapGuide[]>([]);
  const [hoveredFrameId, setHoveredFrameId] = useState<string | null>(null);
  const [isDraggingExternalFile, setIsDraggingExternalFile] = useState(false);
  const [isDirectivePopoverOpen, setIsDirectivePopoverOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Active Frame for Ruler Origin
  const activeFrame = useMemo(() => {
    const frame = flatEntries.find((e) => e.node.type === 'frame');
    return frame ? resolved.positions[frame.node.id] : { x: 80, y: 80, width: 800, height: 600 };
  }, [flatEntries, resolved.positions]);

  // Space key pan navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isSpacePressed.current) {
        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.tagName === 'BUTTON' ||
            target.isContentEditable)
        )
          return;
        isSpacePressed.current = true;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') isSpacePressed.current = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const handleWheel = useCallback(
    (e: Konva.KonvaEventObject<WheelEvent>) => {
      e.evt.preventDefault();
      const stage = stageRef.current;
      if (!stage) return;
      const pointer = stage.getPointerPosition() ?? { x: width / 2, y: height / 2 };

      if (e.evt.ctrlKey || e.evt.metaKey) {
        const factor = e.evt.deltaY > 0 ? 1 / 1.08 : 1.08;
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

      const evt = e.evt as MouseEvent;
      const isMiddleClick = evt.button === 1;
      const isHandTool = activeTool === 'hand' || isSpacePressed.current;

      if (isMiddleClick || isHandTool) {
        isPanning.current = true;
        panStartRef.current = { x: evt.clientX, y: evt.clientY };
        return;
      }

      if (activeTool === 'pen') {
        const pos = stage.getRelativePointerPosition();
        if (pos) {
          isDrawingPen.current = true;
          penPointsRef.current = [pos.x, pos.y];
          setLivePenPoints([pos.x, pos.y]);
        }
        return;
      }

      if (e.target !== stage) return;
      const pos = stage.getRelativePointerPosition();
      if (!pos) return;

      if (pendingInsertType) {
        isDrawingInsert.current = true;
        drawInsertStart.current = pos;
        return;
      }

      isMarqueeing.current = true;
      marqueeRef.current = { start: pos, current: pos };
      setMarquee(marqueeRef.current);
    },
    [activeTool, pendingInsertType]
  );

  const handleStageMouseMove = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
      const evt = e.evt as MouseEvent;
      if (isPanning.current) {
        const dx = evt.clientX - panStartRef.current.x;
        const dy = evt.clientY - panStartRef.current.y;
        panStartRef.current = { x: evt.clientX, y: evt.clientY };
        panBy(dx, dy);
        return;
      }

      const stage = stageRef.current;
      const pos = stage?.getRelativePointerPosition();
      if (!pos) return;

      if (isDrawingPen.current) {
        const pts = penPointsRef.current;
        const lastX = pts[pts.length - 2];
        const lastY = pts[pts.length - 1];
        if (Math.hypot(pos.x - lastX, pos.y - lastY) >= 2) {
          pts.push(pos.x, pos.y);
          setLivePenPoints([...pts]);
        }
        return;
      }

      if (isDrawingInsert.current) {
        setMarquee({ start: drawInsertStart.current, current: pos });
        return;
      }

      if (!isMarqueeing.current) return;
      if (!marqueeRef.current) return;
      marqueeRef.current = { ...marqueeRef.current, current: pos };
      setMarquee(marqueeRef.current);
    },
    [panBy]
  );

  const handleStageMouseUp = useCallback(() => {
    if (isPanning.current) {
      isPanning.current = false;
      return;
    }

    if (isDrawingPen.current) {
      isDrawingPen.current = false;
      const pts = penPointsRef.current;
      if (pts.length >= 4) {
        addFreehandNode(document.root.id, pts);
      }
      setLivePenPoints(null);
      penPointsRef.current = [];
      return;
    }

    if (isDrawingInsert.current && pendingInsertType) {
      isDrawingInsert.current = false;
      const m = marquee;
      setMarquee(null);

      const stage = stageRef.current;
      const pos = stage?.getRelativePointerPosition() ?? drawInsertStart.current;

      const drawnRect = m
        ? normalizeRect(m.start, m.current)
        : { x: pos.x, y: pos.y, width: 0, height: 0 };
      const defaults = getDefaultDimensions(pendingInsertType);

      const width = drawnRect.width >= 10 ? Math.round(drawnRect.width) : defaults.width;
      const height = drawnRect.height >= 10 ? Math.round(drawnRect.height) : defaults.height;
      const x = Math.round(drawnRect.width >= 10 ? drawnRect.x : pos.x);
      const y = Math.round(drawnRect.height >= 10 ? drawnRect.y : pos.y);

      let targetFrame: FlatEntry | null = null;
      for (const entry of flatEntries) {
        if (entry.node.type === 'frame') {
          const frameBox = resolved.positions[entry.node.id];
          if (
            frameBox &&
            x >= frameBox.x &&
            x <= frameBox.x + frameBox.width &&
            y >= frameBox.y &&
            y <= frameBox.y + frameBox.height
          ) {
            targetFrame = entry;
            break;
          }
        }
      }

      if (targetFrame) {
        const frameBox = resolved.positions[targetFrame.node.id];
        insertNodeAt(
          pendingInsertType,
          { x: x - frameBox.x, y: y - frameBox.y, width, height },
          targetFrame.node.id
        );
      } else {
        insertNodeAt(pendingInsertType, { x, y, width, height }, document.root.id);
      }

      setPendingInsertType(null);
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
  }, [
    addFreehandNode,
    clearSelection,
    document.root.id,
    flatEntries,
    insertNodeAt,
    marquee,
    pendingInsertType,
    resolved.positions,
    setPendingInsertType,
    setSelection,
  ]);

  const handleContainerDragEnter = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
      setIsDraggingExternalFile(true);
    }
  };

  const handleContainerDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDraggingExternalFile(false);
  };

  const handleHtml5DragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (e.dataTransfer.types.includes('Files') && !isDraggingExternalFile) {
      setIsDraggingExternalFile(true);
    }
  };

  const handleNativeFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const worldX = Math.round((width / 2 - viewport.pan.x) / viewport.zoom);
          const worldY = Math.round((height / 2 - viewport.pan.y) / viewport.zoom);
          const newNodeId = insertNodeAt(
            'image',
            { x: worldX - 160, y: worldY - 120, width: 320, height: 240 },
            document.root.id
          );
          if (newNodeId) {
            updateNodeStyle(newNodeId, { src: reader.result });
          }
        }
      };
      reader.readAsDataURL(file);
    } else if (file.name.endsWith('.json') || file.type === 'application/json') {
      file.text().then((text) => {
        try {
          const parsed = JSON.parse(text);
          loadDocument(parsed);
        } catch {
          // Handled
        }
      });
    }
  };

  const handleHtml5Drop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingExternalFile(false);

    const containerRect = containerRef.current?.getBoundingClientRect();
    const mouseScreenX = containerRect ? e.clientX - containerRect.left : width / 2;
    const mouseScreenY = containerRect ? e.clientY - containerRect.top : height / 2;
    const worldX = Math.round((mouseScreenX - viewport.pan.x) / viewport.zoom);
    const worldY = Math.round((mouseScreenY - viewport.pan.y) / viewport.zoom);

    // 1. Check for native OS file drop (Image or JSON AST)
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];

      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            const newNodeId = insertNodeAt(
              'image',
              { x: worldX - 160, y: worldY - 120, width: 320, height: 240 },
              document.root.id
            );
            if (newNodeId) {
              updateNodeStyle(newNodeId, { src: reader.result });
            }
          }
        };
        reader.readAsDataURL(file);
        return;
      }

      if (file.name.endsWith('.json') || file.type === 'application/json') {
        file.text().then((text) => {
          try {
            const parsed = JSON.parse(text);
            loadDocument(parsed);
          } catch {
            // Handled
          }
        });
        return;
      }
    }

    // 2. Internal preset drag-and-drop
    const nodeType = (e.dataTransfer.getData('application/x-draw-layout-node-type') ||
      e.dataTransfer.getData('text/plain')) as ASTNodeType;

    if (!nodeType) return;

    const defaults = getDefaultDimensions(nodeType);

    let targetFrame: FlatEntry | null = null;
    for (const entry of flatEntries) {
      if (entry.node.type === 'frame') {
        const frameBox = resolved.positions[entry.node.id];
        if (
          frameBox &&
          worldX >= frameBox.x &&
          worldX <= frameBox.x + frameBox.width &&
          worldY >= frameBox.y &&
          worldY <= frameBox.y + frameBox.height
        ) {
          targetFrame = entry;
          break;
        }
      }
    }

    if (targetFrame) {
      const frameBox = resolved.positions[targetFrame.node.id];
      insertNodeAt(
        nodeType,
        {
          x: worldX - frameBox.x,
          y: worldY - frameBox.y,
          width: defaults.width,
          height: defaults.height,
        },
        targetFrame.node.id
      );
    } else {
      insertNodeAt(
        nodeType,
        {
          x: worldX,
          y: worldY,
          width: defaults.width,
          height: defaults.height,
        },
        document.root.id
      );
    }
  };

  const selectedEntry =
    selectedNodeIds.size === 1
      ? flatEntries.find((entry) => selectedNodeIds.has(entry.node.id) && entry.parent !== null)
      : undefined;
  const selectedBox = selectedEntry ? resolved.positions[selectedEntry.node.id] : undefined;

  // Snap Targets include Sibling Boxes AND the Page Frame itself (for frame-center snapping!)
  const snapTargets: SnapBox[] = useMemo(() => {
    const targets: SnapBox[] = [];

    // Add all top-level Frame boxes (for page center and page edge snapping)
    flatEntries
      .filter((e) => e.node.type === 'frame')
      .forEach((f) => {
        const b = resolved.positions[f.node.id];
        if (b) targets.push({ id: f.node.id, ...b });
      });

    // Add all siblings
    flatEntries
      .filter((e) => e.parent !== null && !selectedNodeIds.has(e.node.id))
      .forEach((e) => {
        const b = resolved.positions[e.node.id];
        if (b) targets.push({ id: e.node.id, ...b });
      });

    return targets;
  }, [flatEntries, selectedNodeIds, resolved.positions]);

  const handleSelect = useCallback(
    (id: string, additive: boolean) => {
      if (additive) toggleNodeSelection(id);
      else selectNode(id);
    },
    [selectNode, toggleNodeSelection]
  );

  const handleNodeDragStart = useCallback(
    (_entry: FlatEntry, _e: Konva.KonvaEventObject<DragEvent>) => {
      setHoveredFrameId(null);
      setSnapGuides([]);
    },
    []
  );

  const handleNodeDragMove = useCallback(
    (entry: FlatEntry, e: Konva.KonvaEventObject<DragEvent>) => {
      const rawX = e.target.x();
      const rawY = e.target.y();
      const nodeBox = resolved.positions[entry.node.id];
      const width = nodeBox?.width ?? 120;
      const height = nodeBox?.height ?? 40;

      // Magnetic Snapping against Page Center, Page Edges, and Siblings
      const moving: SnapBox = {
        id: entry.node.id,
        x: rawX,
        y: rawY,
        width,
        height,
      };

      const snap = computeSnap(moving, snapTargets, 8);
      setSnapGuides(snap.guides);

      // Apply magnetic snap correction to drag position
      if (snap.dx !== 0) e.target.x(rawX + snap.dx);
      if (snap.dy !== 0) e.target.y(rawY + snap.dy);

      const dragX = e.target.x();
      const dragY = e.target.y();

      let hitFrameId: string | null = null;
      for (const f of flatEntries) {
        if (f.node.type === 'frame' && f.node.id !== entry.node.id) {
          const fBox = resolved.positions[f.node.id];
          if (
            fBox &&
            dragX >= fBox.x &&
            dragX <= fBox.x + fBox.width &&
            dragY >= fBox.y &&
            dragY <= fBox.y + fBox.height
          ) {
            hitFrameId = f.node.id;
            break;
          }
        }
      }
      setHoveredFrameId(hitFrameId);
    },
    [flatEntries, resolved.positions, snapTargets]
  );

  const handleNodeDragEnd = useCallback(
    (entry: FlatEntry, e: Konva.KonvaEventObject<DragEvent>) => {
      setSnapGuides([]);
      setHoveredFrameId(null);

      const dragX = Math.round(e.target.x());
      const dragY = Math.round(e.target.y());

      let targetFrame: FlatEntry | null = null;
      for (const f of flatEntries) {
        if (f.node.type === 'frame' && f.node.id !== entry.node.id) {
          const fBox = resolved.positions[f.node.id];
          if (
            fBox &&
            dragX >= fBox.x &&
            dragX <= fBox.x + fBox.width &&
            dragY >= fBox.y &&
            dragY <= fBox.y + fBox.height
          ) {
            targetFrame = f;
            break;
          }
        }
      }

      if (targetFrame) {
        const fBox = resolved.positions[targetFrame.node.id];
        const localX = dragX - fBox.x;
        const localY = dragY - fBox.y;

        if (entry.parent?.id === targetFrame.node.id) {
          updateNodeTransform(entry.node.id, { x: localX, y: localY });
        } else {
          reparentChild(entry.node.id, targetFrame.node.id, { x: localX, y: localY });
        }
      } else {
        if (entry.parent && entry.parent.type === 'frame') {
          reparentChild(entry.node.id, document.root.id, { x: dragX, y: dragY });
        } else {
          updateNodeTransform(entry.node.id, { x: dragX, y: dragY });
        }
      }
    },
    [document.root.id, flatEntries, reparentChild, resolved.positions, updateNodeTransform]
  );

  const handleTransformEnd = useCallback(
    (nodeId: string) => (patch: { x?: number; y?: number; width?: number; height?: number }) => {
      const entry = flatEntries.find((e) => e.node.id === nodeId);
      if (!entry) return;

      const parentFrame = entry.parent && entry.parent.type === 'frame'
        ? resolved.positions[entry.parent.id]
        : null;

      const localPatch: { x?: number; y?: number; width?: number; height?: number } = {
        width: patch.width,
        height: patch.height,
      };

      if (patch.x !== undefined) {
        localPatch.x = parentFrame ? patch.x - parentFrame.x : patch.x;
      }
      if (patch.y !== undefined) {
        localPatch.y = parentFrame ? patch.y - parentFrame.y : patch.y;
      }

      updateNodeTransform(nodeId, localPatch);
    },
    [flatEntries, resolved.positions, updateNodeTransform]
  );

  const handleZoomIn = useCallback(
    () => zoomAt(ZOOM_STEP, { x: width / 2, y: height / 2 }),
    [zoomAt, width, height]
  );
  const handleZoomOut = useCallback(
    () => zoomAt(1 / ZOOM_STEP, { x: width / 2, y: height / 2 }),
    [zoomAt, width, height]
  );
  const handleFit = useCallback(() => {
    const rootBox = resolved.positions[document.root.id];
    if (!rootBox) return;
    fitToContent(rootBox.width, rootBox.height, width, height);
  }, [fitToContent, resolved.positions, document.root.id, width, height]);

  const gridSize = 24 * viewport.zoom;
  const gridOffsetX = viewport.pan.x % gridSize;
  const gridOffsetY = viewport.pan.y % gridSize;

  return (
    <div
      ref={containerRef}
      onDragEnter={handleContainerDragEnter}
      onDragLeave={handleContainerDragLeave}
      onDragOver={handleHtml5DragOver}
      onDrop={handleHtml5Drop}
      className={cn(
        'relative h-full w-full select-none overflow-hidden bg-app',
        activeTool === 'hand' || isSpacePressed.current
          ? 'cursor-grab active:cursor-grabbing'
          : pendingInsertType || activeTool === 'pen'
            ? 'cursor-crosshair'
            : 'cursor-default',
        className
      )}
      style={{
        backgroundImage: `radial-gradient(circle, var(--color-dot-grid, rgba(255, 255, 255, 0.08)) 1px, transparent 1px)`,
        backgroundSize: `${gridSize}px ${gridSize}px`,
        backgroundPosition: `${gridOffsetX}px ${gridOffsetY}px`,
      }}
    >
      {/* Hidden File Input for Image/JSON upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,application/json"
        className="hidden"
        onChange={handleNativeFileInputChange}
      />

      {/* Full-Canvas External File Drag & Drop Blueprint Overlay */}
      {isDraggingExternalFile && (
        <div className="absolute inset-4 z-40 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-accent-structure bg-surface-modal/90 p-6 backdrop-blur-md pointer-events-none animate-in fade-in-0 duration-150">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-accent-structure/40 bg-accent-structure-muted text-accent-structure shadow-lg mb-3">
            <UploadCloud size={32} />
          </div>
          <p className="text-base font-semibold text-text-primary">
            Drop wireframe image or layout JSON to import
          </p>
          <p className="mt-1 text-xs text-text-muted">
            Images will be placed onto the canvas · JSON layouts will be loaded immediately
          </p>
        </div>
      )}
      {/* Visual Canvas Pixel Rulers */}
      <CanvasRuler
        width={width}
        height={height}
        zoom={viewport.zoom}
        pan={viewport.pan}
        origin={activeFrame ? { x: activeFrame.x, y: activeFrame.y } : { x: 80, y: 80 }}
        selectedBox={selectedBox}
      />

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
      >
        <Layer>
          {/* Render all canvas nodes */}
          {flatEntries.map((entry) => {
            const box = resolved.positions[entry.node.id];
            if (!box) return null;
            const isRoot = entry.parent === null;

            return (
              <NodeBox
                key={entry.node.id}
                entry={entry}
                box={box}
                isRoot={isRoot}
                isFrameDropTarget={hoveredFrameId === entry.node.id}
                isSelected={selectedNodeIds.has(entry.node.id)}
                zoom={viewport.zoom}
                activeTool={activeTool}
                onSelect={handleSelect}
                onEraseNode={(id) => {
                  eraseFreehandNode(id);
                  removeNode(id);
                }}
                onDragStart={handleNodeDragStart}
                onDragMove={handleNodeDragMove}
                onDragEnd={handleNodeDragEnd}
              />
            );
          })}

          {/* Live Drawing Freehand Pen Stroke */}
          {livePenPoints && livePenPoints.length >= 2 && (
            <Line
              points={livePenPoints}
              stroke={strokeColor || '#388BFD'}
              strokeWidth={Number(strokeWidth || 3)}
              tension={0.4}
              lineCap="round"
              lineJoin="round"
              listening={false}
            />
          )}

          {/* 8-Handle Transform Box for single selected node */}
          {selectedEntry && selectedBox && (
            <TransformBox
              box={selectedBox}
              zoom={viewport.zoom}
              snapTargets={snapTargets}
              onTransformChange={() => {}}
              onTransformEnd={handleTransformEnd(selectedEntry.node.id)}
              onGuidesChange={setSnapGuides}
            />
          )}

          {/* Magnetic Center / Edge / Sibling Alignment Guides */}
          {snapGuides.map((guide, i) => (
            <Line
              key={`${guide.orientation}-${guide.position}-${i}`}
              points={
                guide.orientation === 'vertical'
                  ? [guide.position, -5000, guide.position, 5000]
                  : [-5000, guide.position, 5000, guide.position]
              }
              stroke="#388BFD"
              strokeWidth={1.5 / viewport.zoom}
              dash={[4 / viewport.zoom, 3 / viewport.zoom]}
              listening={false}
            />
          ))}

          {/* Marquee Box */}
          {marquee && (
            <Rect
              {...normalizeRect(marquee.start, marquee.current)}
              fill="rgba(56, 139, 253, 0.12)"
              stroke="#388BFD"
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
        className="absolute bottom-3 left-6 z-30"
      />

      {/* Unified Creation Pill (⊕ at Canvas Bottom-Center) */}
      <UnifiedCreationPill
        className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30"
        onOpenDirectivePopover={() => setIsDirectivePopoverOpen(true)}
        onTriggerFileUpload={() => fileInputRef.current?.click()}
      />

      {/* Node-Level Prompt Directive Popover */}
      {isDirectivePopoverOpen && selectedEntry && selectedBox && (
        <NodeDirectivePopover
          node={selectedEntry.node}
          box={selectedBox}
          zoom={viewport.zoom}
          pan={viewport.pan}
          onClose={() => setIsDirectivePopoverOpen(false)}
        />
      )}
    </div>
  );
}

export default VectorCanvas;