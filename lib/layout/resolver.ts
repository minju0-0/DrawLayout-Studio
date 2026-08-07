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
  resolveSubtree(root, positions, Yoga, activeBreakpoint);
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
    positions[overlay.id] = overlay.position ?? {
      x: nodeBox.x,
      y: nodeBox.y,
      width: 0,
      height: 0,
    };
  }
  if (flowChildren.length === 0) return;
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
    const yogaChildren = flowChildren.map((child) => {
      const yogaChild = Yoga.Node.create();
      applyChildDimensions(yogaChild, effectiveLayoutProps(child, activeBreakpoint), Yoga);
      return yogaChild;
    });
    yogaChildren.forEach((yogaChild, index) => yogaRoot.insertChild(yogaChild, index));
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
  // IMPORTANT: do not do `const fn = yogaNode[setter]` and call `fn(...)`
  // afterwards. yoga-layout's WASM (embind) node methods are bound to the
  // underlying native instance through `this` — detaching the method from
  // `yogaNode` before invoking it drops that binding, and calling it with
  // `this === undefined` throws inside Yoga's minified glue code (surfaces
  // as a cryptic "undefined is not an object (evaluating '...')" TypeError,
  // not a helpful one). Always invoke as `yogaNode[setter](...)` so `this`
  // stays bound to `yogaNode`.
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
  flowChildren.forEach((child, index) => {
    const childProps = effectiveLayoutProps(child, activeBreakpoint);
    const col = index % cols;
    const row = Math.floor(index / cols);
    const rowHeight =
      typeof childProps.height === 'number' ? childProps.height : DEFAULT_GRID_ROW_HEIGHT;
    const x = nodeBox.x + padLeft + col * (colWidth + gap);
    const y = nodeBox.y + padTop + row * (rowHeight + gap);
    positions[child.id] = {
      x,
      y,
      width: Math.max(0, colWidth),
      height: Math.max(0, rowHeight),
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