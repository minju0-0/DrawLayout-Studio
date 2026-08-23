import { describe, it, expect, beforeEach } from 'vitest';
import { useCanvasStore } from './useCanvasStore';

describe('store/useCanvasStore', () => {
  beforeEach(() => {
    useCanvasStore.getState().resetDocument();
  });

  it('initializes with default canvas and Frame', () => {
    const state = useCanvasStore.getState();
    expect(state.document.root.children).toBeDefined();
    expect(state.document.root.children?.length).toBe(1);
    expect(state.document.root.children?.[0].type).toBe('frame');
  });

  it('resets to empty document when loadDocument fails validation', () => {
    // Modify current document to prove it gets cleared
    useCanvasStore.getState().renameLayout('Dirty Layout');
    expect(useCanvasStore.getState().document.metadata.title).toBe('Dirty Layout');

    // Attempt to load invalid document
    const res = useCanvasStore.getState().loadDocument({ invalid: 'document' });
    expect(res.success).toBe(false);

    // Document should be reset to default/empty
    const state = useCanvasStore.getState();
    expect(state.document.metadata.title).toBe('Untitled Layout');
  });

  it('inserts components with sensible default dimensions', () => {
    const buttonId = useCanvasStore.getState().insertNodeAt('button', { x: 100, y: 100 });
    const textId = useCanvasStore.getState().insertNodeAt('text', { x: 100, y: 200 });
    const cardId = useCanvasStore.getState().insertNodeAt('card', { x: 100, y: 300 });

    const state = useCanvasStore.getState();
    const btn = state.document.root.children?.[0].children?.find((c) => c.id === buttonId);
    const txt = state.document.root.children?.[0].children?.find((c) => c.id === textId);
    const crd = state.document.root.children?.[0].children?.find((c) => c.id === cardId);

    expect(btn?.width).toBe(120);
    expect(btn?.height).toBe(40);
    expect(txt?.width).toBe(150);
    expect(txt?.height).toBe(30);
    expect(crd?.width).toBe(300);
    expect(crd?.height).toBe(180);
  });

  it('re-parents a component into a frame with local coordinates', () => {
    const frame = useCanvasStore.getState().document.root.children![0];
    const buttonId = useCanvasStore.getState().insertNodeAt('button', { x: 200, y: 200 }, useCanvasStore.getState().document.root.id);

    // Reparent button into frame
    useCanvasStore.getState().reparentChild(buttonId, frame.id, { x: 40, y: 40 });

    const state = useCanvasStore.getState();
    const btnInFrame = state.document.root.children?.[0].children?.find((c) => c.id === buttonId);
    expect(btnInFrame).toBeDefined();
    expect(btnInFrame?.x).toBe(40);
    expect(btnInFrame?.y).toBe(40);
  });

  it('re-parents a component out of a frame onto canvas root', () => {
    const frame = useCanvasStore.getState().document.root.children![0];
    const buttonId = useCanvasStore.getState().insertNodeAt('button', { x: 50, y: 50 }, frame.id);

    // Reparent button out of frame onto canvas root
    useCanvasStore.getState().reparentChild(buttonId, useCanvasStore.getState().document.root.id, { x: 400, y: 400 });

    const state = useCanvasStore.getState();
    const btnOnRoot = state.document.root.children?.find((c) => c.id === buttonId);
    expect(btnOnRoot).toBeDefined();
    expect(btnOnRoot?.x).toBe(400);
    expect(btnOnRoot?.y).toBe(400);
  });

  it('groups and ungroups selected elements', () => {
    const frame = useCanvasStore.getState().document.root.children![0];
    const btn1 = useCanvasStore.getState().insertNodeAt('button', { x: 10, y: 10 }, frame.id);
    const btn2 = useCanvasStore.getState().insertNodeAt('button', { x: 50, y: 50 }, frame.id);

    useCanvasStore.getState().setSelection([btn1, btn2]);
    const groupId = useCanvasStore.getState().groupSelected();
    expect(groupId).toBeDefined();

    const state = useCanvasStore.getState();
    const groupNode = state.document.root.children?.[0].children?.find((c) => c.id === groupId);
    expect(groupNode).toBeDefined();
    expect(groupNode?.children?.length).toBe(2);

    // Ungroup
    useCanvasStore.getState().ungroupSelected();
    const stateAfterUngroup = useCanvasStore.getState();
    expect(stateAfterUngroup.document.root.children?.[0].children?.some((c) => c.id === groupId)).toBe(false);
    expect(stateAfterUngroup.selectedNodeIds.size).toBe(2);
  });

  it('duplicates selected nodes with offset', () => {
    const frame = useCanvasStore.getState().document.root.children![0];
    const btn = useCanvasStore.getState().insertNodeAt('button', { x: 20, y: 30 }, frame.id);
    useCanvasStore.getState().setSelection([btn]);

    const dupIds = useCanvasStore.getState().duplicateSelected({ x: 20, y: 20 });
    expect(dupIds.length).toBe(1);

    const state = useCanvasStore.getState();
    const dupNode = state.document.root.children?.[0].children?.find((c) => c.id === dupIds[0]);
    expect(dupNode).toBeDefined();
    expect(dupNode?.x).toBe(40);
    expect(dupNode?.y).toBe(50);
  });

  it('nudges selected nodes', () => {
    const frame = useCanvasStore.getState().document.root.children![0];
    const btn = useCanvasStore.getState().insertNodeAt('button', { x: 50, y: 50 }, frame.id);
    useCanvasStore.getState().setSelection([btn]);

    useCanvasStore.getState().nudgeSelected(10, -5);
    const state = useCanvasStore.getState();
    const updated = state.document.root.children?.[0].children?.find((c) => c.id === btn);
    expect(updated?.x).toBe(60);
    expect(updated?.y).toBe(45);
  });

  it('toggles lock and visibility', () => {
    const frame = useCanvasStore.getState().document.root.children![0];
    useCanvasStore.getState().toggleLock(frame.id);
    expect(useCanvasStore.getState().document.root.children![0].locked).toBe(true);

    useCanvasStore.getState().toggleVisibility(frame.id);
    expect(useCanvasStore.getState().document.root.children![0].hidden).toBe(true);
  });

  it('extracts a node as a reusable component, instantiates it, and detaches it', () => {
    const frame = useCanvasStore.getState().document.root.children![0];
    const btnId = useCanvasStore.getState().insertNodeAt('button', { x: 50, y: 50 }, frame.id);

    // 1. Extract as component
    const res = useCanvasStore.getState().extractAsComponent(btnId, 'Custom Button');
    expect(res).toBeDefined();
    expect(res?.componentId).toBeDefined();
    expect(res?.instanceId).toBeDefined();

    const state = useCanvasStore.getState();
    expect(state.document.components.length).toBe(1);
    expect(state.document.components[0].name).toBe('Custom Button');

    // Replaced with instance
    const instanceNode = state.document.root.children?.[0].children?.find((c) => c.id === res!.instanceId);
    expect(instanceNode?.type).toBe('component-instance');
    expect(instanceNode?.instanceOf).toBe(res!.componentId);

    // 2. Add another instance
    const secondInstanceId = useCanvasStore.getState().addComponentInstance(frame.id, res!.componentId);
    expect(secondInstanceId).toBeDefined();
    expect(useCanvasStore.getState().document.root.children?.[0].children?.length).toBe(2);

    // 3. Detach second instance
    const detachedId = useCanvasStore.getState().detachComponentInstance(secondInstanceId!);
    expect(detachedId).toBeDefined();
    const detachedNode = useCanvasStore.getState().document.root.children?.[0].children?.find((c) => c.id === detachedId);
    expect(detachedNode?.type).toBe('button');
    expect(detachedNode?.name).toContain('(Detached)');

    // 4. Delete component definition
    useCanvasStore.getState().deleteComponentDefinition(res!.componentId);
    expect(useCanvasStore.getState().document.components.length).toBe(0);
  });

  it('updates metadata targetFramework and title', () => {
    useCanvasStore.getState().renameLayout('My Custom Blueprint');
    expect(useCanvasStore.getState().document.metadata.title).toBe('My Custom Blueprint');

    useCanvasStore.getState().setTargetFramework('react-css-modules');
    expect(useCanvasStore.getState().document.metadata.targetFramework).toBe('react-css-modules');

    useCanvasStore.getState().setTargetFramework('vue-sfc');
    expect(useCanvasStore.getState().document.metadata.targetFramework).toBe('vue-sfc');
  });

  it('clears undo/redo history when loading a new document so old canvases never leak into undo stack', () => {
    // 1. Work on Document 1 and create history
    useCanvasStore.getState().renameLayout('Document 1');
    useCanvasStore.getState().insertNodeAt('button', { x: 10, y: 10 });
    expect(useCanvasStore.getState().canUndo()).toBe(true);

    // 2. Load Document 2
    const doc2 = useCanvasStore.getState().document;
    const cleanDoc2 = JSON.parse(JSON.stringify(doc2));
    cleanDoc2.metadata.title = 'Document 2';
    cleanDoc2.root.children = [];

    const res = useCanvasStore.getState().loadDocument(cleanDoc2);
    expect(res.success).toBe(true);

    // Undo history must be empty now
    expect(useCanvasStore.getState().canUndo()).toBe(false);
    expect(useCanvasStore.getState().document.metadata.title).toBe('Document 2');

    // Calling undo must be a no-op and NOT restore Document 1
    useCanvasStore.getState().undo();
    expect(useCanvasStore.getState().document.metadata.title).toBe('Document 2');
  });
});
