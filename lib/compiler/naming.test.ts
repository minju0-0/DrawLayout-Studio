import { describe, it, expect } from 'vitest';
import {
  toPascalCase,
  toKebabCase,
  nameForNode,
  buildNodePath,
  createNameAllocator,
} from './naming';
import type { LayoutASTNode } from '@/types/ast';

function node(overrides: Partial<LayoutASTNode> & Pick<LayoutASTNode, 'id' | 'type' | 'name'>): LayoutASTNode {
  return { layoutProps: { display: 'flex' }, ...overrides };
}

describe('toPascalCase', () => {
  it('converts space/kebab/snake input to PascalCase', () => {
    expect(toPascalCase('header card')).toBe('HeaderCard');
    expect(toPascalCase('header-card')).toBe('HeaderCard');
    expect(toPascalCase('header_card')).toBe('HeaderCard');
  });

  it('falls back to "Node" for input with no alphanumeric characters', () => {
    expect(toPascalCase('')).toBe('Node');
    expect(toPascalCase('###')).toBe('Node');
  });
});

describe('toKebabCase', () => {
  it('converts PascalCase/spaced input to kebab-case', () => {
    expect(toKebabCase('HeaderCard')).toBe('header-card');
    expect(toKebabCase('header card')).toBe('header-card');
  });

  it('falls back to "node" for input with no alphanumeric characters', () => {
    expect(toKebabCase('')).toBe('node');
    expect(toKebabCase('###')).toBe('node');
  });
});

describe('nameForNode', () => {
  it('is a pure function of id + name — identical inputs always produce identical output', () => {
    const a = nameForNode({ id: 'card-1', name: 'Card' });
    const b = nameForNode({ id: 'card-1', name: 'Card' });
    expect(a).toEqual(b);
  });

  it('gives nodes with the same name but different ids the same baseName but different componentName/fileSlug', () => {
    const a = nameForNode({ id: 'card-1', name: 'Card' });
    const b = nameForNode({ id: 'card-2', name: 'Card' });
    expect(a.baseName).toBe(b.baseName);
    expect(a.componentName).not.toBe(b.componentName);
    expect(a.fileSlug).not.toBe(b.fileSlug);
  });

  it('produces a componentName that starts with the PascalCase baseName', () => {
    const { baseName, componentName } = nameForNode({ id: 'x', name: 'primary button' });
    expect(baseName).toBe('PrimaryButton');
    expect(componentName.startsWith(baseName)).toBe(true);
    expect(componentName.length).toBeGreaterThan(baseName.length);
  });
});

describe('buildNodePath', () => {
  const root = node({
    id: 'root',
    type: 'container',
    name: 'Root',
    children: [
      node({ id: 'a', type: 'card', name: 'A' }),
      node({
        id: 'b',
        type: 'flex',
        name: 'B',
        children: [node({ id: 'b-child', type: 'text', name: 'BChild' })],
      }),
    ],
  });

  it('returns [] for the root node itself', () => {
    expect(buildNodePath(root, 'root')).toEqual([]);
  });

  it('returns the parent-index chain for a nested node', () => {
    expect(buildNodePath(root, 'a')).toEqual([0]);
    expect(buildNodePath(root, 'b')).toEqual([1]);
    expect(buildNodePath(root, 'b-child')).toEqual([1, 0]);
  });

  it('returns null for an id that does not exist in the tree', () => {
    expect(buildNodePath(root, 'nonexistent')).toBeNull();
  });
});

describe('createNameAllocator', () => {
  it('returns the same componentName on repeated calls for the same node id', () => {
    const allocate = createNameAllocator();
    const first = allocate({ id: 'card-1', name: 'Card' });
    const second = allocate({ id: 'card-1', name: 'Card' });
    expect(first).toBe(second);
  });

  it('gives different node ids with the same base name distinct, collision-free names', () => {
    const allocate = createNameAllocator();
    const a = allocate({ id: 'card-1', name: 'Card' });
    const b = allocate({ id: 'card-2', name: 'Card' });
    expect(a).not.toBe(b);
  });

  it('is order-independent: a node’s assigned name does not depend on when it is allocated relative to others', () => {
    const nodeA = { id: 'card-1', name: 'Card' };
    const nodeB = { id: 'card-2', name: 'Card' };
    const nodeC = { id: 'card-3', name: 'Card' };

    const allocateForward = createNameAllocator();
    const forwardA = allocateForward(nodeA);

    // Simulate an unrelated node being inserted earlier in traversal on a later compile —
    // this is exactly the scenario the old counter-based allocator got wrong.
    const allocateWithInsertion = createNameAllocator();
    allocateWithInsertion(nodeC);
    allocateWithInsertion(nodeB);
    const afterInsertionA = allocateWithInsertion(nodeA);

    expect(afterInsertionA).toBe(forwardA);
  });

  it('allocating the same node id twice through different allocator instances is still consistent, since naming derives from nameForNode, not allocator-local state', () => {
    const allocator1 = createNameAllocator();
    const allocator2 = createNameAllocator();
    expect(allocator1({ id: 'shared', name: 'Shared' })).toBe(
      allocator2({ id: 'shared', name: 'Shared' })
    );
  });
});