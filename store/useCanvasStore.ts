import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { enableMapSet } from 'immer';
import type {
  ASTNodeType,
  Breakpoint,
  ComponentDefinition,
  FrameworkTarget,
  FreehandTool,
  LayoutASTDocument,
  LayoutASTNode,
  LayoutProps,
} from '@/types/ast';
import { LEAF_NODE_TYPES } from '@/types/ast';
import { parseLayoutASTDocument } from '@/lib/validations/ast';
import {
  DEFAULT_SIMPLIFY_EPSILON,
  simplifyFlatPoints,
  strokeExtent,
  toLocalPoints,
} from '@/lib/canvas/strokeSimplify';
enableMapSet();
const MAX_HISTORY = 50;
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 4;
function createEmptyDocument(
  targetFramework: FrameworkTarget = 'react-tailwind'
): LayoutASTDocument {
  const now = new Date().toISOString();
  return {
    version: '1.0.0',
    metadata: {
      title: 'Untitled Layout',
      targetFramework,
      createdAt: now,
      updatedAt: now,
    },
    tokens: [],
    components: [],
    root: {
      id: crypto.randomUUID(),
      type: 'container',
      name: 'Root',
      layoutProps: {
        display: 'flex',
        direction: 'column',
        gap: 0,
        width: 'full',
        height: 'auto',
      },
      children: [],
    },
  };
}
function findNode(node: LayoutASTNode, id: string): LayoutASTNode | null {
  if (node.id === id) return node;
  if (!node.children) return null;
  for (const child of node.children) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}
