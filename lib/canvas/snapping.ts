// lib/canvas/snapping.ts
//
// Phase 6.5 — shared alignment-guide computation for drag AND resize
// (Section "Phase 6: Canvas Interaction & Layer System", step 6.5). Kept
// framework-agnostic (no Konva/React imports) so it's cheap to unit test
// and safe to call from both a drag handler and a resize-handle handler
// without duplicating the edge-matching logic.

export interface SnapBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SnapGuide {
  orientation: 'vertical' | 'horizontal';
  /** Absolute canvas coordinate of the guide line. */
  position: number;
  /** id of the sibling box that produced this guide, for highlighting. */
  sourceId: string;
}

export interface SnapResult {
  /** Suggested horizontal correction to apply to the moving box. */
  dx: number;
  /** Suggested vertical correction to apply to the moving box. */
  dy: number;
  guides: SnapGuide[];
}

interface EdgeCandidate {
  value: number;
  kind: 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom';
}

function xEdges(box: SnapBox): EdgeCandidate[] {
  return [
    { value: box.x, kind: 'left' },
    { value: box.x + box.width / 2, kind: 'centerX' },
    { value: box.x + box.width, kind: 'right' },
  ];
}

function yEdges(box: SnapBox): EdgeCandidate[] {
  return [
    { value: box.y, kind: 'top' },
    { value: box.y + box.height / 2, kind: 'centerY' },
    { value: box.y + box.height, kind: 'bottom' },
  ];
}

const isXKind = (kind: EdgeCandidate['kind']): boolean =>
  kind === 'left' || kind === 'centerX' || kind === 'right';

/**
 * Computes the best snap correction for `moving` against a set of
 * `siblings`, matching left/center/right edges on the x axis and
 * top/center/bottom edges on the y axis independently. Returns a zero
 * correction on either axis with no match within `threshold` px.
 */
export function computeSnap(
  moving: SnapBox,
  siblings: SnapBox[],
  threshold = 6
): SnapResult {
  const movingX = xEdges(moving);
  const movingY = yEdges(moving);

  let bestDx = 0;
  let bestDxAbs = Infinity;
  let bestDy = 0;
  let bestDyAbs = Infinity;
  const guides: SnapGuide[] = [];
  const seenGuideKeys = new Set<string>();

  for (const sibling of siblings) {
    if (sibling.id === moving.id) continue;
    for (const sEdge of xEdges(sibling)) {
      for (const mEdge of movingX) {
        const delta = sEdge.value - mEdge.value;
        if (Math.abs(delta) <= threshold) {
          const key = `v:${sEdge.value}`;
          if (!seenGuideKeys.has(key)) {
            seenGuideKeys.add(key);
            guides.push({ orientation: 'vertical', position: sEdge.value, sourceId: sibling.id });
          }
          if (Math.abs(delta) < bestDxAbs) {
            bestDxAbs = Math.abs(delta);
            bestDx = delta;
          }
        }
      }
    }
    for (const sEdge of yEdges(sibling)) {
      for (const mEdge of movingY) {
        const delta = sEdge.value - mEdge.value;
        if (Math.abs(delta) <= threshold) {
          const key = `h:${sEdge.value}`;
          if (!seenGuideKeys.has(key)) {
            seenGuideKeys.add(key);
            guides.push({ orientation: 'horizontal', position: sEdge.value, sourceId: sibling.id });
          }
          if (Math.abs(delta) < bestDyAbs) {
            bestDyAbs = Math.abs(delta);
            bestDy = delta;
          }
        }
      }
    }
  }

  return { dx: bestDxAbs === Infinity ? 0 : bestDx, dy: bestDyAbs === Infinity ? 0 : bestDy, guides };
}

/** Convenience: true if any guide would fire for this pair at this threshold. */
export function hasSnapCandidate(moving: SnapBox, siblings: SnapBox[], threshold = 6): boolean {
  const result = computeSnap(moving, siblings, threshold);
  return result.guides.length > 0;
}

void isXKind; // retained for future axis-filtering (e.g. resize should only snap along the active handle's axis)