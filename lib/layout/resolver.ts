// lib/layout/resolver.ts
//
// Phase 6.0 — the load-bearing fix described in DRAWLAYOUT_MASTER_GUIDELINE.md
// Section 3 / Section 7 / Phase 6. This is the ONLY place that writes to
// `LayoutASTNode.position`. Everything downstream (canvas drag/resize,
// resize handles, freehand anchoring, the future component/responsive
// systems) reads positions from here rather than re-deriving them.
//
// Engine choice: Yoga (facebook/yoga via the `yoga-layout` WASM package).
// Yoga only implements flexbox, not CSS Grid, so `display: 'grid'` nodes
// are resolved with a small dedicated grid pass (resolveGridChildren) and
// every other display mode goes through a real Yoga tree.

// The `/load` subpath (rather than the package root) is used deliberately:
// yoga-layout's root entry point relies on top-level await inside the
// package itself, which isn't guaranteed to be supported by every bundler
// target this project may ship to (see the package's own docs). `/load`
// exposes an explicit async `loadYoga()` instead.
import { loadYoga } from 'yoga-layout/load';
import type { Yoga as YogaAPI, Node as YogaNodeHandle } from 'yoga-layout/load';
import type {
  LayoutASTNode,
  LayoutProps,
  ResolvedPosition,
  SpacingValue,
} from '@/types/ast';
import { isOverlayNode } from '@/types/ast';

// --- Yoga singleton (WASM module loads once per runtime) -------------------

type YogaModule = YogaAPI;

let yogaModulePromise: Promise<YogaModule> | null = null;

export function getYoga(): Promise<YogaModule> {
  if (!yogaModulePromise) {
    yogaModulePromise = loadYoga();
  }
  return yogaModulePromise;
}

// --- Public types ------------------------------------------------------------

export interface ResolveViewport {
  width: number;
  height: number;
}

/** node id -> resolved position, in absolute canvas coordinates. */
export type ResolvedPositionMap = Record<string, ResolvedPosition>;

export interface ResolveLayoutResult {
  positions: ResolvedPositionMap;
}

// Fallback intrinsic sizing for leaf/instance nodes that don't specify an
// explicit numeric width/height — keeps the resolver total (never throws,
// never leaves a node unpositioned) even for a freshly-added node whose
// layoutProps haven't been fully specified by the user yet.
const DEFAULT_LEAF_WIDTH = 120;
const DEFAULT_LEAF_HEIGHT = 40;
const DEFAULT_GRID_ROW_HEIGHT = 100;

/**
 * Resolves cached `position` for every structural node under `root`,
 * anchored to a `viewport`-sized canvas. Overlay nodes (freehand) are left
 * untouched — their position is primary, not derived — and are simply
 * copied through to the result map as-is.
 *
 * This function is pure: it does not mutate `root`. Callers (typically a
 * Zustand action) are responsible for writing the returned positions back
 * onto the AST document.
 */
export async function resolveLayout(
  root: LayoutASTNode,
  viewport: ResolveViewport
): Promise<ResolveLayoutResult> {
  const Yoga = await getYoga();
  const positions: ResolvedPositionMap = {};

  const rootWidth = resolveRootDimension(root.layoutProps.width, viewport.width);
  const rootHeight = resolveRootDimension(root.layoutProps.height, viewport.height);
  positions[root.id] = { x: 0, y: 0, width: rootWidth, height: rootHeight };

  resolveSubtree(root, positions, Yoga);

  return { positions };
}

function resolveRootDimension(
  value: LayoutProps['width'] | LayoutProps['height'],
  viewportSize: number
): number {
  if (typeof value === 'number') return value;
  return viewportSize; // 'auto' and 'full' both anchor to the viewport at the root
}

/**
 * Lays out `node`'s direct children within `node`'s already-resolved box
 * (positions[node.id] must already be set by the caller), then recurses
 * into each child that itself has children. Dispatches to the manual grid
 * pass for `display: 'grid'`, and to a real Yoga tree otherwise.
 */
