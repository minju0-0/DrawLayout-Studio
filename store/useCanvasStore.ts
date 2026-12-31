import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { enableMapSet } from 'immer';
import type {
  ASTNodeType,
  Breakpoint,
  ComponentDefinition,
  DesignToken,
  DesignTokenCategory,
  FrameworkTarget,
  FreehandTool,
  LayoutASTDocument,
  LayoutASTNode,
  LayoutProps,
} from '@/types/ast';
import { isContainerNode, LEAF_NODE_TYPES } from '@/types/ast';
import { parseLayoutASTDocument } from '@/lib/validations/ast';
import {
  DEFAULT_SIMPLIFY_EPSILON,
  simplifyFlatPoints,
  strokeExtent,
  toLocalPoints,
} from '@/lib/canvas/strokeSimplify';
import { createDefaultNode, getDefaultDimensions } from '@/lib/canvas/nodeDefaults';

enableMapSet();

const MAX_HISTORY = 50;
export const MIN_ZOOM = 0.1; // 10%
export const MAX_ZOOM = 8.0; // 800%

export type ToolMode =
  | 'select'
  | 'hand'
  | 'frame'
  | 'section'
  | 'pen'
  | 'eraser';

export type FramePreset =
  | 'desktop'
  | 'laptop'
  | 'tablet'
  | 'mobile'
  | 'custom';

export interface FramePresetConfig {
  name: string;
  width: number;
  height: number;
}

export const FRAME_PRESETS: Record<FramePreset, FramePresetConfig> = {
  desktop: { name: 'Desktop Page', width: 1440, height: 900 },
  laptop: { name: 'Laptop / Web', width: 1280, height: 800 },
  tablet: { name: 'Tablet', width: 768, height: 1024 },
  mobile: { name: 'Mobile', width: 390, height: 844 },
  custom: { name: 'Desktop Page', width: 1440, height: 900 },
};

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
      name: 'Canvas Root',
      layoutProps: {
        display: 'block',
        width: 'auto',
        height: 'auto',
      },
      children: [
        {
          id: crypto.randomUUID(),
          type: 'frame',
          name: 'Frame 1',
          x: 80,
          y: 80,
          width: 1440,
          height: 900,
          autoLayout: false,
          clipContent: true,
          layoutProps: {
            display: 'flex',
            direction: 'column',
            gap: 8,
            padding: 16,
            width: 1440,
            height: 900,
          },
          children: [],
        },
      ],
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

