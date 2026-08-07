// types/ast.ts
// Canonical v3 schema — see DRAWLAYOUT_MASTER_GUIDELINE.md Section 3.
//
// Non-negotiable principle carried into this file (Section 2, item 4):
// `layoutProps` is authoritative; `position` is derived. Nothing writes to
// `position` directly except the layout resolver (lib/layout/resolver.ts).

export type FrameworkTarget =
  | 'react-tailwind'
  | 'react-css-modules'
  | 'vue-sfc'
  | 'flutter'
  | 'html-css';

export const FRAMEWORK_TARGETS: readonly FrameworkTarget[] = [
  'react-tailwind',
  'react-css-modules',
  'vue-sfc',
  'flutter',
  'html-css',
] as const;

export type ASTNodeType =
  | 'container'
  | 'grid'
  | 'flex'
  | 'text'
  | 'button'
  | 'image'
  | 'input'
  | 'card'
  | 'freehand' // NEW — decorative overlay ink, see FreehandStroke
  | 'component-instance'; // NEW — references a ComponentDefinition by id

export const AST_NODE_TYPES: readonly ASTNodeType[] = [
  'container',
  'grid',
  'flex',
  'text',
  'button',
  'image',
  'input',
  'card',
  'freehand',
  'component-instance',
] as const;

// Structural/flow node types that participate in normal layout resolution.
export const CONTAINER_NODE_TYPES: readonly ASTNodeType[] = [
  'container',
  'grid',
  'flex',
  'card',
];

export const LEAF_NODE_TYPES: readonly ASTNodeType[] = [
  'text',
  'button',
  'image',
  'input',
];

// Node types that never participate in flow layout — they are positioned
// out-of-band (freehand overlays) or resolve to a referenced subtree
// (component instances resolve via their ComponentDefinition's own root).
export const OVERLAY_NODE_TYPES: readonly ASTNodeType[] = ['freehand'];

export type DisplayMode = 'flex' | 'grid' | 'block';
export type FlexDirection = 'row' | 'column';
export type MainAlignment = 'start' | 'center' | 'end' | 'between' | 'around';
export type CrossAlignment = 'start' | 'center' | 'end' | 'stretch';
export type SizeValue = 'auto' | 'full' | number;
export type SpacingPair = [number, number];
export type SpacingQuad = [number, number, number, number];
export type SpacingValue = number | SpacingPair | SpacingQuad;

export interface LayoutProps {
  display: DisplayMode;
  direction?: FlexDirection;
  alignment?: MainAlignment;
  crossAlignment?: CrossAlignment;
  gap?: number;
  padding?: SpacingValue;
  margin?: SpacingValue;
  width?: SizeValue;
  height?: SizeValue;
  gridCols?: number;
}

// --- NEW: responsive breakpoint overrides (Section 3 / Phase 13) ---------

export type Breakpoint = 'sm' | 'md' | 'lg' | 'xl';

export const BREAKPOINTS: readonly Breakpoint[] = ['sm', 'md', 'lg', 'xl'] as const;

// Only nodes that diverge from base layoutProps carry entries here, so the
// common (non-responsive) case stays cheap to store and to resolve.
export type ResponsiveOverrides = Partial<Record<Breakpoint, Partial<LayoutProps>>>;

export type DesignTokenCategory =
  | 'color'
  | 'spacing'
  | 'typography'
  | 'border'
  | 'shadow';

export const DESIGN_TOKEN_CATEGORIES: readonly DesignTokenCategory[] = [
  'color',
  'spacing',
  'typography',
  'border',
  'shadow',
];

export interface DesignToken {
  id: string;
  category: DesignTokenCategory;
  key: string;
  value: string;
}

export type StylePropValue = string | number | boolean;
export type StyleProps = Record<string, StylePropValue>;

// --- NEW: freehand ink (Section 9 / Phase 7) ------------------------------
// A deliberate exception to the flow model, not a bent version of it.

export type FreehandTool = 'pen' | 'highlighter' | 'eraser';

export interface FreehandStroke {
  points: number[]; // flattened [x1, y1, x2, y2, ...] — Konva-native format
  color: string; // hex, ideally sourced from a DesignToken of category 'color'
  strokeWidth: number;
  opacity?: number;
  tool: FreehandTool;
}

// --- NEW: derived, canvas/editor-only bounding box ------------------------
// Computed by the layout resolver for structural nodes; primary (not
// derived) for freehand overlay nodes, whose position comes from stroke
// point extents rather than flow resolution.

export interface ResolvedPosition {
  x: number;
  y: number;
  width: number;
  height: number;
}

// --- NEW: reusable component/symbol definitions (Section 3 / Phase 12) ---

export type ExposedPropType = 'text' | 'color' | 'boolean' | 'number';

export interface ExposedProp {
  key: string;
  type: ExposedPropType;
  defaultValue: unknown;
}

export interface ComponentDefinition {
  id: string;
  name: string;
  root: LayoutASTNode; // the template subtree
  exposedProps: ExposedProp[];
}

