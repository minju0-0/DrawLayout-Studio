// lib/compiler/sourceMap.ts
// PROPOSED — not yet wired into fallback.ts. See chat writeup for the
// worked example (generateHTMLCSS's renderNode) and the per-function
// checklist of what else needs this treatment.

/**
 * A single AST node's location within one CompiledFile's `content`.
 * 1-indexed, inclusive on both ends (matches editor/Shiki line conventions).
 *
 * NOT assumed unique per nodeId within a file: html-css's renderResolvedInstance
 * re-walks a ComponentDefinition's subtree at every instantiation site, so the
 * same definition-owned nodeId can legitimately produce multiple ranges in the
 * same file if the definition is instanced more than once. Consumers must build
 * an `id -> NodeLineRange[]` map, not `id -> NodeLineRange`.
 *
 * Ranges nest by construction: a container node's range spans from its opening
 * line through its closing line inclusive, so it fully contains every child's
 * range. Containment is recoverable by numeric comparison — no separate tree
 * structure is stored.
 */
export interface NodeLineRange {
  nodeId: string;
  startLine: number;
  endLine: number;
}

/**
 * Mutable line cursor threaded through a renderer's recursive walk.
 * `line` always holds the line number (1-indexed) that the *next* character
 * emitted into the enclosing file's `content` will land on.
 */
export interface LineCursor {
  line: number;
}

export function createLineCursor(startLine: number): LineCursor {
  return { line: startLine };
}

/** Number of line breaks a string introduces (NOT the number of lines it "is"). */
export function countNewlines(text: string): number {
  let count = 0;
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 10 /* \n */) count++;
  }
  return count;
}

/** Advances a shared cursor past text that isn't itself attributed to a single node (opening/closing tag lines, sibling '\n' joiners, static file headers). */
export function advanceCursor(cursor: LineCursor, text: string): void {
  cursor.line += countNewlines(text);
}

/**
 * Records nodeId's range given the line it started on and its fully-built
 * rendered text. Pure — does not read or mutate any shared cursor, so callers
 * must snapshot `cursor.line` into `startLine` BEFORE recursing into children,
 * and call this AFTER `result` is fully assembled (see worked example).
 */
export function recordNodeRange(
  ranges: NodeLineRange[],
  startLine: number,
  nodeId: string,
  renderedText: string
): void {
  ranges.push({ nodeId, startLine, endLine: startLine + countNewlines(renderedText) });
}

/**
 * Measures a static, already-fully-known prefix (file header: imports, doctype,
 * props interface, etc.) to seed the cursor a render pass will use for the
 * first node it emits. Always MEASURE, never hardcode a header's line count —
 * header content ships title/import-name interpolation that could in principle
 * change under future edits, and a hardcoded constant silently drifts out of
 * sync with the real template.
 */
export function seedCursorAfterHeader(headerText: string): LineCursor {
  return createLineCursor(1 + countNewlines(headerText));
}

/**
 * Shifts every range by a fixed number of lines. Needed when a render pass's
 * true starting line can only be known AFTER the pass runs (e.g. a file whose
 * header includes an `imports` block populated as a side effect of walking
 * the body) — render the body first with a cursor seeded at line 1, then once
 * the real header is fully known, shift the body's self-relative ranges by
 * `countNewlines(header)` before writing them into the final CompiledFile.
 */
export function shiftRanges(ranges: NodeLineRange[], deltaLines: number): NodeLineRange[] {
  if (deltaLines === 0) return ranges;
  return ranges.map((r) => ({
    nodeId: r.nodeId,
    startLine: r.startLine + deltaLines,
    endLine: r.endLine + deltaLines,
  }));
}

/** nodeLineRanges for a file that IS a single node end-to-end (one-node-per-file targets) — spans the whole file. */
export function wholeFileRange(nodeId: string, content: string): NodeLineRange[] {
  return [{ nodeId, startLine: 1, endLine: 1 + countNewlines(content) }];
}
export const NODE_ID_ATTR = 'data-drawlayout-node-id';
export const NODE_MARKER_START_PREFIX = '@dl-node:';
export const NODE_MARKER_END_PREFIX = '@dl-node-end:';
export function resolveNodeLineRangesAndStripMarkers(content: string): {
  content: string;
  nodeLineRanges: NodeLineRange[];
} {
  const startPattern = new RegExp(`${NODE_MARKER_START_PREFIX}([A-Za-z0-9_-]+)`);
  const endPattern = new RegExp(`${NODE_MARKER_END_PREFIX}([A-Za-z0-9_-]+)`);
  const rawLines = content.split('\n');
  const isMarkerLine: boolean[] = new Array(rawLines.length).fill(false);
  const pendingStarts = new Map<string, number>();
  const rawRanges: NodeLineRange[] = [];
  for (let i = 0; i < rawLines.length; i++) {
    const startMatch = rawLines[i].match(startPattern);
    if (startMatch) {
      isMarkerLine[i] = true;
      pendingStarts.set(startMatch[1], i + 2);
      continue;
    }
    const endMatch = rawLines[i].match(endPattern);
    if (endMatch) {
      isMarkerLine[i] = true;
      const nodeId = endMatch[1];
      const startLine = pendingStarts.get(nodeId);
      if (startLine !== undefined) {
        rawRanges.push({ nodeId, startLine, endLine: i });
        pendingStarts.delete(nodeId);
      }
    }
  }
  let removedSoFar = 0;
  const rawToStripped = new Array<number>(rawLines.length + 1).fill(-1);
  for (let i = 0; i < rawLines.length; i++) {
    if (isMarkerLine[i]) {
      removedSoFar += 1;
    } else {
      rawToStripped[i + 1] = i + 1 - removedSoFar;
    }
  }
  const strippedLines = rawLines.filter((_, i) => !isMarkerLine[i]);
  const nodeLineRanges: NodeLineRange[] = [];
  for (const range of rawRanges) {
    const mappedStart = rawToStripped[range.startLine] ?? -1;
    const mappedEnd = rawToStripped[range.endLine] ?? -1;
    if (mappedStart > 0 && mappedEnd > 0 && mappedEnd >= mappedStart) {
      nodeLineRanges.push({ nodeId: range.nodeId, startLine: mappedStart, endLine: mappedEnd });
    }
  }
  return { content: strippedLines.join('\n'), nodeLineRanges };
}