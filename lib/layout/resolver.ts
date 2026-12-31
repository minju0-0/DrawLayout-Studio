// lib/layout/resolver.ts
import { loadYoga } from 'yoga-layout/load';
import type { Yoga as YogaAPI, Node as YogaNodeHandle } from 'yoga-layout/load';
import type {
  Breakpoint,
  LayoutASTNode,
  LayoutProps,
  ResolvedPosition,
  SpacingValue,
} from '@/types/ast';
import { isOverlayNode } from '@/types/ast';
import { effectiveLayoutProps } from '@/lib/ast/responsive';

type YogaModule = YogaAPI;
let yogaModulePromise: Promise<YogaModule> | null = null;

export function getYoga(): Promise<YogaModule> {
  if (!yogaModulePromise) {
    yogaModulePromise = loadYoga();
  }
  return yogaModulePromise;
}

export interface ResolveViewport {
  width: number;
  height: number;
}

export type ResolvedPositionMap = Record<string, ResolvedPosition>;

export interface ResolveLayoutResult {
  positions: ResolvedPositionMap;
}

const DEFAULT_LEAF_WIDTH = 120;
const DEFAULT_LEAF_HEIGHT = 40;
const DEFAULT_GRID_ROW_HEIGHT = 100;
const DEFAULT_FRAME_WIDTH = 1440;
const DEFAULT_FRAME_HEIGHT = 900;

export async function resolveLayout(
  root: LayoutASTNode,
  viewport: ResolveViewport,
  activeBreakpoint: Breakpoint | null = null
): Promise<ResolveLayoutResult> {
  const Yoga = await getYoga();
  const positions: ResolvedPositionMap = {};

  const rootProps = effectiveLayoutProps(root, activeBreakpoint);
  const rootWidth = resolveRootDimension(rootProps.width, viewport.width);
  const rootHeight = resolveRootDimension(rootProps.height, viewport.height);
  positions[root.id] = { x: 0, y: 0, width: rootWidth, height: rootHeight };

  // Detect whether root acts as an infinite Figma canvas containing top-level frames/sections
  const children = root.children ?? [];
  const hasFramesOrSections = children.some(
    (c) => c.type === 'frame' || c.type === 'section' || c.x !== undefined
  );

  if (hasFramesOrSections) {
    let currentSpawnX = 80;
    for (const topNode of children) {
      if (isOverlayNode(topNode)) {
        const ox = topNode.x !== undefined ? topNode.x : (topNode.position?.x ?? 0);
        const oy = topNode.y !== undefined ? topNode.y : (topNode.position?.y ?? 0);
        const ow = topNode.width !== undefined ? topNode.width : (topNode.position?.width ?? 0);
        const oh = topNode.height !== undefined ? topNode.height : (topNode.position?.height ?? 0);
        positions[topNode.id] = { x: ox, y: oy, width: ow, height: oh };
        continue;
      }

      const explicitWidth =
        topNode.width ??
        (typeof topNode.layoutProps.width === 'number'
          ? topNode.layoutProps.width
          : topNode.type === 'frame'
            ? DEFAULT_FRAME_WIDTH
            : topNode.type === 'section'
              ? 1600
              : DEFAULT_LEAF_WIDTH);

      const explicitHeight =
        topNode.height ??
        (typeof topNode.layoutProps.height === 'number'
          ? topNode.layoutProps.height
          : topNode.type === 'frame'
            ? DEFAULT_FRAME_HEIGHT
            : topNode.type === 'section'
              ? 1000
              : DEFAULT_LEAF_HEIGHT);

      const nodeX = topNode.x !== undefined ? topNode.x : currentSpawnX;
      const nodeY = topNode.y !== undefined ? topNode.y : 80;

      positions[topNode.id] = {
        x: nodeX,
        y: nodeY,
        width: explicitWidth,
        height: explicitHeight,
      };

      currentSpawnX = nodeX + explicitWidth + 80;

      if (topNode.children && topNode.children.length > 0) {
        resolveSubtree(topNode, positions, Yoga, activeBreakpoint);
      }
    }
  } else {
    // Standard flow layout for single-page root trees
    resolveSubtree(root, positions, Yoga, activeBreakpoint);
  }

  return { positions };
}

function resolveRootDimension(
  value: LayoutProps['width'] | LayoutProps['height'],
  viewportSize: number
): number {
  if (typeof value === 'number') return value;
  return viewportSize;
}