export interface LayoutASTNode {
  id: string;
  type: ASTNodeType;
  name: string;
  layoutProps: LayoutProps; // flow/semantic — the compiler reads this directly
  responsive?: ResponsiveOverrides; // NEW — per-breakpoint layoutProps deltas
  styleProps?: StyleProps;
  textContent?: string;
  promptDirective?: string; // see Section 6 for precedence rules
  children?: LayoutASTNode[];

  // --- canvas/editor-only. The compiler never reads these directly. -----
  position?: ResolvedPosition; // derived + cached by the resolver
  isOverlay?: boolean; // true for freehand: skips flow resolution entirely

  // --- freehand ---
  strokeData?: FreehandStroke[]; // present only when type === 'freehand'

  // --- component reuse ---
  instanceOf?: string; // ComponentDefinition id, when type === 'component-instance'
  propOverrides?: Record<string, unknown>; // per-instance overrides of exposedProps
}

export interface LayoutASTMetadata {
  title: string;
  description?: string;
  targetFramework: FrameworkTarget;
  createdAt: string;
  updatedAt: string;
}

export interface LayoutASTDocument {
  version: string;
  metadata: LayoutASTMetadata;
  tokens: DesignToken[];
  components: ComponentDefinition[]; // NEW — document-level component registry
  root: LayoutASTNode;
}

export interface ASTNodePathEntry {
  node: LayoutASTNode;
  parentId: string | null;
  depth: number;
}

export interface ASTFlatIndex {
  byId: Record<string, LayoutASTNode>;
  paths: Record<string, ASTNodePathEntry>;
}

export type LayoutPropsPatch = Partial<LayoutProps>;

export type LayoutASTNodePatch = Partial<
  Omit<LayoutASTNode, 'id' | 'type' | 'children'>
>;

export type ASTMutationResult =
  | { success: true; document: LayoutASTDocument }
  | { success: false; error: string };

export function isASTNodeType(value: unknown): value is ASTNodeType {
  return typeof value === 'string' && (AST_NODE_TYPES as string[]).includes(value);
}

export function isFrameworkTarget(value: unknown): value is FrameworkTarget {
  return (
    typeof value === 'string' && (FRAMEWORK_TARGETS as string[]).includes(value)
  );
}

export function isContainerNode(node: LayoutASTNode): boolean {
  return (CONTAINER_NODE_TYPES as ASTNodeType[]).includes(node.type);
}

export function isLeafNode(node: LayoutASTNode): boolean {
  return (LEAF_NODE_TYPES as ASTNodeType[]).includes(node.type);
}

// NEW — true for nodes the layout resolver must skip entirely (freehand
// overlays). Component instances are NOT overlays: they participate in flow
// like any other node, they just resolve their subtree by reference.
export function isOverlayNode(node: LayoutASTNode): boolean {
  return node.isOverlay === true || (OVERLAY_NODE_TYPES as ASTNodeType[]).includes(node.type);
}

export function isComponentInstance(
  node: LayoutASTNode
): node is LayoutASTNode & { instanceOf: string } {
  return node.type === 'component-instance' && typeof node.instanceOf === 'string';
}

export function isFreehandNode(
  node: LayoutASTNode
): node is LayoutASTNode & { strokeData: FreehandStroke[] } {
  return node.type === 'freehand' && Array.isArray(node.strokeData);
}

export function hasChildren(
  node: LayoutASTNode
): node is LayoutASTNode & { children: LayoutASTNode[] } {
  return Array.isArray(node.children) && node.children.length > 0;
}

export function isSpacingQuad(value: SpacingValue): value is SpacingQuad {
  return Array.isArray(value) && value.length === 4;
}

export function isSpacingPair(value: SpacingValue): value is SpacingPair {
  return Array.isArray(value) && value.length === 2;
}

export function isDesignTokenCategory(
  value: unknown
): value is DesignTokenCategory {
  return (
    typeof value === 'string' &&
    (DESIGN_TOKEN_CATEGORIES as string[]).includes(value)
  );
}

export function isBreakpoint(value: unknown): value is Breakpoint {
  return typeof value === 'string' && (BREAKPOINTS as string[]).includes(value);
}

export function isLayoutASTNode(value: unknown): value is LayoutASTNode {
  if (typeof value !== 'object' || value === null) return false;
  const node = value as Record<string, unknown>;
  return (
    typeof node.id === 'string' &&
    isASTNodeType(node.type) &&
    typeof node.name === 'string' &&
    typeof node.layoutProps === 'object' &&
    node.layoutProps !== null
  );
}

export function isComponentDefinition(
  value: unknown
): value is ComponentDefinition {
  if (typeof value !== 'object' || value === null) return false;
  const def = value as Record<string, unknown>;
  return (
    typeof def.id === 'string' &&
    typeof def.name === 'string' &&
    isLayoutASTNode(def.root) &&
    Array.isArray(def.exposedProps)
  );
}

export function isLayoutASTDocument(
  value: unknown
): value is LayoutASTDocument {
  if (typeof value !== 'object' || value === null) return false;
  const doc = value as Record<string, unknown>;
  return (
    typeof doc.version === 'string' &&
    typeof doc.metadata === 'object' &&
    doc.metadata !== null &&
    Array.isArray(doc.tokens) &&
    Array.isArray(doc.components) &&
    isLayoutASTNode(doc.root)
  );
}