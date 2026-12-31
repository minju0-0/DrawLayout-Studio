import { describe, it, expect, beforeEach } from 'vitest';
import {
  computeASTHash,
  getCachedCompilation,
  setCachedCompilation,
  clearCompileCache,
  compileCacheSize,
} from './cache';
import type { LayoutASTDocument } from '@/types/ast';
import type { CompilerLLMOutput } from './prompts';

function doc(overrides: Partial<LayoutASTDocument> = {}): LayoutASTDocument {
  return {
    version: '1.0.0',
    metadata: {
      title: 'Test Layout',
      targetFramework: 'react-tailwind',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    tokens: [],
    components: [],
    root: {
      id: 'root',
      type: 'container',
      name: 'Root',
      layoutProps: { display: 'flex', direction: 'column' },
      children: [],
    },
    ...overrides,
  };
}

const sampleOutput: CompilerLLMOutput = {
  entryFile: 'components/generated/Layout.tsx',
  files: [{ path: 'components/generated/Layout.tsx', content: 'export default function Layout() { return null; }' }],
};

describe('computeASTHash', () => {
  it('invalidates HTML when the document title changes', () => {
    const renamed = doc();
    renamed.metadata.title = 'Second layout';
    expect(computeASTHash(renamed, 'html-css')).not.toBe(computeASTHash(doc(), 'html-css'));
  });

  it('is stable across repeated calls on an identical document', () => {
    const a = computeASTHash(doc(), 'react-tailwind');
    const b = computeASTHash(doc(), 'react-tailwind');
    expect(a).toBe(b);
  });

  it('is independent of metadata timestamps, since those change on every autosave', () => {
    const a = computeASTHash(doc({ metadata: { title: 'X', targetFramework: 'react-tailwind', createdAt: 't1', updatedAt: 't1' } }), 'react-tailwind');
    const b = computeASTHash(doc({ metadata: { title: 'X', targetFramework: 'react-tailwind', createdAt: 't2', updatedAt: 't999' } }), 'react-tailwind');
    expect(a).toBe(b);
  });

  it('is independent of object key insertion order', () => {
    const rootA = { id: 'root', type: 'container' as const, name: 'Root', layoutProps: { display: 'flex' as const, direction: 'column' as const }, children: [] };
    const rootB = { layoutProps: { direction: 'column' as const, display: 'flex' as const }, children: [], name: 'Root', type: 'container' as const, id: 'root' };
    const a = computeASTHash(doc({ root: rootA }), 'react-tailwind');
    const b = computeASTHash(doc({ root: rootB }), 'react-tailwind');
    expect(a).toBe(b);
  });

  it('changes when structural content changes', () => {
    const a = computeASTHash(doc(), 'react-tailwind');
    const b = computeASTHash(doc({ root: { ...doc().root, name: 'Different' } }), 'react-tailwind');
    expect(a).not.toBe(b);
  });

  it('changes when the target framework changes, even with an identical document', () => {
    const a = computeASTHash(doc(), 'react-tailwind');
    const b = computeASTHash(doc(), 'vue-sfc');
    expect(a).not.toBe(b);
  });

  it('changes when tokens or components differ', () => {
    const a = computeASTHash(doc(), 'react-tailwind');
    const b = computeASTHash(
      doc({ tokens: [{ id: 't1', category: 'color', key: 'primary', value: '#000' }] }),
      'react-tailwind'
    );
    expect(a).not.toBe(b);
  });
});

describe('compile cache store', () => {
  beforeEach(() => {
    clearCompileCache();
  });

  it('returns undefined for a hash that was never set', () => {
    expect(getCachedCompilation('nonexistent')).toBeUndefined();
  });

  it('round-trips a stored compilation result', () => {
    const hash = computeASTHash(doc(), 'react-tailwind');
    setCachedCompilation(hash, sampleOutput, 'llm');
    const entry = getCachedCompilation(hash);
    expect(entry).toBeDefined();
    expect(entry?.source).toBe('llm');
    expect(entry?.output).toEqual(sampleOutput);
  });

  it('tracks cache size and clears fully', () => {
    setCachedCompilation('hash-a', sampleOutput, 'llm');
    setCachedCompilation('hash-b', sampleOutput, 'fallback');
    expect(compileCacheSize()).toBe(2);
    clearCompileCache();
    expect(compileCacheSize()).toBe(0);
  });

  it('a fallback-sourced entry is retrievable with its original source label', () => {
    const hash = computeASTHash(doc(), 'flutter');
    setCachedCompilation(hash, sampleOutput, 'fallback');
    expect(getCachedCompilation(hash)?.source).toBe('fallback');
  });
});