function cloneNodeWithNewIds(node: LayoutASTNode): LayoutASTNode {
  const cloned = JSON.parse(JSON.stringify(node)) as LayoutASTNode;
  const reassign = (n: LayoutASTNode) => {
    n.id = crypto.randomUUID();
    if (n.children) {
      n.children.forEach(reassign);
    }
  };
  reassign(cloned);
  return cloned;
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

function pruneUndefinedKeys<T extends object>(obj: T): T {
  const record = obj as Record<string, unknown>;
  Object.keys(record).forEach((key) => {
    if (record[key] === undefined) delete record[key];
  });
  return obj;
}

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
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  rotation?: number;
  autoLayout?: boolean;
  clipContent?: boolean;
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
  pendingInsertType: ASTNodeType | null;
  strokeColor: string;
  strokeWidth: number;
  clipboard: LayoutASTNode[];
  activeBreakpoint: Breakpoint | null;

  setActiveBreakpoint: (breakpoint: Breakpoint | null) => void;
  setResponsiveOverride: (
    nodeId: string,
    breakpoint: Breakpoint,
    patch: Partial<LayoutProps>
  ) => void;
  clearResponsiveOverride: (nodeId: string, breakpoint: Breakpoint) => void;
  setActiveTool: (tool: ToolMode) => void;
  setPendingInsertType: (type: ASTNodeType | null) => void;
  setStrokeColor: (color: string) => void;
  setStrokeWidth: (width: number) => void;

  addFreehandNode: (parentId: string, rawPoints: number[]) => string;
  eraseFreehandNode: (id: string) => void;

  selectNode: (id: string | null) => void;
  toggleNodeSelection: (id: string) => void;
  setSelection: (ids: string[]) => void;
  selectAll: () => void;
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

  // --- Insertion & Frame Operations ---
  insertNodeAt: (
    type: ASTNodeType,
    pos?: { x: number; y: number; width?: number; height?: number },
    targetParentId?: string
  ) => string;
  addFrame: (
    preset?: FramePreset,
    atPos?: { x: number; y: number; width?: number; height?: number },
    customName?: string
  ) => string;
  addNode: (parentId: string, input: AddNodeInput) => string;
  reparentChild: (
    childId: string,
    newParentId: string,
    localPos?: { x: number; y: number }
  ) => void;

  groupSelected: () => string | null;
  ungroupSelected: () => void;
  duplicateSelected: (offset?: { x: number; y: number }) => string[];
  copySelected: () => void;
  pasteSelected: (offset?: { x: number; y: number }) => string[];
  cutSelected: () => void;
  nudgeSelected: (dx: number, dy: number) => void;
  alignSelected: (
    alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom'
  ) => void;
  distributeSelected: (axis: 'horizontal' | 'vertical') => void;
  toggleLock: (id: string) => void;
  toggleVisibility: (id: string) => void;
  updateNodeTransform: (
    id: string,
    patch: {
      x?: number;
      y?: number;
      width?: number;
      height?: number;
      rotation?: number;
      autoLayout?: boolean;
      clipContent?: boolean;
    }
  ) => void;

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

  addDesignToken: (token: Omit<DesignToken, 'id'>) => string;
  updateDesignToken: (tokenId: string, patch: Partial<Omit<DesignToken, 'id'>>) => void;
  removeDesignToken: (tokenId: string) => void;

  extractAsComponent: (nodeId: string, name?: string) => ExtractAsComponentResult | null;
  addComponentInstance: (parentId: string, componentId: string, index?: number) => string | null;
  updateComponentDefinition: (componentId: string, patch: ComponentDefinitionPatch) => void;
  deleteComponentDefinition: (componentId: string) => void;
  detachComponentInstance: (instanceId: string) => string | null;
  overrideInstanceProp: (instanceId: string, propKey: string, value: unknown) => void;

  loadDocument: (doc: unknown) => LoadDocumentResult;
  resetDocument: (targetFramework?: FrameworkTarget) => void;
  renameLayout: (title: string) => void;
  setTargetFramework: (target: FrameworkTarget) => void;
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
      viewport: { zoom: 1, pan: { x: 80, y: 80 } },
      history: { past: [], future: [] },
      activeTool: 'select',
      pendingInsertType: null,
      strokeColor: DEFAULT_STROKE_COLOR,
      strokeWidth: DEFAULT_STROKE_WIDTH,
      clipboard: [],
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
            if (tool !== 'select') {
              state.pendingInsertType = null;
            }
          },
          false,
          'canvas/setActiveTool'
        ),

      setPendingInsertType: (type) =>
        set(
          (state) => {
            state.pendingInsertType = type;
            if (type !== null) {
              state.activeTool = 'select';
            }
          },
          false,
          'canvas/setPendingInsertType'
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
            if (simplified.length < 4) return;
            pushHistory(state);
            const width = state.strokeWidth;
            const tool: FreehandTool = 'pen';
            const extent = strokeExtent(simplified, width);
            const localPoints = toLocalPoints(simplified, extent.x, extent.y);
            newId = crypto.randomUUID();
            const node: LayoutASTNode = {
              id: newId,
              type: 'freehand',
              name: nextFreehandName(parent),
              layoutProps: { display: 'block', width: extent.width, height: extent.height },
              isOverlay: true,
              x: extent.x,
              y: extent.y,
              width: extent.width,
              height: extent.height,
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

      selectAll: () =>
        set(
          (state) => {
            const ids: string[] = [];
            const collect = (node: LayoutASTNode) => {
              if (node.id !== state.document.root.id) ids.push(node.id);
              node.children?.forEach(collect);
            };
            collect(state.document.root);
            state.selectedNodeIds = new Set(ids);
            state.selectedNodeId = ids[ids.length - 1] ?? null;
          },
          false,
          'canvas/selectAll'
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
            state.viewport = { zoom: 1, pan: { x: 80, y: 80 } };
          },
          false,
          'canvas/resetView'
        ),

      fitToContent: (contentWidth, contentHeight, viewportWidth, viewportHeight) =>
        set(
          (state) => {
            if (contentWidth <= 0 || contentHeight <= 0) return;
            const padding = 80;
            const scaleX = (viewportWidth - padding * 2) / contentWidth;
            const scaleY = (viewportHeight - padding * 2) / contentHeight;
            const zoom = clamp(Math.min(scaleX, scaleY), MIN_ZOOM, 2.0);
            const panX = (viewportWidth - contentWidth * zoom) / 2;
            const panY = (viewportHeight - contentHeight * zoom) / 2;
            state.viewport = { zoom, pan: { x: panX, y: panY } };
          },
          false,
          'canvas/fitToContent'
        ),

      insertNodeAt: (type, pos, targetParentId) => {
        let newId = '';
        set(
          (state) => {
            pushHistory(state);
            const root = state.document.root;
            const targetParent = targetParentId
              ? findNode(root, targetParentId)
              : null;
            const parent =
              targetParent && isContainerNode(targetParent)
                ? targetParent
                : root.children?.find(node => node.type === 'frame') ?? root;

            if (!parent.children) parent.children = [];

            const newNode = createDefaultNode(type, pos);
            newId = newNode.id;

            parent.children.push(newNode);
            touchUpdatedAt(state.document);
            state.selectedNodeId = newId;
            state.selectedNodeIds = new Set([newId]);
            state.pendingInsertType = null;
          },
          false,
          'canvas/insertNodeAt'
        );
        return newId;
      },

      addFrame: (preset = 'custom', atPos, customName) => {
        const config = FRAME_PRESETS[preset];
        const newId = crypto.randomUUID();
        set(
          (state) => {
            pushHistory(state);
            const root = state.document.root;
            if (!root.children) root.children = [];

            let spawnX = atPos?.x;
            let spawnY = atPos?.y;

            if (spawnX === undefined || spawnY === undefined) {
              const lastFrame = [...root.children]
                .reverse()
                .find((c) => c.type === 'frame');
              if (lastFrame) {
                spawnX = (lastFrame.x ?? 0) + (lastFrame.width ?? 800) + 80;
                spawnY = lastFrame.y ?? 80;
              } else {
                spawnX = 80;
                spawnY = 80;
              }
            }

            const width = atPos?.width && atPos.width >= 10 ? atPos.width : config.width;
            const height = atPos?.height && atPos.height >= 10 ? atPos.height : config.height;

            const frameNode: LayoutASTNode = {
              id: newId,
              type: 'frame',
              name: customName || config.name,
              x: Math.round(spawnX),
              y: Math.round(spawnY),
              width,
              height,
              autoLayout: false,
              clipContent: true,
              layoutProps: {
                display: 'flex',
                direction: 'column',
                gap: 8,
                padding: 16,
                width,
                height,
              },
              styleProps: {
                backgroundColor: '#ffffff',
                borderColor: '#cbd5e1',
                borderRadius: 0,
              },
              children: [],
            };

            root.children.push(frameNode);
            touchUpdatedAt(state.document);
            state.selectedNodeId = newId;
            state.selectedNodeIds = new Set([newId]);
            state.activeTool = 'select';
          },
          false,
          'canvas/addFrame'
        );
        return newId;
      },

      addNode: (parentId, input) => {
        let newId = '';
        set(
          (state) => {
            const parent = findNode(state.document.root, parentId);
            if (!parent) return;
            if ((LEAF_NODE_TYPES as ASTNodeType[]).includes(parent.type)) return;
            pushHistory(state);
            newId = crypto.randomUUID();

            const defaults = getDefaultDimensions(input.type);
            const width =
              input.width ??
              (typeof input.layoutProps.width === 'number'
                ? input.layoutProps.width
                : defaults.width);
            const height =
              input.height ??
              (typeof input.layoutProps.height === 'number'
                ? input.layoutProps.height
                : defaults.height);

            const node: LayoutASTNode = {
              id: newId,
              type: input.type,
              name: input.name,
              layoutProps: {
                ...input.layoutProps,
                width: input.layoutProps.width ?? width,
                height: input.layoutProps.height ?? height,
              },
              styleProps: input.styleProps,
              textContent: input.textContent,
              promptDirective: input.promptDirective,
              x: input.x ?? 40,
              y: input.y ?? 40,
              width,
              height,
              rotation: input.rotation,
              autoLayout: input.autoLayout,
              clipContent: input.clipContent,
            };
            if (!parent.children) parent.children = [];
            parent.children.push(node);
            touchUpdatedAt(state.document);
            state.selectedNodeId = newId;
            state.selectedNodeIds = new Set([newId]);
          },
          false,
          'canvas/addNode'
        );
        return newId;
      },

      reparentChild: (childId, newParentId, localPos) => {
        set(
          (draft) => {
            const root = draft.document.root;
            if (childId === root.id) return;
            const childNode = findNode(root, childId);
            const oldParent = findParent(root, childId);
            const newParent = findNode(root, newParentId);

            if (!childNode || !oldParent || !newParent || !oldParent.children) return;
            if (isDescendantOf(childNode, newParentId)) return;
            if (LEAF_NODE_TYPES.includes(newParent.type)) return;

            pushHistory(draft);

            // Remove from old parent
            const oldIdx = oldParent.children.findIndex((c) => c.id === childId);
            if (oldIdx === -1) {
              draft.history.past.pop();
              return;
            }
            const [moved] = oldParent.children.splice(oldIdx, 1);

            // Update position
            if (localPos) {
              moved.x = Math.round(localPos.x);
              moved.y = Math.round(localPos.y);
              if (moved.position) {
                moved.position.x = moved.x;
                moved.position.y = moved.y;
              }
            }

            // Insert into new parent
            if (!newParent.children) newParent.children = [];
            newParent.children.push(moved);

            touchUpdatedAt(draft.document);
          },
          false,
          'canvas/reparentChild'
        );
      },

      groupSelected: () => {
        const state = get();
        const selectedIds = Array.from(state.selectedNodeIds);
        if (selectedIds.length < 2) return null;

        const firstParent = findParent(state.document.root, selectedIds[0]);
        if (!firstParent || !firstParent.children) return null;

        const sameParent = selectedIds.every(
          (id) => findParent(state.document.root, id)?.id === firstParent.id
        );
        if (!sameParent) return null;

        const groupId = crypto.randomUUID();
        set(
          (draft) => {
            const parent = findParent(draft.document.root, selectedIds[0]);
            if (!parent?.children) return;
            pushHistory(draft);

            const nodesToGroup: LayoutASTNode[] = [];
            const remainingChildren: LayoutASTNode[] = [];
            let insertIndex = -1;

            parent.children.forEach((child, i) => {
              if (selectedIds.includes(child.id)) {
                if (insertIndex === -1) insertIndex = i;
                nodesToGroup.push(child);
              } else {
                remainingChildren.push(child);
              }
            });

            const groupNode: LayoutASTNode = {
              id: groupId,
              type: 'container',
              name: `Group`,
              layoutProps: {
                display: 'block',
                width: 'auto',
                height: 'auto',
              },
              children: nodesToGroup,
            };

            const targetIdx = insertIndex >= 0 ? insertIndex : remainingChildren.length;
            remainingChildren.splice(targetIdx, 0, groupNode);
            parent.children = remainingChildren;

            touchUpdatedAt(draft.document);
            draft.selectedNodeId = groupId;
            draft.selectedNodeIds = new Set([groupId]);
          },
          false,
          'canvas/groupSelected'
        );
        return groupId;
      },

      ungroupSelected: () => {
        set(
          (draft) => {
            const selectedIds = Array.from(draft.selectedNodeIds);
            const groupsToUngroup = selectedIds
              .map((id) => findNode(draft.document.root, id))
              .filter((n): n is LayoutASTNode => n !== null && n.type === 'container' && (n.children?.length ?? 0) > 0);

            if (groupsToUngroup.length === 0) return;
            pushHistory(draft);

            const newSelectionIds: string[] = [];

            groupsToUngroup.forEach((group) => {
              const parent = findParent(draft.document.root, group.id);
              if (!parent?.children) return;
              const groupIndex = parent.children.findIndex((c) => c.id === group.id);
              if (groupIndex === -1) return;

              const children = group.children ?? [];
              children.forEach((c) => newSelectionIds.push(c.id));
              parent.children.splice(groupIndex, 1, ...children);
            });

            touchUpdatedAt(draft.document);
            draft.selectedNodeIds = new Set(newSelectionIds);
            draft.selectedNodeId = newSelectionIds[newSelectionIds.length - 1] ?? null;
          },
          false,
          'canvas/ungroupSelected'
        );
      },

      duplicateSelected: (offset = { x: 20, y: 20 }) => {
        const state = get();
        const selectedIds = Array.from(state.selectedNodeIds);
        if (selectedIds.length === 0) return [];

        const newIds: string[] = [];
        set(
          (draft) => {
            pushHistory(draft);
            selectedIds.forEach((id) => {
              const node = findNode(draft.document.root, id);
              const parent = findParent(draft.document.root, id);
              if (!node || !parent?.children) return;

              const cloned = cloneNodeWithNewIds(node);
              cloned.name = `${node.name} Copy`;
              if (cloned.x !== undefined) cloned.x += offset.x;
              if (cloned.y !== undefined) cloned.y += offset.y;

              const idx = parent.children.findIndex((c) => c.id === id);
              parent.children.splice(idx + 1, 0, cloned);
              newIds.push(cloned.id);
            });

            touchUpdatedAt(draft.document);
            draft.selectedNodeIds = new Set(newIds);
            draft.selectedNodeId = newIds[newIds.length - 1] ?? null;
          },
          false,
          'canvas/duplicateSelected'
        );
        return newIds;
      },

      copySelected: () => {
        const state = get();
        const selectedNodes = Array.from(state.selectedNodeIds)
          .map((id) => findNode(state.document.root, id))
          .filter((n): n is LayoutASTNode => Boolean(n));

        set(
          (draft) => {
            draft.clipboard = selectedNodes.map(cloneNode);
          },
          false,
          'canvas/copySelected'
        );
      },

      pasteSelected: (offset = { x: 20, y: 20 }) => {
        const state = get();
        if (state.clipboard.length === 0) return [];

        const newIds: string[] = [];
        set(
          (draft) => {
            pushHistory(draft);
            const targetParent = draft.selectedNodeId
              ? findNode(draft.document.root, draft.selectedNodeId)
              : null;
            // A leaf gets a sibling. The first child of a template may itself be a leaf.
            const root = draft.document.root;
            const parent = targetParent
              ? isContainerNode(targetParent) ? targetParent : findParent(root, targetParent.id) ?? root
              : root.children?.find(node => node.type === 'frame') ?? root;

            if (!parent.children) parent.children = [];

            draft.clipboard.forEach((item) => {
              const cloned = cloneNodeWithNewIds(item);
              if (cloned.x !== undefined) cloned.x += offset.x;
              if (cloned.y !== undefined) cloned.y += offset.y;
              parent.children!.push(cloned);
              newIds.push(cloned.id);
            });

            touchUpdatedAt(draft.document);
            draft.selectedNodeIds = new Set(newIds);
            draft.selectedNodeId = newIds[newIds.length - 1] ?? null;
          },
          false,
          'canvas/pasteSelected'
        );
        return newIds;
      },

      cutSelected: () => {
        const state = get();
        state.copySelected();
        const ids = Array.from(state.selectedNodeIds);
        ids.forEach((id) => state.removeNode(id));
      },

      nudgeSelected: (dx, dy) => {
        set(
          (draft) => {
            const selectedIds = Array.from(draft.selectedNodeIds);
            if (selectedIds.length === 0) return;
            pushHistory(draft);

            selectedIds.forEach((id) => {
              const node = findNode(draft.document.root, id);
              if (!node) return;
              if (node.x !== undefined) {
                node.x += dx;
              } else if (node.position?.x !== undefined) {
                node.x = node.position.x + dx;
              }
              if (node.y !== undefined) {
                node.y += dy;
              } else if (node.position?.y !== undefined) {
                node.y = node.position.y + dy;
              }
              if (node.position) {
                if (node.x !== undefined) node.position.x = node.x;
                if (node.y !== undefined) node.position.y = node.y;
              }
            });

            touchUpdatedAt(draft.document);
          },
          false,
          'canvas/nudgeSelected'
        );
      },

      alignSelected: (alignment) => {
        set(
          (draft) => {
            const selectedIds = Array.from(draft.selectedNodeIds);
            if (selectedIds.length < 2) return;
            pushHistory(draft);

            // Compute selection bounding box
            let minX = Infinity;
            let minY = Infinity;
            let maxX = -Infinity;
            let maxY = -Infinity;

            const nodes: LayoutASTNode[] = [];
            selectedIds.forEach((id) => {
              const node = findNode(draft.document.root, id);
              if (!node || node.x === undefined || node.y === undefined) return;
              nodes.push(node);
              const w = node.width ?? 100;
              const h = node.height ?? 100;
              minX = Math.min(minX, node.x);
              minY = Math.min(minY, node.y);
              maxX = Math.max(maxX, node.x + w);
              maxY = Math.max(maxY, node.y + h);
            });

            nodes.forEach((node) => {
              const w = node.width ?? 100;
              const h = node.height ?? 100;
              switch (alignment) {
                case 'left':
                  node.x = minX;
                  break;
                case 'center':
                  node.x = minX + (maxX - minX - w) / 2;
                  break;
                case 'right':
                  node.x = maxX - w;
                  break;
                case 'top':
                  node.y = minY;
                  break;
                case 'middle':
                  node.y = minY + (maxY - minY - h) / 2;
                  break;
                case 'bottom':
                  node.y = maxY - h;
                  break;
              }
              if (node.position) {
                if (node.x !== undefined) node.position.x = node.x;
                if (node.y !== undefined) node.position.y = node.y;
              }
            });

            touchUpdatedAt(draft.document);
          },
          false,
          'canvas/alignSelected'
        );
      },

      distributeSelected: (direction) => {
        set(
          (draft) => {
            const selectedIds = Array.from(draft.selectedNodeIds);
            if (selectedIds.length < 3) return;
            pushHistory(draft);

            const nodes: LayoutASTNode[] = [];
            selectedIds.forEach((id) => {
              const node = findNode(draft.document.root, id);
              if (node && node.x !== undefined && node.y !== undefined) {
                nodes.push(node);
              }
            });

            if (direction === 'horizontal') {
              nodes.sort((a, b) => (a.x ?? 0) - (b.x ?? 0));
              const first = nodes[0];
              const last = nodes[nodes.length - 1];
              const totalWidth =
                (last.x ?? 0) - (first.x ?? 0) - nodes.slice(1, -1).reduce((acc, n) => acc + (n.width ?? 100), 0);
              const gap = totalWidth / (nodes.length - 1);
              let currentX = (first.x ?? 0) + (first.width ?? 100) + gap;

              for (let i = 1; i < nodes.length - 1; i++) {
                nodes[i].x = Math.round(currentX);
                if (nodes[i].position) nodes[i].position!.x = nodes[i].x ?? 0;
                currentX += (nodes[i].width ?? 100) + gap;
              }
            } else {
              nodes.sort((a, b) => (a.y ?? 0) - (b.y ?? 0));
              const first = nodes[0];
              const last = nodes[nodes.length - 1];
              const totalHeight =
                (last.y ?? 0) - (first.y ?? 0) - nodes.slice(1, -1).reduce((acc, n) => acc + (n.height ?? 100), 0);
              const gap = totalHeight / (nodes.length - 1);
              let currentY = (first.y ?? 0) + (first.height ?? 100) + gap;

              for (let i = 1; i < nodes.length - 1; i++) {
                nodes[i].y = Math.round(currentY);
                if (nodes[i].position) nodes[i].position!.y = nodes[i].y ?? 0;
                currentY += (nodes[i].height ?? 100) + gap;
              }
            }

            touchUpdatedAt(draft.document);
          },
          false,
          'canvas/distributeSelected'
        );
      },

      bringForward: (id: string) =>
        set(
          (state) => {
            const root = state.document.root;
            const parent = findParent(root, id);
            if (!parent || !parent.children) return;
            const idx = parent.children.findIndex((c) => c.id === id);
            if (idx < parent.children.length - 1) {
              pushHistory(state);
              const temp = parent.children[idx];
              parent.children[idx] = parent.children[idx + 1];
              parent.children[idx + 1] = temp;
              touchUpdatedAt(state.document);
            }
          },
          false,
          'canvas/bringForward'
        ),

      sendBackward: (id: string) =>
        set(
          (state) => {
            const root = state.document.root;
            const parent = findParent(root, id);
            if (!parent || !parent.children) return;
            const idx = parent.children.findIndex((c) => c.id === id);
            if (idx > 0) {
              pushHistory(state);
              const temp = parent.children[idx];
              parent.children[idx] = parent.children[idx - 1];
              parent.children[idx - 1] = temp;
              touchUpdatedAt(state.document);
            }
          },
          false,
          'canvas/sendBackward'
        ),

      bringToFront: (id: string) =>
        set(
          (state) => {
            const root = state.document.root;
            const parent = findParent(root, id);
            if (!parent || !parent.children) return;
            const idx = parent.children.findIndex((c) => c.id === id);
            if (idx !== -1 && idx < parent.children.length - 1) {
              pushHistory(state);
              const [node] = parent.children.splice(idx, 1);
              parent.children.push(node);
              touchUpdatedAt(state.document);
            }
          },
          false,
          'canvas/bringToFront'
        ),

      sendToBack: (id: string) =>
        set(
          (state) => {
            const root = state.document.root;
            const parent = findParent(root, id);
            if (!parent || !parent.children) return;
            const idx = parent.children.findIndex((c) => c.id === id);
            if (idx > 0) {
              pushHistory(state);
              const [node] = parent.children.splice(idx, 1);
              parent.children.unshift(node);
              touchUpdatedAt(state.document);
            }
          },
          false,
          'canvas/sendToBack'
        ),

      toggleLock: (id: string) =>
        set(
          (state) => {
            const node = findNode(state.document.root, id);
            if (!node) return;
            pushHistory(state);
            node.locked = !node.locked;
            touchUpdatedAt(state.document);
          },
          false,
          'canvas/toggleLock'
        ),

      toggleVisibility: (id: string) =>
        set(
          (state) => {
            const node = findNode(state.document.root, id);
            if (!node) return;
            pushHistory(state);
            node.hidden = !node.hidden;
            touchUpdatedAt(state.document);
          },
          false,
          'canvas/toggleVisibility'
        ),

      updateNodeTransform: (id, patch) =>
        set(
          (draft) => {
            const node = findNode(draft.document.root, id);
            if (!node) return;
            pushHistory(draft);

            if (patch.x !== undefined) {
              node.x = patch.x;
              if (node.position) node.position.x = patch.x;
            }
            if (patch.y !== undefined) {
              node.y = patch.y;
              if (node.position) node.position.y = patch.y;
            }
            if (patch.width !== undefined) {
              node.width = patch.width;
              node.layoutProps.width = patch.width;
              if (node.position) node.position.width = patch.width;
            }
            if (patch.height !== undefined) {
              node.height = patch.height;
              node.layoutProps.height = patch.height;
              if (node.position) node.position.height = patch.height;
            }
            if (patch.rotation !== undefined) node.rotation = patch.rotation;
            if (patch.autoLayout !== undefined) node.autoLayout = patch.autoLayout;
            if (patch.clipContent !== undefined) node.clipContent = patch.clipContent;

            touchUpdatedAt(draft.document);
          },
          false,
          'canvas/updateNodeTransform'
        ),

      updateNodeProps: (id, layoutProps) =>
        set(
          (state) => {
            const node = findNode(state.document.root, id);
            if (!node) return;
            pushHistory(state);
            const merged = { ...node.layoutProps, ...layoutProps };
            node.layoutProps = pruneUndefinedKeys(merged) as LayoutProps;
            if (layoutProps.width !== undefined && typeof layoutProps.width === 'number') {
              node.width = layoutProps.width;
            }
            if (layoutProps.height !== undefined && typeof layoutProps.height === 'number') {
              node.height = layoutProps.height;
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
            if (!trimmed) return;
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
            node.promptDirective = promptDirective?.trim() || undefined;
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
            if (!node?.styleProps) return;
            pushHistory(state);
            delete node.styleProps[key];
            if (Object.keys(node.styleProps).length === 0) node.styleProps = undefined;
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

      deleteComponentDefinition: (componentId) =>
        set(
          (draft) => {
            const index = draft.document.components.findIndex((c) => c.id === componentId);
            if (index === -1) return;
            pushHistory(draft);
            const [deletedDef] = draft.document.components.splice(index, 1);
            const detachAllInstances = (parent: LayoutASTNode) => {
              if (!parent.children) return;
              parent.children.forEach((child, i) => {
                if (child.type === 'component-instance' && child.instanceOf === componentId) {
                  const detached = cloneNodeWithNewIds(deletedDef.root);
                  detached.name = `${deletedDef.name} (Detached)`;
                  if (child.x !== undefined) detached.x = child.x;
                  if (child.y !== undefined) detached.y = child.y;
                  if (child.width !== undefined) detached.width = child.width;
                  if (child.height !== undefined) detached.height = child.height;
                  parent.children![i] = detached;
                } else {
                  detachAllInstances(child);
                }
              });
            };
            detachAllInstances(draft.document.root);
            touchUpdatedAt(draft.document);
          },
          false,
          'canvas/deleteComponentDefinition'
        ),

      detachComponentInstance: (instanceId) => {
        const state = get();
        const node = findNode(state.document.root, instanceId);
        const parent = findParent(state.document.root, instanceId);
        if (!node || node.type !== 'component-instance' || !node.instanceOf || !parent?.children) return null;
        const definition = state.document.components.find((c) => c.id === node.instanceOf);
        if (!definition) return null;
        const index = parent.children.findIndex((c) => c.id === instanceId);
        if (index === -1) return null;
        let newId = '';
        set(
          (draft) => {
            const draftParent = findParent(draft.document.root, instanceId);
            if (!draftParent?.children) return;
            const idx = draftParent.children.findIndex((c) => c.id === instanceId);
            if (idx === -1) return;
            pushHistory(draft);
            const detached = cloneNodeWithNewIds(definition.root);
            detached.name = `${definition.name} (Detached)`;
            if (node.x !== undefined) detached.x = node.x;
            if (node.y !== undefined) detached.y = node.y;
            if (node.width !== undefined) detached.width = node.width;
            if (node.height !== undefined) detached.height = node.height;
            newId = detached.id;
            draftParent.children[idx] = detached;
            touchUpdatedAt(draft.document);
            draft.selectedNodeId = newId;
            draft.selectedNodeIds = new Set([newId]);
          },
          false,
          'canvas/detachComponentInstance'
        );
        return newId;
      },

      addDesignToken: (token) => {
        const tokenId = crypto.randomUUID();
        set(
          (state) => {
            pushHistory(state);
            state.document.tokens.push({ id: tokenId, ...token });
            touchUpdatedAt(state.document);
          },
          false,
          'canvas/addDesignToken'
        );
        return tokenId;
      },

      updateDesignToken: (tokenId, patch) =>
        set(
          (state) => {
            const token = state.document.tokens.find((t) => t.id === tokenId);
            if (!token) return;
            pushHistory(state);
            Object.assign(token, patch);
            touchUpdatedAt(state.document);
          },
          false,
          'canvas/updateDesignToken'
        ),

      removeDesignToken: (tokenId) =>
        set(
          (state) => {
            const idx = state.document.tokens.findIndex((t) => t.id === tokenId);
            if (idx === -1) return;
            pushHistory(state);
            state.document.tokens.splice(idx, 1);
            touchUpdatedAt(state.document);
          },
          false,
          'canvas/removeDesignToken'
        ),

      loadDocument: (doc) => {
        const result = parseLayoutASTDocument(doc);
        if (!result.success) {
          set(
            (state) => {
              state.document = createEmptyDocument(
                state.document.metadata.targetFramework
              );
              state.selectedNodeId = null;
              state.selectedNodeIds = new Set();
              state.history = { past: [], future: [] };
            },
            false,
            'canvas/loadDocument_error'
          );
          const detail =
            'issues' in result
              ? result.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
              : result.structuralIssues.map((i) => `${i.path}: ${i.message}`).join('; ');
          return { success: false, error: `${result.error} ${detail}`.trim() };
        }
        set(
          (state) => {
            state.document = result.data;
            state.selectedNodeId = null;
            state.selectedNodeIds = new Set();
            state.history = { past: [], future: [] };
          },
          false,
          'canvas/loadDocument'
        );
        return { success: true };
      },

      resetDocument: (targetFramework) =>
        set(
          (state) => {
            state.document = createEmptyDocument(
              targetFramework ?? state.document.metadata.targetFramework
            );
            state.selectedNodeId = null;
            state.selectedNodeIds = new Set();
            state.history = { past: [], future: [] };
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

      setTargetFramework: (target) =>
        set(
          (state) => {
            if (state.document.metadata.targetFramework === target) return;
            pushHistory(state);
            state.document.metadata.targetFramework = target;
            touchUpdatedAt(state.document);
          },
          false,
          'canvas/setTargetFramework'
        ),

      undo: () =>
        set(
          (state) => {
            const previous = state.history.past.pop();
            if (!previous) return;
            state.history.future.unshift(snapshot(state.document));
            if (state.history.future.length > MAX_HISTORY) state.history.future.pop();
            state.document = previous;
            state.selectedNodeIds = new Set([...state.selectedNodeIds].filter(id => findNode(previous.root, id)));
            if (state.selectedNodeId && !state.selectedNodeIds.has(state.selectedNodeId)) state.selectedNodeId = null;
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
            state.selectedNodeIds = new Set([...state.selectedNodeIds].filter(id => findNode(next.root, id)));
            if (state.selectedNodeId && !state.selectedNodeIds.has(state.selectedNodeId)) state.selectedNodeId = null;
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