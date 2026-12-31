import { describe, expect, it } from 'vitest';
import {
  parseLayoutASTDocument,
  parseLayoutASTNode,
  validateASTStructure,
  findComponentCycles,
} from './ast';
import type { LayoutASTDocument, LayoutASTNode, ComponentDefinition } from '@/types/ast';

function createValidBaseDoc(): LayoutASTDocument {
  const now = new Date().toISOString();
  return {
    version: '1.0.0',
    metadata: {
      title: 'Valid Document',
      targetFramework: 'react-tailwind',
      createdAt: now,
      updatedAt: now,
    },
    tokens: [
      { id: 't1', category: 'color', key: 'primary', value: '#3b82f6' },
    ],
    components: [],
    root: {
      id: 'root-1',
      type: 'container',
      name: 'RootContainer',
      layoutProps: { display: 'flex', direction: 'column', gap: 12 },
      children: [
        {
          id: 'child-1',
          type: 'text',
          name: 'TitleText',
          layoutProps: { display: 'block' },
          textContent: 'Hello World',
        },
      ],
    },
  };
}

describe('parseLayoutASTDocument', () => {
  it('successfully parses a valid AST document', () => {
    const doc = createValidBaseDoc();
    const result = parseLayoutASTDocument(doc);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.metadata.title).toBe('Valid Document');
    }
  });

  it('rejects an invalid semver version string', () => {
    const doc = { ...createValidBaseDoc(), version: 'v1.0' };
    const result = parseLayoutASTDocument(doc);
    expect(result.success).toBe(false);
  });

  it('rejects document where updatedAt precedes createdAt', () => {
    const doc = createValidBaseDoc();
    doc.metadata.createdAt = '2026-02-01T00:00:00.000Z';
    doc.metadata.updatedAt = '2026-01-01T00:00:00.000Z';
    const result = parseLayoutASTDocument(doc);
    expect(result.success).toBe(false);
  });

  it('rejects duplicate component IDs', () => {
    const doc = createValidBaseDoc();
    const comp: ComponentDefinition = {
      id: 'comp-1',
      name: 'ButtonComp',
      exposedProps: [],
      root: {
        id: 'comp-root-1',
        type: 'button',
        name: 'Btn',
        layoutProps: { display: 'block' },
        textContent: 'Click me',
      },
    };
    doc.components = [comp, { ...comp }];
    const result = parseLayoutASTDocument(doc);
    expect(result.success).toBe(false);
  });

  it('rejects leaf node with children', () => {
    const invalidNode: LayoutASTNode = {
      id: 'text-with-children',
      type: 'text',
      name: 'BadText',
      layoutProps: { display: 'block' },
      textContent: 'Text',
      children: [
        {
          id: 'nested-child',
          type: 'text',
          name: 'Nested',
          layoutProps: { display: 'block' },
          textContent: 'Nested text',
        },
      ],
    };
    const res = parseLayoutASTNode(invalidNode);
    expect(res.success).toBe(false);
  });

  it('rejects duplicate node IDs across document', () => {
    const doc = createValidBaseDoc();
    doc.root.children = [
      {
        id: 'duplicate-id',
        type: 'text',
        name: 'T1',
        layoutProps: { display: 'block' },
        textContent: 'Text 1',
      },
      {
        id: 'duplicate-id',
        type: 'text',
        name: 'T2',
        layoutProps: { display: 'block' },
        textContent: 'Text 2',
      },
    ];
    const result = parseLayoutASTDocument(doc);
    expect(result.success).toBe(false);
    if (!result.success && 'structuralIssues' in result) {
      expect(result.structuralIssues.some((i) => i.message.includes('Duplicate node id'))).toBe(true);
    }
  });

  it('detects cyclic component definitions', () => {
    const compA: ComponentDefinition = {
      id: 'comp-a',
      name: 'CompA',
      exposedProps: [],
      root: {
        id: 'node-a',
        type: 'component-instance',
        name: 'InstB',
        instanceOf: 'comp-b',
        layoutProps: { display: 'block' },
      },
    };
    const compB: ComponentDefinition = {
      id: 'comp-b',
      name: 'CompB',
      exposedProps: [],
      root: {
        id: 'node-b',
        type: 'component-instance',
        name: 'InstA',
        instanceOf: 'comp-a',
        layoutProps: { display: 'block' },
      },
    };

    const issues = findComponentCycles([compA, compB]);
    expect(issues.length).toBeGreaterThan(0);
    expect(issues[0].message).toContain('Cyclic component reference detected');
  });

  it('enforces maximum AST nesting depth', () => {
    function nest(depth: number): LayoutASTNode {
      if (depth === 0) {
        return {
          id: `leaf-${depth}`,
          type: 'text',
          name: 'Leaf',
          layoutProps: { display: 'block' },
          textContent: 'Deepest',
        };
      }
      return {
        id: `level-${depth}`,
        type: 'container',
        name: `Level${depth}`,
        layoutProps: { display: 'flex', direction: 'column' },
        children: [nest(depth - 1)],
      };
    }

    const deepRoot = nest(70);
    const structResult = validateASTStructure(deepRoot);
    expect(structResult.valid).toBe(false);
    expect(structResult.issues.some((i) => i.message.includes('nesting depth'))).toBe(true);
  });
});

describe('Document compatibility', () => {
  it('normalizes an omitted v1 component registry without mutating the source', () => {
    const doc = createValidBaseDoc();
    const { components, ...input } = doc;
    expect(components).toEqual([]);
    const result = parseLayoutASTDocument(input);
    expect(result).toEqual({ success: true, data: doc });
    expect(input).not.toHaveProperty('components');
    if (result.success) expect(parseLayoutASTDocument(result.data)).toEqual(result);
  });

  it('rejects unsupported schema versions instead of rewriting them as v1', () => {
    expect(parseLayoutASTDocument({ ...createValidBaseDoc(), version: '2.0.0' }).success).toBe(false);
  });
});
