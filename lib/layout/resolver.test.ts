import { STARTER_TEMPLATES } from '@/lib/templates/starterTemplates';
import { describe, it, expect } from 'vitest';
import { resolveLayout } from './resolver';
import type { LayoutASTNode } from '@/types/ast';

function node(partial: Partial<LayoutASTNode> & Pick<LayoutASTNode, 'id' | 'type' | 'name' | 'layoutProps'>): LayoutASTNode {
  return { children: [], ...partial };
}

describe('resolveLayout', () => {
  it('anchors the root to the full viewport when width/height are full or auto', async () => {
    const root = node({
      id: 'root',
      type: 'container',
      name: 'Root',
      layoutProps: { display: 'flex', direction: 'column', width: 'full', height: 'full' },
    });
    const { positions } = await resolveLayout(root, { width: 1200, height: 800 });
    expect(positions.root).toEqual({ x: 0, y: 0, width: 1200, height: 800 });
  });

  it('lays out a row of flex children left-to-right with a gap', async () => {
    const root = node({
      id: 'root',
      type: 'container',
      name: 'Root',
      layoutProps: { display: 'flex', direction: 'row', gap: 10, width: 'full', height: 'full' },
      children: [
        node({ id: 'a', type: 'card', name: 'A', layoutProps: { display: 'flex', direction: 'column', width: 100, height: 100 } }),
        node({ id: 'b', type: 'card', name: 'B', layoutProps: { display: 'flex', direction: 'column', width: 100, height: 100 } }),
      ],
    });
    const { positions } = await resolveLayout(root, { width: 500, height: 300 });
    expect(positions.a.x).toBe(0);
    expect(positions.a.width).toBe(100);
    expect(positions.b.x).toBe(110); // 100 (a's width) + 10 gap
    expect(positions.b.width).toBe(100);
  });

  it('stacks flex-column children top-to-bottom', async () => {
    const root = node({
      id: 'root',
      type: 'container',
      name: 'Root',
      layoutProps: { display: 'flex', direction: 'column', gap: 5, width: 'full', height: 'full' },
      children: [
        node({ id: 'a', type: 'card', name: 'A', layoutProps: { display: 'flex', direction: 'column', width: 50, height: 40 } }),
        node({ id: 'b', type: 'card', name: 'B', layoutProps: { display: 'flex', direction: 'column', width: 50, height: 40 } }),
      ],
    });
    const { positions } = await resolveLayout(root, { width: 400, height: 400 });
    expect(positions.a.y).toBe(0);
    expect(positions.b.y).toBe(45); // 40 (a's height) + 5 gap
  });

  it('wraps grid children into rows honoring gridCols, gap, and padding', async () => {
    const root = node({
      id: 'root',
      type: 'grid',
      name: 'Root',
      layoutProps: { display: 'grid', gridCols: 3, gap: 10, padding: 20, width: 'full', height: 'full' },
      children: [0, 1, 2, 3].map((i) =>
        node({
          id: `cell-${i}`,
          type: 'card',
          name: `Cell ${i}`,
          layoutProps: { display: 'flex', direction: 'column', height: 50 },
        })
      ),
    });
    const { positions } = await resolveLayout(root, { width: 620, height: 400 });
    // (620 - 40 padding - 20 gap*2) / 3 cols = 186.666...
    expect(positions['cell-0'].x).toBeCloseTo(20);
    expect(positions['cell-1'].x).toBeCloseTo(216.67, 1);
    expect(positions['cell-2'].x).toBeCloseTo(413.33, 1);
    // 4th cell wraps to row 2, back to column 0
    expect(positions['cell-3'].x).toBeCloseTo(20);
    expect(positions['cell-3'].y).toBeCloseTo(80); // 20 padding + 50 height + 10 gap
  });

  it('recurses into nested containers so grandchildren get positions too', async () => {
    const root = node({
      id: 'root',
      type: 'container',
      name: 'Root',
      layoutProps: { display: 'flex', direction: 'column', width: 'full', height: 'full' },
      children: [
        node({
          id: 'nested',
          type: 'flex',
          name: 'Nested',
          layoutProps: { display: 'flex', direction: 'row', width: 300, height: 100 },
          children: [
            node({ id: 'leaf', type: 'text', name: 'Leaf', layoutProps: { display: 'block', width: 50, height: 20 }, textContent: 'hi' }),
          ],
        }),
      ],
    });
    const { positions } = await resolveLayout(root, { width: 800, height: 600 });
    expect(positions.nested).toBeDefined();
    expect(positions.leaf).toBeDefined();
    // leaf's absolute x/y should be offset by nested's own resolved position
    expect(positions.leaf.x).toBeGreaterThanOrEqual(positions.nested.x);
    expect(positions.leaf.y).toBeGreaterThanOrEqual(positions.nested.y);
  });

  it('leaves freehand overlay children out of flow and passes their position through unchanged', async () => {
    const overlay = node({
      id: 'ink',
      type: 'freehand',
      name: 'Ink',
      layoutProps: { display: 'block' },
      isOverlay: true,
      strokeData: [{ points: [0, 0, 10, 10], color: '#ff0000', strokeWidth: 2, tool: 'pen' }],
      position: { x: 42, y: 7, width: 10, height: 10 },
    });
    const root = node({
      id: 'root',
      type: 'container',
      name: 'Root',
      layoutProps: { display: 'flex', direction: 'column', width: 'full', height: 'full' },
      children: [
        overlay,
        node({ id: 'a', type: 'card', name: 'A', layoutProps: { display: 'flex', direction: 'column', width: 100, height: 100 } }),
      ],
    });
    const { positions } = await resolveLayout(root, { width: 500, height: 300 });
    expect(positions.ink).toEqual({ x: 42, y: 7, width: 10, height: 10 });
    // The overlay must not have consumed flex flow space from sibling 'a'.
    expect(positions.a.x).toBe(0);
  });

  it('positions top-level frames side-by-side at their world coordinates', async () => {
    const frame1 = node({
      id: 'frame-desktop',
      type: 'frame',
      name: 'Desktop',
      x: 80,
      y: 80,
      width: 1440,
      height: 900,
      autoLayout: true,
      layoutProps: { display: 'flex', direction: 'column', width: 1440, height: 900 },
      children: [
        node({ id: 'btn', type: 'button', name: 'Btn', layoutProps: { display: 'block', width: 120, height: 40 }, textContent: 'Click' }),
      ],
    });
    const frame2 = node({
      id: 'frame-mobile',
      type: 'frame',
      name: 'Mobile',
      x: 1600,
      y: 80,
      width: 390,
      height: 844,
      autoLayout: true,
      layoutProps: { display: 'flex', direction: 'column', width: 390, height: 844 },
    });

    const root = node({
      id: 'root',
      type: 'container',
      name: 'Canvas Root',
      layoutProps: { display: 'block', width: 'auto', height: 'auto' },
      children: [frame1, frame2],
    });

    const { positions } = await resolveLayout(root, { width: 2500, height: 1200 });
    expect(positions['frame-desktop']).toEqual({ x: 80, y: 80, width: 1440, height: 900 });
    expect(positions['frame-mobile']).toEqual({ x: 1600, y: 80, width: 390, height: 844 });
    expect(positions.btn.x).toBe(80);
    expect(positions.btn.y).toBe(80);
  });

  it('resolves freeform children using their explicit x, y relative to parent frame', async () => {
    const frame = node({
      id: 'freeform-frame',
      type: 'frame',
      name: 'Freeform Frame',
      x: 100,
      y: 100,
      width: 800,
      height: 600,
      autoLayout: false,
      layoutProps: { display: 'block', width: 800, height: 600 },
      children: [
        node({ id: 'shape1', type: 'rectangle', name: 'Rect', x: 20, y: 30, width: 100, height: 50, layoutProps: { display: 'block', width: 100, height: 50 } }),
        node({ id: 'shape2', type: 'ellipse', name: 'Circle', x: 200, y: 150, width: 80, height: 80, layoutProps: { display: 'block', width: 80, height: 80 } }),
      ],
    });

    const root = node({
      id: 'root',
      type: 'container',
      name: 'Root',
      layoutProps: { display: 'block', width: 'auto', height: 'auto' },
      children: [frame],
    });

    const { positions } = await resolveLayout(root, { width: 1200, height: 800 });
    expect(positions.shape1).toEqual({ x: 120, y: 130, width: 100, height: 50 });
    expect(positions.shape2).toEqual({ x: 300, y: 250, width: 80, height: 80 });
  });

  it('correctly computes grid row Y offsets when row 1 has mixed-height children', async () => {
    const root = node({
      id: 'root',
      type: 'grid',
      name: 'Grid',
      layoutProps: { display: 'grid', gridCols: 2, gap: 10, padding: 0, width: 'full', height: 'full' },
      children: [
        // Row 1: Cell 0 is 80px high, Cell 1 is 120px high -> Max row 1 height = 120px
        node({ id: 'c0', type: 'card', name: 'C0', layoutProps: { display: 'block', height: 80 } }),
        node({ id: 'c1', type: 'card', name: 'C1', layoutProps: { display: 'block', height: 120 } }),
        // Row 2: Cell 2 should start at 120 (max height of row 1) + 10 (gap) = 130px
        node({ id: 'c2', type: 'card', name: 'C2', layoutProps: { display: 'block', height: 60 } }),
      ],
    });

    const { positions } = await resolveLayout(root, { width: 400, height: 400 });
    expect(positions.c0.y).toBe(0);
    expect(positions.c1.y).toBe(0);
    expect(positions.c2.y).toBe(130);
  });
});
it('allocates visible space to automatic text, its parent and the next row', async () => {
  const doc = STARTER_TEMPLATES.find(t => t.id === 'saas-hero')!.createDocument();
  const [nav, hero] = doc.root.children!;
  const [headline, subtitle, actions] = hero.children!;
  const { positions: box } = await resolveLayout(doc.root, { width: 760, height: 600 });
  expect(box[nav.children![0].id].width).toBeGreaterThan(60);
  expect(box[headline.id].height).toBeGreaterThanOrEqual(32);
  expect(box[headline.id].width).toBeGreaterThan(120);
  expect(box[hero.id].height).toBeGreaterThan(100);
  expect(box[actions.id].width).toBeGreaterThanOrEqual(260);
  expect(box[actions.id].y).toBeGreaterThan(box[subtitle.id].y + box[subtitle.id].height);
});