function resolveSubtree(
  node: LayoutASTNode,
  positions: ResolvedPositionMap,
  Yoga: YogaModule
): void {
  const children = node.children;
  if (!children || children.length === 0) return;

  const nodeBox = positions[node.id];
  if (!nodeBox) return; // defensive — should never happen given the call order below

  const flowChildren = children.filter((child) => !isOverlayNode(child));
  const overlayChildren = children.filter(isOverlayNode);

  // Overlays: position is primary. Pass through the node's own recorded
  // position if present; otherwise anchor a zero-size box so every node id
  // still has an entry in the map.
  for (const overlay of overlayChildren) {
    positions[overlay.id] = overlay.position ?? {
      x: nodeBox.x,
      y: nodeBox.y,
      width: 0,
      height: 0,
    };
  }

  if (flowChildren.length === 0) return;

  if (node.layoutProps.display === 'grid') {
    resolveGridChildren(node, flowChildren, nodeBox, positions);
  } else {
    resolveFlexChildren(node, flowChildren, nodeBox, positions, Yoga);
  }

  // Recurse into every flow child that itself has children.
  for (const child of flowChildren) {
    if (child.children && child.children.length > 0) {
      resolveSubtree(child, positions, Yoga);
    }
  }
}

// --- Flex / block pass (Yoga) -----------------------------------------------

function resolveFlexChildren(
  node: LayoutASTNode,
  flowChildren: LayoutASTNode[],
  nodeBox: ResolvedPosition,
  positions: ResolvedPositionMap,
  Yoga: YogaModule
): void {
  const yogaRoot = Yoga.Node.create();
  try {
    yogaRoot.setWidth(nodeBox.width);
    yogaRoot.setHeight(nodeBox.height);
    applyContainerProps(yogaRoot, node.layoutProps, Yoga);

    const yogaChildren = flowChildren.map((child) => {
      const yogaChild = Yoga.Node.create();
      applyChildDimensions(yogaChild, child.layoutProps, Yoga);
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
    // Yoga nodes are WASM-backed and not garbage collected automatically.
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
  // A child that is itself a flex/grid container still needs its own
  // internal alignment/gap so a *nested* resolveSubtree call (which builds
  // a fresh Yoga tree scoped to that child) produces the right result —
  // that happens one level down, driven by resolveSubtree's recursion, not
  // here. Here we only need this child's own box within its parent.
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
    (yogaNode[setPercent] as (v: number) => void)(100);
  } else if (value === 'auto' || value == null) {
    if (typeof (yogaNode as unknown as Record<string, unknown>)[setAuto] === 'function') {
      (yogaNode[setAuto] as () => void)();
    } else {
      (yogaNode[setPx] as (v: number) => void)(fallbackPx);
    }
  } else {
    (yogaNode[setPx] as (v: number) => void)(value);
  }
}

function applySpacing(
  yogaNode: YogaNodeHandle,
  setter: 'setPadding' | 'setMargin',
  value: SpacingValue | undefined,
  Yoga: YogaModule
): void {
  if (value == null) return;
  const fn = yogaNode[setter] as (edge: number, v: number) => void;
  if (typeof value === 'number') {
    fn(Yoga.EDGE_ALL, value);
    return;
  }
  if (value.length === 2) {
    const [vertical, horizontal] = value;
    fn(Yoga.EDGE_TOP, vertical);
    fn(Yoga.EDGE_BOTTOM, vertical);
    fn(Yoga.EDGE_LEFT, horizontal);
    fn(Yoga.EDGE_RIGHT, horizontal);
    return;
  }
  const [top, right, bottom, left] = value;
  fn(Yoga.EDGE_TOP, top);
  fn(Yoga.EDGE_RIGHT, right);
  fn(Yoga.EDGE_BOTTOM, bottom);
  fn(Yoga.EDGE_LEFT, left);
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
      return Yoga.ALIGN_STRETCH; // CSS-familiar default cross-axis behavior
  }
}

// --- Grid pass (manual — Yoga has no CSS Grid mode) -------------------------

function resolveGridChildren(
  node: LayoutASTNode,
  flowChildren: LayoutASTNode[],
  nodeBox: ResolvedPosition,
  positions: ResolvedPositionMap
): void {
  const props = node.layoutProps;
  const cols = Math.max(1, props.gridCols ?? 1);
  const gap = props.gap ?? 0;
  const [padTop, padRight, padBottom, padLeft] = spacingToQuad(props.padding);

  const contentWidth = Math.max(0, nodeBox.width - padLeft - padRight);
  const colWidth =
    cols > 0 ? (contentWidth - gap * (cols - 1)) / cols : contentWidth;

  flowChildren.forEach((child, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const rowHeight =
      typeof child.layoutProps.height === 'number'
        ? child.layoutProps.height
        : DEFAULT_GRID_ROW_HEIGHT;

    const x = nodeBox.x + padLeft + col * (colWidth + gap);
    const y = nodeBox.y + padTop + row * (rowHeight + gap);

    positions[child.id] = {
      x,
      y,
      width: Math.max(0, colWidth),
      height: Math.max(0, rowHeight),
    };
  });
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