function findParent(node: LayoutASTNode, childId: string): LayoutASTNode | null {
  if (!node.children) return null;
  for (const child of node.children) {
    if (child.id === childId) return node;
    const found = findParent(child, childId);
    if (found) return found;
  }
  return null;
}
function isDescendantOf(candidateAncestor: LayoutASTNode, nodeId: string): boolean {
  if (candidateAncestor.id === nodeId) return true;
  if (!candidateAncestor.children) return false;
  return candidateAncestor.children.some((child) => isDescendantOf(child, nodeId));
}
function removeNodeById(root: LayoutASTNode, id: string): boolean {
  if (!root.children) return false;
  const idx = root.children.findIndex((c) => c.id === id);
  if (idx !== -1) {
    root.children.splice(idx, 1);
    return true;
  }
  for (const child of root.children) {
    if (removeNodeById(child, id)) return true;
  }
  return false;
}
function snapshot(doc: LayoutASTDocument): LayoutASTDocument {
  return JSON.parse(JSON.stringify(doc)) as LayoutASTDocument;
}
function cloneNode(node: LayoutASTNode): LayoutASTNode {
  return JSON.parse(JSON.stringify(node)) as LayoutASTNode;
}
function touchUpdatedAt(doc: LayoutASTDocument): void {
  doc.metadata.updatedAt = new Date().toISOString();
}
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
function pruneUndefinedKeys<T extends Record<string, unknown>>(obj: T): T {
  (Object.keys(obj) as (keyof T)[]).forEach((key) => {
    if (obj[key] === undefined) delete obj[key];
  });
  return obj;
}
export type ToolMode = 'select' | 'pen' | 'eraser';
const DEFAULT_STROKE_COLOR = '#fb7185';
const DEFAULT_STROKE_WIDTH = 3;
function nextFreehandName(parent: LayoutASTNode): string {
  const count = (parent.children ?? []).filter((c) => c.type === 'freehand').length;
  return `Stroke ${count + 1}`;
}
export interface AddNodeInput {
  type: ASTNodeType;
  name: string;
  layoutProps: LayoutProps;
  styleProps?: Record<string, string | number | boolean>;
  textContent?: string;
  promptDirective?: string;
}
export interface ComponentDefinitionPatch {
  name?: string;
  exposedProps?: ComponentDefinition['exposedProps'];
}
export interface ExtractAsComponentResult {
  componentId: string;
  instanceId: string;
}
export interface LoadDocumentResult {
  success: boolean;
  error?: string;
}
interface HistoryState {
  past: LayoutASTDocument[];
  future: LayoutASTDocument[];
}
export interface PanState {
  x: number;
  y: number;
}
export interface ViewportState {
  zoom: number;
  pan: PanState;
}
export interface CanvasState {
  document: LayoutASTDocument;
  selectedNodeId: string | null;
  selectedNodeIds: Set<string>;
  viewport: ViewportState;
  history: HistoryState;
  activeTool: ToolMode;
  strokeColor: string;
  strokeWidth: number;
  // --- Phase 13: responsive design layer ---
  // `null` means "base/authoring view" — no breakpoint override active.
  // When set, `updateNodeProps` writes to that breakpoint's override instead
  // of the node's base layoutProps (see Section 6/7 of the master guideline).
  activeBreakpoint: Breakpoint | null;
  setActiveBreakpoint: (breakpoint: Breakpoint | null) => void;
  setResponsiveOverride: (
    nodeId: string,
    breakpoint: Breakpoint,
    patch: Partial<LayoutProps>
  ) => void;
  clearResponsiveOverride: (nodeId: string, breakpoint: Breakpoint) => void;
  setActiveTool: (tool: ToolMode) => void;
  setStrokeColor: (color: string) => void;
  setStrokeWidth: (width: number) => void;
  addFreehandNode: (parentId: string, rawPoints: number[]) => string;
  eraseFreehandNode: (id: string) => void;
  selectNode: (id: string | null) => void;
  toggleNodeSelection: (id: string) => void;
  setSelection: (ids: string[]) => void;
  clearSelection: () => void;
  setZoom: (zoom: number) => void;
  setPan: (pan: PanState) => void;
  panBy: (dx: number, dy: number) => void;
  zoomAt: (factor: number, focal: { x: number; y: number }) => void;
  resetView: () => void;
  fitToContent: (
    contentWidth: number,
    contentHeight: number,
    viewportWidth: number,
    viewportHeight: number
  ) => void;
  addNode: (parentId: string, input: AddNodeInput) => string;
  updateNodeProps: (id: string, layoutProps: Partial<LayoutProps>) => void;
  updateNodeContent: (id: string, textContent: string) => void;
  updateNodeName: (id: string, name: string) => void;
  updateNodePromptDirective: (id: string, promptDirective: string | undefined) => void;
  updateNodeStyle: (
    id: string,
    styleProps: Record<string, string | number | boolean>
  ) => void;
  removeNodeStyle: (id: string, key: string) => void;
  removeNode: (id: string) => void;
  reorderChildren: (parentId: string, fromIndex: number, toIndex: number) => void;
  moveNode: (nodeId: string, newParentId: string, index: number) => void;
  extractAsComponent: (nodeId: string, name?: string) => ExtractAsComponentResult | null;
  addComponentInstance: (parentId: string, componentId: string, index?: number) => string | null;
  updateComponentDefinition: (componentId: string, patch: ComponentDefinitionPatch) => void;
  overrideInstanceProp: (instanceId: string, propKey: string, value: unknown) => void;
  loadDocument: (doc: unknown) => LoadDocumentResult;
  resetDocument: (targetFramework?: FrameworkTarget) => void;
  renameLayout: (title: string) => void;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
}
function pushHistory(state: { document: LayoutASTDocument; history: HistoryState }): void {
  state.history.past.push(snapshot(state.document));
  if (state.history.past.length > MAX_HISTORY) state.history.past.shift();
  state.history.future = [];
}
export const useCanvasStore = create<CanvasState>()(
  devtools(
    immer((set, get) => ({
      document: createEmptyDocument(),
      selectedNodeId: null,
      selectedNodeIds: new Set<string>(),
      viewport: { zoom: 1, pan: { x: 0, y: 0 } },
      history: { past: [], future: [] },
      activeTool: 'select',
      strokeColor: DEFAULT_STROKE_COLOR,
      strokeWidth: DEFAULT_STROKE_WIDTH,
      activeBreakpoint: null,
      setActiveBreakpoint: (breakpoint) =>
        set(
          (state) => {
            state.activeBreakpoint = breakpoint;
          },
          false,
          'canvas/setActiveBreakpoint'
        ),
      setResponsiveOverride: (nodeId, breakpoint, patch) =>
        set(
          (state) => {
            const node = findNode(state.document.root, nodeId);
            if (!node) return;
            pushHistory(state);
            const current = node.responsive?.[breakpoint] ?? {};
            const merged = pruneUndefinedKeys({ ...current, ...patch } as Partial<LayoutProps>);
            if (Object.keys(merged).length === 0) {
              if (node.responsive) {
                delete node.responsive[breakpoint];
                if (Object.keys(node.responsive).length === 0) node.responsive = undefined;
              }
            } else {
              if (!node.responsive) node.responsive = {};
              node.responsive[breakpoint] = merged;
            }
            touchUpdatedAt(state.document);
          },
          false,
          'canvas/setResponsiveOverride'
        ),
      clearResponsiveOverride: (nodeId, breakpoint) =>
        set(
          (state) => {
            const node = findNode(state.document.root, nodeId);
            if (!node?.responsive?.[breakpoint]) return;
            pushHistory(state);
            delete node.responsive[breakpoint];
            if (Object.keys(node.responsive).length === 0) node.responsive = undefined;
            touchUpdatedAt(state.document);
          },
          false,
          'canvas/clearResponsiveOverride'
        ),
      setActiveTool: (tool) =>
        set(
          (state) => {
            state.activeTool = tool;
          },
          false,
          'canvas/setActiveTool'
        ),
      setStrokeColor: (color) =>
        set(
          (state) => {
            state.strokeColor = color;
          },
          false,
          'canvas/setStrokeColor'
        ),
      setStrokeWidth: (width) =>
        set(
          (state) => {
            state.strokeWidth = clamp(width, 1, 40);
          },
          false,
          'canvas/setStrokeWidth'
        ),
      addFreehandNode: (parentId, rawPoints) => {
        let newId = '';
        set(
          (state) => {
            const parent = findNode(state.document.root, parentId);
            if (!parent || (LEAF_NODE_TYPES as ASTNodeType[]).includes(parent.type)) return;
            const simplified = simplifyFlatPoints(rawPoints, DEFAULT_SIMPLIFY_EPSILON);
            if (simplified.length < 4) return; // fewer than 2 points — treat as a stray click
            pushHistory(state);
            const width = state.strokeWidth;
            // addFreehandNode only ever fires from VectorCanvas's mouseup handler inside the
            const tool: FreehandTool = 'pen';
            const extent = strokeExtent(simplified, width);
            const localPoints = toLocalPoints(simplified, extent.x, extent.y);
            newId = crypto.randomUUID();
            const node: LayoutASTNode = {
              id: newId,
              type: 'freehand',
              name: nextFreehandName(parent),
              layoutProps: { display: 'block' },
              isOverlay: true,
              position: extent,
              strokeData: [
                {
                  points: localPoints,
                  color: state.strokeColor,
                  strokeWidth: width,
                  tool,
                },
              ],
            };
            if (!parent.children) parent.children = [];
            parent.children.push(node);
            touchUpdatedAt(state.document);
          },
          false,
          'canvas/addFreehandNode'
        );
        return newId;
      },
      eraseFreehandNode: (id) =>
        set(
          (state) => {
            const node = findNode(state.document.root, id);
            if (!node || node.type !== 'freehand') return;
            pushHistory(state);
            const removed = removeNodeById(state.document.root, id);
            if (removed) {
              if (state.selectedNodeId === id) state.selectedNodeId = null;
              if (state.selectedNodeIds.has(id)) {
                const next = new Set(state.selectedNodeIds);
                next.delete(id);
                state.selectedNodeIds = next;
              }
              touchUpdatedAt(state.document);
            } else {
              state.history.past.pop();
            }
          },
          false,
          'canvas/eraseFreehandNode'
        ),
      selectNode: (id) =>
        set(
          (state) => {
            state.selectedNodeId = id;
            state.selectedNodeIds = new Set(id ? [id] : []);
          },
          false,
          'canvas/selectNode'
        ),
      toggleNodeSelection: (id) =>
        set(
          (state) => {
            const next = new Set(state.selectedNodeIds);
            if (next.has(id)) {
              next.delete(id);
            } else {
              next.add(id);
            }
            state.selectedNodeIds = next;
            const remaining = Array.from(next);
            state.selectedNodeId = remaining.length > 0 ? remaining[remaining.length - 1] : null;
          },
          false,
          'canvas/toggleNodeSelection'
        ),
      setSelection: (ids) =>
        set(
          (state) => {
            state.selectedNodeIds = new Set(ids);
            state.selectedNodeId = ids.length > 0 ? ids[ids.length - 1] : null;
          },
          false,
          'canvas/setSelection'
        ),
      clearSelection: () =>
        set(
          (state) => {
            state.selectedNodeIds = new Set();
            state.selectedNodeId = null;
          },
          false,
          'canvas/clearSelection'
        ),
      setZoom: (zoom) =>
        set(
          (state) => {
            state.viewport.zoom = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
          },
          false,
          'canvas/setZoom'
        ),
      setPan: (pan) =>
        set(
          (state) => {
            state.viewport.pan = pan;
          },
          false,
          'canvas/setPan'
        ),
      panBy: (dx, dy) =>
        set(
          (state) => {
            state.viewport.pan = {
              x: state.viewport.pan.x + dx,
              y: state.viewport.pan.y + dy,
            };
          },
          false,
          'canvas/panBy'
        ),
      zoomAt: (factor, focal) =>
        set(
          (state) => {
            const prevZoom = state.viewport.zoom;
            const nextZoom = clamp(prevZoom * factor, MIN_ZOOM, MAX_ZOOM);
            if (nextZoom === prevZoom) return;
            const { pan } = state.viewport;
            const contentX = (focal.x - pan.x) / prevZoom;
            const contentY = (focal.y - pan.y) / prevZoom;
            state.viewport.zoom = nextZoom;
            state.viewport.pan = {
              x: focal.x - contentX * nextZoom,
              y: focal.y - contentY * nextZoom,
            };
          },
          false,
          'canvas/zoomAt'
        ),
      resetView: () =>
        set(
          (state) => {
            state.viewport = { zoom: 1, pan: { x: 0, y: 0 } };
          },
          false,
          'canvas/resetView'
        ),
      fitToContent: (contentWidth, contentHeight, viewportWidth, viewportHeight) =>
        set(
          (state) => {
            if (contentWidth <= 0 || contentHeight <= 0) return;
            const margin = 32;
            const scaleX = (viewportWidth - margin * 2) / contentWidth;
            const scaleY = (viewportHeight - margin * 2) / contentHeight;
            const zoom = clamp(Math.min(scaleX, scaleY, 1), MIN_ZOOM, MAX_ZOOM);
            state.viewport.zoom = zoom;
            state.viewport.pan = {
              x: (viewportWidth - contentWidth * zoom) / 2,
              y: (viewportHeight - contentHeight * zoom) / 2,
            };
          },
          false,
          'canvas/fitToContent'
        ),
      addNode: (parentId, input) => {
        const newId = crypto.randomUUID();
        set(
          (state) => {
            const parent = findNode(state.document.root, parentId);
            if (!parent) return;
            pushHistory(state);
            if (!parent.children) parent.children = [];
            parent.children.push({
              id: newId,
              type: input.type,
              name: input.name,
              layoutProps: input.layoutProps,
              styleProps: input.styleProps,
              textContent: input.textContent,
              promptDirective: input.promptDirective,
              children: [],
            });
            touchUpdatedAt(state.document);
            state.selectedNodeId = newId;
            state.selectedNodeIds = new Set([newId]);
          },
          false,
          'canvas/addNode'
        );
        return newId;
      },
      updateNodeProps: (id, layoutProps) =>
        set(
          (state) => {
            const node = findNode(state.document.root, id);
            if (!node) return;
            pushHistory(state);
            if (state.activeBreakpoint) {
              // Phase 13: while a breakpoint preview is active, edits go to that
              // breakpoint's override instead of the node's base layoutProps.
              const bp = state.activeBreakpoint;
              const current = node.responsive?.[bp] ?? {};
              const merged = pruneUndefinedKeys({ ...current, ...layoutProps } as Partial<LayoutProps>);
              if (Object.keys(merged).length === 0) {
                if (node.responsive) {
                  delete node.responsive[bp];
                  if (Object.keys(node.responsive).length === 0) node.responsive = undefined;
                }
              } else {
                if (!node.responsive) node.responsive = {};
                node.responsive[bp] = merged;
              }
            } else {
              node.layoutProps = { ...node.layoutProps, ...layoutProps };
            }
            touchUpdatedAt(state.document);
          },
          false,
          'canvas/updateNodeProps'
        ),
      updateNodeContent: (id, textContent) =>
        set(
          (state) => {
            const node = findNode(state.document.root, id);
            if (!node) return;
            pushHistory(state);
            node.textContent = textContent;
            touchUpdatedAt(state.document);
          },
          false,
          'canvas/updateNodeContent'
        ),
      updateNodeName: (id, name) =>
        set(
          (state) => {
            const node = findNode(state.document.root, id);
            if (!node) return;
            const trimmed = name.trim();
            if (!trimmed || trimmed === node.name) return;
            pushHistory(state);
            node.name = trimmed;
            touchUpdatedAt(state.document);
          },
          false,
          'canvas/updateNodeName'
        ),
      updateNodePromptDirective: (id, promptDirective) =>
        set(
          (state) => {
            const node = findNode(state.document.root, id);
            if (!node) return;
            pushHistory(state);
            const trimmed = promptDirective?.trim();
            node.promptDirective = trimmed ? trimmed : undefined;
            touchUpdatedAt(state.document);
          },
          false,
          'canvas/updateNodePromptDirective'
        ),
      updateNodeStyle: (id, styleProps) =>
        set(
          (state) => {
            const node = findNode(state.document.root, id);
            if (!node) return;
            pushHistory(state);
            node.styleProps = { ...(node.styleProps ?? {}), ...styleProps };
            touchUpdatedAt(state.document);
          },
          false,
          'canvas/updateNodeStyle'
        ),
      removeNodeStyle: (id, key) =>
        set(
          (state) => {
            const node = findNode(state.document.root, id);
            if (!node?.styleProps || !(key in node.styleProps)) return;
            pushHistory(state);
            delete node.styleProps[key];
            if (Object.keys(node.styleProps).length === 0) {
              node.styleProps = undefined;
            }
            touchUpdatedAt(state.document);
          },
          false,
          'canvas/removeNodeStyle'
        ),
      removeNode: (id) =>
        set(
          (state) => {
            if (id === state.document.root.id) return;
            pushHistory(state);
            const removed = removeNodeById(state.document.root, id);
            if (removed) {
              if (state.selectedNodeId === id) state.selectedNodeId = null;
              if (state.selectedNodeIds.has(id)) {
                const next = new Set(state.selectedNodeIds);
                next.delete(id);
                state.selectedNodeIds = next;
              }
              touchUpdatedAt(state.document);
            } else {
              state.history.past.pop();
            }
          },
          false,
          'canvas/removeNode'
        ),
      reorderChildren: (parentId, fromIndex, toIndex) =>
        set(
          (state) => {
            const parent = findNode(state.document.root, parentId);
            if (!parent?.children) return;
            const { children } = parent;
            if (
              fromIndex < 0 ||
              fromIndex >= children.length ||
              toIndex < 0 ||
              toIndex >= children.length ||
              fromIndex === toIndex
            ) {
              return;
            }
            pushHistory(state);
            const [moved] = children.splice(fromIndex, 1);
            children.splice(toIndex, 0, moved);
            touchUpdatedAt(state.document);
          },
          false,
          'canvas/reorderChildren'
        ),
      moveNode: (nodeId, newParentId, index) =>
        set(
          (state) => {
            if (nodeId === state.document.root.id) return;
            if (nodeId === newParentId) return;
            const movingNode = findNode(state.document.root, nodeId);
            const newParent = findNode(state.document.root, newParentId);
            const oldParent = findParent(state.document.root, nodeId);
            if (!movingNode || !newParent || !oldParent) return;
            if (isDescendantOf(movingNode, newParentId)) return;
            if ((LEAF_NODE_TYPES as ASTNodeType[]).includes(newParent.type)) return;
            pushHistory(state);
            const oldIndex = oldParent.children?.findIndex((c) => c.id === nodeId) ?? -1;
            if (oldIndex === -1 || !oldParent.children) {
              state.history.past.pop();
              return;
            }
            const [removed] = oldParent.children.splice(oldIndex, 1);
            if (!newParent.children) newParent.children = [];
            const sameParent = oldParent.id === newParent.id;
            let clampedIndex = clamp(index, 0, newParent.children.length);
            if (sameParent && oldIndex < clampedIndex) clampedIndex -= 1;
            newParent.children.splice(clampedIndex, 0, removed);
            touchUpdatedAt(state.document);
          },
          false,
          'canvas/moveNode'
        ),
      extractAsComponent: (nodeId, name) => {
        const state = get();
        if (nodeId === state.document.root.id) return null;
        const node = findNode(state.document.root, nodeId);
        const parentNode = findParent(state.document.root, nodeId);
        if (!node || !parentNode?.children) return null;
        if (node.type === 'component-instance' || node.type === 'freehand') return null;
        const componentId = crypto.randomUUID();
        const instanceId = crypto.randomUUID();
        const definition: ComponentDefinition = {
          id: componentId,
          name: (name ?? node.name).trim() || node.name,
          root: cloneNode(node),
          exposedProps: [],
        };
        const instanceLayoutProps = { ...node.layoutProps };
        set(
          (draft) => {
            const parent = findParent(draft.document.root, nodeId);
            if (!parent?.children) return;
            const index = parent.children.findIndex((c) => c.id === nodeId);
            if (index === -1) return;
            pushHistory(draft);
            draft.document.components.push(definition);
            parent.children[index] = {
              id: instanceId,
              type: 'component-instance',
              name: definition.name,
              layoutProps: instanceLayoutProps,
              instanceOf: componentId,
              propOverrides: {},
            };
            touchUpdatedAt(draft.document);
            draft.selectedNodeId = instanceId;
            draft.selectedNodeIds = new Set([instanceId]);
          },
          false,
          'canvas/extractAsComponent'
        );
        return { componentId, instanceId };
      },
      addComponentInstance: (parentId, componentId, index) => {
        const state = get();
        const parent = findNode(state.document.root, parentId);
        const definition = state.document.components.find((c) => c.id === componentId);
        if (!parent || !definition) return null;
        if ((LEAF_NODE_TYPES as ASTNodeType[]).includes(parent.type)) return null;
        const instanceId = crypto.randomUUID();
        const instanceLayoutProps = { ...definition.root.layoutProps };
        set(
          (draft) => {
            const draftParent = findNode(draft.document.root, parentId);
            if (!draftParent) return;
            pushHistory(draft);
            if (!draftParent.children) draftParent.children = [];
            const insertAt =
              index === undefined
                ? draftParent.children.length
                : clamp(index, 0, draftParent.children.length);
            draftParent.children.splice(insertAt, 0, {
              id: instanceId,
              type: 'component-instance',
              name: definition.name,
              layoutProps: instanceLayoutProps,
              instanceOf: componentId,
              propOverrides: {},
            });
            touchUpdatedAt(draft.document);
            draft.selectedNodeId = instanceId;
            draft.selectedNodeIds = new Set([instanceId]);
          },
          false,
          'canvas/addComponentInstance'
        );
        return instanceId;
      },
      updateComponentDefinition: (componentId, patch) =>
        set(
          (state) => {
            if (patch.name === undefined && patch.exposedProps === undefined) return;
            const index = state.document.components.findIndex((c) => c.id === componentId);
            if (index === -1) return;
            pushHistory(state);
            const current = state.document.components[index];
            if (patch.name !== undefined) {
              const trimmed = patch.name.trim();
              if (trimmed) current.name = trimmed;
            }
            if (patch.exposedProps !== undefined) {
              current.exposedProps = patch.exposedProps;
            }
            touchUpdatedAt(state.document);
          },
          false,
          'canvas/updateComponentDefinition'
        ),
      overrideInstanceProp: (instanceId, propKey, value) =>
        set(
          (state) => {
            const node = findNode(state.document.root, instanceId);
            if (!node || node.type !== 'component-instance' || !node.instanceOf) return;
            const definition = state.document.components.find((c) => c.id === node.instanceOf);
            if (!definition) return;
            const isExposed = definition.exposedProps.some((p) => p.key === propKey);
            if (!isExposed) return;
            pushHistory(state);
            if (value === undefined) {
              if (node.propOverrides) {
                delete node.propOverrides[propKey];
                if (Object.keys(node.propOverrides).length === 0) {
                  node.propOverrides = undefined;
                }
              }
            } else {
              node.propOverrides = { ...(node.propOverrides ?? {}), [propKey]: value };
            }
            touchUpdatedAt(state.document);
          },
          false,
          'canvas/overrideInstanceProp'
        ),
      loadDocument: (doc) => {
        const result = parseLayoutASTDocument(doc);
        if (!result.success) {
          const detail =
            'issues' in result
              ? result.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
              : result.structuralIssues.map((i) => `${i.path}: ${i.message}`).join('; ');
          return { success: false, error: `${result.error} ${detail}`.trim() };
        }
        set(
          (state) => {
            pushHistory(state);
            state.document = result.data;
            state.selectedNodeId = null;
            state.selectedNodeIds = new Set();
          },
          false,
          'canvas/loadDocument'
        );
        return { success: true };
      },
      resetDocument: (targetFramework) =>
        set(
          (state) => {
            pushHistory(state);
            state.document = createEmptyDocument(
              targetFramework ?? state.document.metadata.targetFramework
            );
            state.selectedNodeId = null;
            state.selectedNodeIds = new Set();
          },
          false,
          'canvas/resetDocument'
        ),
      renameLayout: (title) =>
        set(
          (state) => {
            pushHistory(state);
            state.document.metadata.title = title;
            touchUpdatedAt(state.document);
          },
          false,
          'canvas/renameLayout'
        ),
      undo: () =>
        set(
          (state) => {
            const previous = state.history.past.pop();
            if (!previous) return;
            state.history.future.unshift(snapshot(state.document));
            if (state.history.future.length > MAX_HISTORY) state.history.future.pop();
            state.document = previous;
          },
          false,
          'canvas/undo'
        ),
      redo: () =>
        set(
          (state) => {
            const next = state.history.future.shift();
            if (!next) return;
            state.history.past.push(snapshot(state.document));
            if (state.history.past.length > MAX_HISTORY) state.history.past.shift();
            state.document = next;
          },
          false,
          'canvas/redo'
        ),
      canUndo: () => get().history.past.length > 0,
      canRedo: () => get().history.future.length > 0,
    })),
    { name: 'draw-layout-canvas-store' }
  )
);
export const selectSelectedNode = (state: CanvasState): LayoutASTNode | null => {
  if (!state.selectedNodeId) return null;
  return findNode(state.document.root, state.selectedNodeId);
};
export const selectParentOf =
  (id: string) =>
  (state: CanvasState): LayoutASTNode | null =>
    findParent(state.document.root, id);
export const selectNodeById =
  (id: string) =>
  (state: CanvasState): LayoutASTNode | null =>
    findNode(state.document.root, id);
export const selectIsNodeSelected =
  (id: string) =>
  (state: CanvasState): boolean =>
    state.selectedNodeIds.has(id);
export const selectComponentDefinitions = (state: CanvasState): ComponentDefinition[] =>
  state.document.components;
export const selectComponentDefinitionById =
  (id: string) =>
  (state: CanvasState): ComponentDefinition | null =>
    state.document.components.find((c) => c.id === id) ?? null;
export const selectIsComponentInstance =
  (id: string) =>
  (state: CanvasState): boolean => {
    const node = findNode(state.document.root, id);
    return !!node && node.type === 'component-instance';
  };