function resolveSubtree(
  node: LayoutASTNode,
  positions: ResolvedPositionMap,
  Yoga: YogaModule,
  activeBreakpoint: Breakpoint | null
): void {
  const children = node.children;
  if (!children || children.length === 0) return;

  const nodeBox = positions[node.id];
  if (!nodeBox) return;

  const flowChildren = children.filter((child) => !isOverlayNode(child));
  const overlayChildren = children.filter(isOverlayNode);

  for (const overlay of overlayChildren) {
    const rawX = overlay.x !== undefined ? overlay.x : (overlay.position?.x ?? 0);
    const rawY = overlay.y !== undefined ? overlay.y : (overlay.position?.y ?? 0);
    const ow = overlay.width !== undefined ? overlay.width : (overlay.position?.width ?? 0);
    const oh = overlay.height !== undefined ? overlay.height : (overlay.position?.height ?? 0);

    // If overlay is inside a parent frame/container, offset by parent coordinates unless already absolute
    const ox = node.type === 'frame' || node.type === 'section' ? nodeBox.x + rawX : rawX;
    const oy = node.type === 'frame' || node.type === 'section' ? nodeBox.y + rawY : rawY;

    positions[overlay.id] = {
      x: ox,
      y: oy,
      width: ow,
      height: oh,
    };
  }

  // Freeform mode (Frame, Section, Group, or when children have explicit x/y positions)
  const isFreeformContainer =
    node.type === 'frame' ||
    node.type === 'section' ||
    node.type === 'group' ||
    node.autoLayout === false ||
    flowChildren.some((c) => c.x !== undefined || c.y !== undefined);

  if (isFreeformContainer) {
    for (const child of flowChildren) {
      const childWidth =
        child.width ??
        (typeof child.layoutProps.width === 'number'
          ? child.layoutProps.width
          : DEFAULT_LEAF_WIDTH);
      const childHeight =
        child.height ??
        (typeof child.layoutProps.height === 'number'
          ? child.layoutProps.height
          : DEFAULT_LEAF_HEIGHT);
      const childX = nodeBox.x + (child.x ?? 0);
      const childY = nodeBox.y + (child.y ?? 0);

      positions[child.id] = {
        x: childX,
        y: childY,
        width: childWidth,
        height: childHeight,
      };

      if (child.children && child.children.length > 0) {
        resolveSubtree(child, positions, Yoga, activeBreakpoint);
      }
    }
    return;
  }

  // Auto Layout mode (Flex or Grid within containers that explicitly use autoLayout)
  const nodeProps = effectiveLayoutProps(node, activeBreakpoint);
  if (nodeProps.display === 'grid') {
    resolveGridChildren(nodeProps, flowChildren, nodeBox, positions, activeBreakpoint);
  } else {
    resolveFlexChildren(nodeProps, flowChildren, nodeBox, positions, Yoga, activeBreakpoint);
  }

  for (const child of flowChildren) {
    if (child.children && child.children.length > 0) {
      resolveSubtree(child, positions, Yoga, activeBreakpoint);
    }
  }
}

function resolveFlexChildren(
  nodeProps: LayoutProps,
  flowChildren: LayoutASTNode[],
  nodeBox: ResolvedPosition,
  positions: ResolvedPositionMap,
  Yoga: YogaModule,
  activeBreakpoint: Breakpoint | null
): void {
  const yogaRoot = Yoga.Node.create();
  try {
    yogaRoot.setWidth(nodeBox.width);
    yogaRoot.setHeight(nodeBox.height);
    applyContainerProps(yogaRoot, nodeProps, Yoga);

    const yogaChildren = flowChildren.map((child, index) =>
      attachFlowNode(yogaRoot, child, index, Yoga, activeBreakpoint)
    );
    yogaRoot.calculateLayout(nodeBox.width, nodeBox.height, Yoga.DIRECTION_LTR);

    flowChildren.forEach((child, index) => {
      const computed = yogaChildren[index].getComputedLayout();
      positions[child.id] = {
        x: nodeBox.x + computed.left,
        y: nodeBox.y + computed.top,
        width: computed.width,
        height: computed.height,
      };
    });
  } finally {
    yogaRoot.freeRecursive();
  }
}

let textContext: CanvasRenderingContext2D | null | undefined;

