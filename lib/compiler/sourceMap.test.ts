import { describe, it, expect } from 'vitest';
import { resolveNodeLineRangesAndStripMarkers } from './sourceMap';

describe('resolveNodeLineRangesAndStripMarkers', () => {
  it('resolves a real line range from a single paired start/end marker and strips both marker lines', () => {
    const input = [
      'header',
      '@dl-node:abc123',
      'content line 1',
      'content line 2',
      '@dl-node-end:abc123',
      'footer line',
    ].join('\n');

    const { content, nodeLineRanges } = resolveNodeLineRangesAndStripMarkers(input);

    expect(content).toBe(
      ['header', 'content line 1', 'content line 2', 'footer line'].join('\n')
    );
    expect(nodeLineRanges).toEqual([{ nodeId: 'abc123', startLine: 2, endLine: 3 }]);
  });

  it('drops an unmatched start marker (no corresponding end) rather than throwing, and still strips the marker line', () => {
    const input = ['@dl-node:xyz', 'content'].join('\n');

    const { content, nodeLineRanges } = resolveNodeLineRangesAndStripMarkers(input);

    expect(content).toBe('content');
    expect(nodeLineRanges).toEqual([]);
  });

  it('degrades without throwing when a start and end marker collide on the same raw line', () => {
    const input = ['before', '@dl-node:a @dl-node-end:a', 'after'].join('\n');

    const { content, nodeLineRanges } = resolveNodeLineRangesAndStripMarkers(input);

    // The start-marker match short-circuits the line before the end pattern is
    // ever checked against it, so the end marker for `a` is never registered.
    // The malformed line is still recognized as a marker line and stripped,
    // but no range is produced for the node.
    expect(content).toBe(['before', 'after'].join('\n'));
    expect(nodeLineRanges).toEqual([]);
  });

  it('resolves independent ranges for multiple sequential nodes in one file', () => {
    const input = [
      'header',
      '@dl-node:n1',
      'n1 content',
      '@dl-node-end:n1',
      '@dl-node:n2',
      'n2 content a',
      'n2 content b',
      '@dl-node-end:n2',
      'footer',
    ].join('\n');

    const { content, nodeLineRanges } = resolveNodeLineRangesAndStripMarkers(input);

    expect(content).toBe(
      ['header', 'n1 content', 'n2 content a', 'n2 content b', 'footer'].join('\n')
    );
    expect(nodeLineRanges).toEqual([
      { nodeId: 'n1', startLine: 2, endLine: 2 },
      { nodeId: 'n2', startLine: 3, endLine: 4 },
    ]);
  });

  it('returns content unchanged with an empty range list for a file with no markers at all', () => {
    const input = [
      ':root {',
      '  --color-primary: #000;',
      '}',
    ].join('\n');

    const { content, nodeLineRanges } = resolveNodeLineRangesAndStripMarkers(input);

    expect(content).toBe(input);
    expect(nodeLineRanges).toEqual([]);
  });

  it('handles an empty string input without throwing', () => {
    const { content, nodeLineRanges } = resolveNodeLineRangesAndStripMarkers('');

    expect(content).toBe('');
    expect(nodeLineRanges).toEqual([]);
  });
});