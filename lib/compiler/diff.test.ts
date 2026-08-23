import { describe, it, expect } from 'vitest';
import { diffLines, diffCompiledFiles } from './diff';

describe('diffLines', () => {
  it('reports all lines unchanged when content is identical', () => {
    const result = diffLines('a\nb\nc', 'a\nb\nc');
    expect(result).toEqual([
      { type: 'unchanged', content: 'a', oldLineNumber: 1, newLineNumber: 1 },
      { type: 'unchanged', content: 'b', oldLineNumber: 2, newLineNumber: 2 },
      { type: 'unchanged', content: 'c', oldLineNumber: 3, newLineNumber: 3 },
    ]);
  });

  it('reports a pure line addition', () => {
    const result = diffLines('a\nb', 'a\nb\nc');
    expect(result).toEqual([
      { type: 'unchanged', content: 'a', oldLineNumber: 1, newLineNumber: 1 },
      { type: 'unchanged', content: 'b', oldLineNumber: 2, newLineNumber: 2 },
      { type: 'added', content: 'c', oldLineNumber: null, newLineNumber: 3 },
    ]);
  });

  it('reports a pure line removal', () => {
    const result = diffLines('a\nb\nc', 'a\nc');
    expect(result).toEqual([
      { type: 'unchanged', content: 'a', oldLineNumber: 1, newLineNumber: 1 },
      { type: 'removed', content: 'b', oldLineNumber: 2, newLineNumber: null },
      { type: 'unchanged', content: 'c', oldLineNumber: 3, newLineNumber: 2 },
    ]);
  });

  it('represents a single-line modification as a removed/added pair', () => {
    const result = diffLines('const x = 1;', 'const x = 2;');
    expect(result).toEqual([
      { type: 'removed', content: 'const x = 1;', oldLineNumber: 1, newLineNumber: null },
      { type: 'added', content: 'const x = 2;', oldLineNumber: null, newLineNumber: 1 },
    ]);
  });

  it('treats an empty old string as zero lines, not one blank line', () => {
    const result = diffLines('', 'a\nb');
    expect(result).toEqual([
      { type: 'added', content: 'a', oldLineNumber: null, newLineNumber: 1 },
      { type: 'added', content: 'b', oldLineNumber: null, newLineNumber: 2 },
    ]);
  });

  it('treats an empty new string as zero lines, not one blank line', () => {
    const result = diffLines('a\nb', '');
    expect(result).toEqual([
      { type: 'removed', content: 'a', oldLineNumber: 1, newLineNumber: null },
      { type: 'removed', content: 'b', oldLineNumber: 2, newLineNumber: null },
    ]);
  });
});

describe('diffCompiledFiles', () => {
  it('marks a file present only in currentFiles as added', () => {
    const result = diffCompiledFiles(
      [{ path: 'a.tsx', content: 'x' }],
      [
        { path: 'a.tsx', content: 'x' },
        { path: 'b.tsx', content: 'y' },
      ]
    );
    const bFile = result.find((f) => f.path === 'b.tsx');
    expect(bFile?.status).toBe('added');
    expect(bFile?.lines).toEqual([{ type: 'added', content: 'y', oldLineNumber: null, newLineNumber: 1 }]);
  });

  it('marks a file present only in previousFiles as removed', () => {
    const result = diffCompiledFiles(
      [
        { path: 'a.tsx', content: 'x' },
        { path: 'b.tsx', content: 'y' },
      ],
      [{ path: 'a.tsx', content: 'x' }]
    );
    const bFile = result.find((f) => f.path === 'b.tsx');
    expect(bFile?.status).toBe('removed');
    expect(bFile?.lines).toEqual([{ type: 'removed', content: 'y', oldLineNumber: 1, newLineNumber: null }]);
  });

  it('marks a byte-identical file unchanged with an empty line list', () => {
    const result = diffCompiledFiles(
      [{ path: 'a.tsx', content: 'x\ny' }],
      [{ path: 'a.tsx', content: 'x\ny' }]
    );
    expect(result).toEqual([{ path: 'a.tsx', status: 'unchanged', lines: [] }]);
  });

  it('marks a file with changed content as modified with a computed diff', () => {
    const result = diffCompiledFiles(
      [{ path: 'a.tsx', content: 'x' }],
      [{ path: 'a.tsx', content: 'z' }]
    );
    expect(result).toEqual([
      {
        path: 'a.tsx',
        status: 'modified',
        lines: [
          { type: 'removed', content: 'x', oldLineNumber: 1, newLineNumber: null },
          { type: 'added', content: 'z', oldLineNumber: null, newLineNumber: 1 },
        ],
      },
    ]);
  });

  it('treats previousFiles: null as "no prior compile" — everything is added, nothing is modified', () => {
    const result = diffCompiledFiles(null, [
      { path: 'a.tsx', content: 'x' },
      { path: 'b.tsx', content: 'y' },
    ]);
    expect(result.every((f) => f.status === 'added')).toBe(true);
  });

  it('returns results sorted by path regardless of input order', () => {
    const result = diffCompiledFiles(
      [{ path: 'z.tsx', content: '1' }],
      [
        { path: 'a.tsx', content: '1' },
        { path: 'z.tsx', content: '1' },
      ]
    );
    expect(result.map((f) => f.path)).toEqual(['a.tsx', 'z.tsx']);
  });
});