function measureTextNode(node: LayoutASTNode, available: number) {
  const size = Math.max(1, Number(node.styleProps?.fontSize) || 16);
  const weight = node.styleProps?.fontWeight === 'bold' ? 'bold' : 'normal';
  if (textContext === undefined && typeof document !== 'undefined') {
    textContext = document.createElement('canvas').getContext('2d');
  }
  if (textContext) textContext.font = weight + ' ' + size + 'px Arial';
  const limit = Number.isFinite(available) ? Math.max(1, available) : Infinity;
  let width = 0;
  let lines = 0;
  for (const line of (node.textContent || 'Enter text here').split('\n')) {
    const natural = Math.ceil(textContext?.measureText(line).width ?? line.length * size * 0.6) + 2;
    width = Math.max(width, Math.min(natural, limit));
    lines += Math.max(1, Math.ceil(natural / limit));
  }
  return { width, height: Math.ceil(lines * size * 1.35) };
}

// Yoga cannot infer the size of a detached, empty child. Include its descendants
// for intrinsic measurement, even though each subtree gets its own placement pass.
function attachFlowNode(
  parent: YogaNodeHandle,
  node: LayoutASTNode,
  index: number,
  Yoga: YogaModule,
  breakpoint: Breakpoint | null
): YogaNodeHandle {
  const child = Yoga.Node.create();
  parent.insertChild(child, index);
  const props = effectiveLayoutProps(node, breakpoint);
  const width = node.width ?? props.width;
  const height = node.height ?? props.height;
  applyChildDimensions(child, { ...props, width, height }, Yoga);
  if (width === 'full' && parent.getFlexDirection() === Yoga.FLEX_DIRECTION_ROW) child.setFlexShrink(1);
  if (node.type === 'text') {
    child.setMeasureFunc((available) => measureTextNode(node, available));
    return child;
  }
  if (typeof height === 'number' && (typeof width === 'number' || width === 'full')) return child;
  const children = node.children?.filter(n => !isOverlayNode(n)) ?? [];
  if (!children.length || node.autoLayout === false) return child;
  if (props.display === 'grid') {
    if (!height || height === 'auto') {
      const rows = Math.ceil(children.length / (props.gridCols ?? 1));
      const [top, , bottom] = spacingToQuad(props.padding);
      child.setHeight(top + bottom + rows * DEFAULT_GRID_ROW_HEIGHT + (rows - 1) * (props.gap ?? 0));
    }
    return child;
  }
  applyContainerProps(child, props, Yoga);
  children.forEach((nested, i) => attachFlowNode(child, nested, i, Yoga, breakpoint));
  return child;
}

function applyContainerProps(
  yogaNode: YogaNodeHandle,
  props: LayoutProps,
  Yoga: YogaModule
): void {
  const isRow = props.display === 'flex' && props.direction === 'row';
  yogaNode.setFlexDirection(
    isRow ? Yoga.FLEX_DIRECTION_ROW : Yoga.FLEX_DIRECTION_COLUMN
  );
  yogaNode.setJustifyContent(mapMainAlignment(props.alignment, Yoga));
  yogaNode.setAlignItems(mapCrossAlignment(props.crossAlignment, Yoga));
  if (props.gap != null) {
    yogaNode.setGap(Yoga.GUTTER_ALL, props.gap);
  }
  applySpacing(yogaNode, 'setPadding', props.padding, Yoga);
  applySpacing(yogaNode, 'setMargin', props.margin, Yoga);
}

function applyChildDimensions(
  yogaNode: YogaNodeHandle,
  props: LayoutProps,
  Yoga: YogaModule
): void {
  applySize(yogaNode, 'setWidth', 'setWidthPercent', 'setWidthAuto', props.width, DEFAULT_LEAF_WIDTH, Yoga);
  applySize(yogaNode, 'setHeight', 'setHeightPercent', 'setHeightAuto', props.height, DEFAULT_LEAF_HEIGHT, Yoga);
  applySpacing(yogaNode, 'setMargin', props.margin, Yoga);
}

function applySize(
  yogaNode: YogaNodeHandle,
  setPx: 'setWidth' | 'setHeight',
  setPercent: 'setWidthPercent' | 'setHeightPercent',
  setAuto: 'setWidthAuto' | 'setHeightAuto',
  value: LayoutProps['width'] | LayoutProps['height'],
  fallbackPx: number,
  _Yoga: YogaModule
): void {
  if (value === 'full') {
    yogaNode[setPercent](100);
  } else if (value === 'auto' || value == null) {
    if (typeof (yogaNode as unknown as Record<string, unknown>)[setAuto] === 'function') {
      yogaNode[setAuto]();
    } else {
      yogaNode[setPx](fallbackPx);
    }
  } else {
    yogaNode[setPx](value);
  }
}

