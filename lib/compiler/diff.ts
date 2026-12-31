export type DiffLineType = 'unchanged' | 'added' | 'removed';

export interface DiffLine {
  type: DiffLineType;
  content: string;
  oldLineNumber: number | null;
  newLineNumber: number | null;
}

export type FileDiffStatus = 'added' | 'removed' | 'modified' | 'unchanged';

export interface FileDiff {
  path: string;
  status: FileDiffStatus;
  lines: DiffLine[];
}

export interface DiffableFile {
  path: string;
  content: string;
}

function splitLines(text: string): string[] {
  return text.length === 0 ? [] : text.split('\n');
}

/**
 * Deterministic LCS-based line diff. O(m*n) — acceptable for generated
 * source files at the sizes this compiler emits; not intended for
 * arbitrarily large inputs.
 */
export function diffLines(oldText: string, newText: string): DiffLine[] {
  const oldLines = splitLines(oldText);
  const newLines = splitLines(newText);
  const m = oldLines.length;
  const n = newLines.length;
  // Limit browser memory on large generated files. Represent a large edit as
  // a complete removal/addition, preserving every line without a quadratic table.
  if (m * n > 1_000_000) {
    return [
      ...oldLines.map((content, i) => ({ type: 'removed' as const, content, oldLineNumber: i + 1, newLineNumber: null })),
      ...newLines.map((content, i) => ({ type: 'added' as const, content, oldLineNumber: null, newLineNumber: i + 1 })),
    ];
  }
  const lcs: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      lcs[i][j] =
        oldLines[i] === newLines[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let oldLineNumber = 1;
  let newLineNumber = 1;
  while (i < m && j < n) {
    if (oldLines[i] === newLines[j]) {
      result.push({ type: 'unchanged', content: oldLines[i], oldLineNumber, newLineNumber });
      i++;
      j++;
      oldLineNumber++;
      newLineNumber++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      result.push({ type: 'removed', content: oldLines[i], oldLineNumber, newLineNumber: null });
      i++;
      oldLineNumber++;
    } else {
      result.push({ type: 'added', content: newLines[j], oldLineNumber: null, newLineNumber });
      j++;
      newLineNumber++;
    }
  }
  while (i < m) {
    result.push({ type: 'removed', content: oldLines[i], oldLineNumber, newLineNumber: null });
    i++;
    oldLineNumber++;
  }
  while (j < n) {
    result.push({ type: 'added', content: newLines[j], oldLineNumber: null, newLineNumber });
    j++;
    newLineNumber++;
  }
  return result;
}

/**
 * Diffs two CompiledFile[]-shaped arrays by path. `previousFiles: null`
 * means "no prior compile to diff against" — every current file is
 * reported as 'added' in that case, never as 'modified'.
 */
export function diffCompiledFiles(
  previousFiles: readonly DiffableFile[] | null,
  currentFiles: readonly DiffableFile[]
): FileDiff[] {
  const previousByPath = new Map((previousFiles ?? []).map((f) => [f.path, f.content]));
  const currentByPath = new Map(currentFiles.map((f) => [f.path, f.content]));
  const allPaths = new Set<string>([...previousByPath.keys(), ...currentByPath.keys()]);
  const diffs: FileDiff[] = [];
  for (const path of allPaths) {
    const oldContent = previousByPath.get(path);
    const newContent = currentByPath.get(path);
    if (oldContent === undefined && newContent !== undefined) {
      diffs.push({ path, status: 'added', lines: diffLines('', newContent) });
    } else if (oldContent !== undefined && newContent === undefined) {
      diffs.push({ path, status: 'removed', lines: diffLines(oldContent, '') });
    } else if (oldContent !== undefined && newContent !== undefined) {
      const isUnchanged = oldContent === newContent;
      diffs.push({
        path,
        status: isUnchanged ? 'unchanged' : 'modified',
        lines: isUnchanged ? [] : diffLines(oldContent, newContent),
      });
    }
  }
  return diffs.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}