function applySpacing(
  yogaNode: YogaNodeHandle,
  setter: 'setPadding' | 'setMargin',
  value: SpacingValue | undefined,
  Yoga: YogaModule
): void {
  if (value == null) return;
  if (typeof value === 'number') {
    yogaNode[setter](Yoga.EDGE_ALL, value);
    return;
  }
  if (value.length === 2) {
    const [vertical, horizontal] = value;
    yogaNode[setter](Yoga.EDGE_TOP, vertical);
    yogaNode[setter](Yoga.EDGE_BOTTOM, vertical);
    yogaNode[setter](Yoga.EDGE_LEFT, horizontal);
    yogaNode[setter](Yoga.EDGE_RIGHT, horizontal);
    return;
  }
  const [top, right, bottom, left] = value;
  yogaNode[setter](Yoga.EDGE_TOP, top);
  yogaNode[setter](Yoga.EDGE_RIGHT, right);
  yogaNode[setter](Yoga.EDGE_BOTTOM, bottom);
  yogaNode[setter](Yoga.EDGE_LEFT, left);
}

function mapMainAlignment(
  alignment: LayoutProps['alignment'],
  Yoga: YogaModule
): number {
  switch (alignment) {
    case 'center':
      return Yoga.JUSTIFY_CENTER;
    case 'end':
      return Yoga.JUSTIFY_FLEX_END;
    case 'between':
      return Yoga.JUSTIFY_SPACE_BETWEEN;
    case 'around':
      return Yoga.JUSTIFY_SPACE_AROUND;
    case 'start':
    default:
      return Yoga.JUSTIFY_FLEX_START;
  }
}

function mapCrossAlignment(
  crossAlignment: LayoutProps['crossAlignment'],
  Yoga: YogaModule
): number {
  switch (crossAlignment) {
    case 'center':
      return Yoga.ALIGN_CENTER;
    case 'end':
      return Yoga.ALIGN_FLEX_END;
    case 'stretch':
      return Yoga.ALIGN_STRETCH;
    case 'start':
      return Yoga.ALIGN_FLEX_START;
    default:
      return Yoga.ALIGN_STRETCH;
  }
}

function resolveGridChildren(
  nodeProps: LayoutProps,
  flowChildren: LayoutASTNode[],
  nodeBox: ResolvedPosition,
  positions: ResolvedPositionMap,
  activeBreakpoint: Breakpoint | null
): void {
  const cols = Math.max(1, nodeProps.gridCols ?? 1);
  const gap = nodeProps.gap ?? 0;
  const [padTop, padRight, padBottom, padLeft] = spacingToQuad(nodeProps.padding);
  const contentWidth = Math.max(0, nodeBox.width - padLeft - padRight);
  const colWidth =
    cols > 0 ? (contentWidth - gap * (cols - 1)) / cols : contentWidth;

  // Pass 1: Compute maximum height for each row
  const rowMaxHeights: number[] = [];
  flowChildren.forEach((child, index) => {
    const childProps = effectiveLayoutProps(child, activeBreakpoint);
    const row = Math.floor(index / cols);
    const childHeight =
      typeof childProps.height === 'number' ? childProps.height : DEFAULT_GRID_ROW_HEIGHT;
    rowMaxHeights[row] = Math.max(rowMaxHeights[row] ?? 0, childHeight);
  });

  // Pass 2: Compute cumulative Y offsets per row
  const rowOffsets: number[] = [];
  let currentY = nodeBox.y + padTop;
  for (let r = 0; r < rowMaxHeights.length; r++) {
    rowOffsets[r] = currentY;
    currentY += rowMaxHeights[r] + gap;
  }

  // Pass 3: Position each child in its cell
  flowChildren.forEach((child, index) => {
    const childProps = effectiveLayoutProps(child, activeBreakpoint);
    const col = index % cols;
    const row = Math.floor(index / cols);
    const childHeight =
      typeof childProps.height === 'number' ? childProps.height : (rowMaxHeights[row] ?? DEFAULT_GRID_ROW_HEIGHT);
    const x = nodeBox.x + padLeft + col * (colWidth + gap);
    const y = rowOffsets[row] ?? (nodeBox.y + padTop);
    positions[child.id] = {
      x,
      y,
      width: Math.max(0, colWidth),
      height: Math.max(0, childHeight),
    };
  });
  void padBottom;
}

function spacingToQuad(
  value: SpacingValue | undefined
): [number, number, number, number] {
  if (value == null) return [0, 0, 0, 0];
  if (typeof value === 'number') return [value, value, value, value];
  if (value.length === 2) {
    const [vertical, horizontal] = value;
    return [vertical, horizontal, vertical, horizontal];
  }
  return value;
}