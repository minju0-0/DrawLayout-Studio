// lib/canvas/snapping.ts
//
// Figma-style smart guides, alignment snapping, equal spacing detection,
// and Alt/Option distance measurement computation.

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
  /** id of the sibling or parent box that produced this guide. */
  sourceId: string;
  /** Optional equal-spacing distance label (e.g. "24") */
  spacing?: number;
}

export interface SpacingBadge {
  x: number;
  y: number;
  value: number;
  orientation: 'horizontal' | 'vertical';
}

export interface SnapResult {
  /** Suggested horizontal correction to apply to the moving box. */
  dx: number;
  /** Suggested vertical correction to apply to the moving box. */
  dy: number;
  guides: SnapGuide[];
  spacingBadges: SpacingBadge[];
}

export interface DistanceLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  distance: number;
  orientation: 'horizontal' | 'vertical';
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

/**
 * Computes snap corrections and smart alignment guides for `moving` against
 * candidate boxes (siblings, parent frames, and other canvas items).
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
  const spacingBadges: SpacingBadge[] = [];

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

  // Equal Spacing Detection (e.g. Box A <-> Moving <-> Box B)
  if (siblings.length >= 2) {
    const sortedX = [...siblings.filter((s) => s.id !== moving.id)].sort((a, b) => a.x - b.x);
    for (let i = 0; i < sortedX.length - 1; i++) {
      const left = sortedX[i];
      const right = sortedX[i + 1];
      const gap = Math.round(right.x - (left.x + left.width));
      if (gap > 0) {
        // Check if moving box is positioned to the right of 'right' with equal gap
        const expectedX = right.x + right.width + gap;
        if (Math.abs(moving.x - expectedX) <= threshold) {
          if (Math.abs(moving.x - expectedX) < bestDxAbs) {
            bestDx = expectedX - moving.x;
            bestDxAbs = Math.abs(bestDx);
          }
          spacingBadges.push({
            x: (right.x + right.width + moving.x) / 2,
            y: moving.y + moving.height / 2,
            value: gap,
            orientation: 'horizontal',
          });
        }
      }
    }
  }

  return {
    dx: bestDxAbs === Infinity ? 0 : bestDx,
    dy: bestDyAbs === Infinity ? 0 : bestDy,
    guides,
    spacingBadges,
  };
}

/**
 * Computes Figma-style distance measurement lines and labels between a selected box
 * and a reference target box (hovered object or parent frame).
 */
export function computeDistanceMeasurements(
  selected: SnapBox,
  target: SnapBox | null,
  parent: SnapBox | null
): DistanceLine[] {
  const lines: DistanceLine[] = [];
  const ref = target ?? parent;
  if (!ref || ref.id === selected.id) return lines;

  const isInsideParent =
    parent &&
    ref.id === parent.id &&
    selected.x >= parent.x &&
    selected.y >= parent.y &&
    selected.x + selected.width <= parent.x + parent.width &&
    selected.y + selected.height <= parent.y + parent.height;

  if (isInsideParent && parent) {
    // 4-way distance from selected node to parent edges
    const topDist = Math.round(selected.y - parent.y);
    const bottomDist = Math.round(parent.y + parent.height - (selected.y + selected.height));
    const leftDist = Math.round(selected.x - parent.x);
    const rightDist = Math.round(parent.x + parent.width - (selected.x + selected.width));
    const centerX = selected.x + selected.width / 2;
    const centerY = selected.y + selected.height / 2;

    if (topDist > 0) {
      lines.push({ x1: centerX, y1: parent.y, x2: centerX, y2: selected.y, distance: topDist, orientation: 'vertical' });
    }
    if (bottomDist > 0) {
      lines.push({ x1: centerX, y1: selected.y + selected.height, x2: centerX, y2: parent.y + parent.height, distance: bottomDist, orientation: 'vertical' });
    }
    if (leftDist > 0) {
      lines.push({ x1: parent.x, y1: centerY, x2: selected.x, y2: centerY, distance: leftDist, orientation: 'horizontal' });
    }
    if (rightDist > 0) {
      lines.push({ x1: selected.x + selected.width, y1: centerY, x2: parent.x + parent.width, y2: centerY, distance: rightDist, orientation: 'horizontal' });
    }
    return lines;
  }

  // Distance between selected and target object (side-by-side or stacked)
  const selRight = selected.x + selected.width;
  const selBottom = selected.y + selected.height;
  const refRight = ref.x + ref.width;
  const refBottom = ref.y + ref.height;

  // Horizontal gap
  if (selected.x >= refRight) {
    const dist = Math.round(selected.x - refRight);
    const midY = (Math.max(selected.y, ref.y) + Math.min(selBottom, refBottom)) / 2;
    lines.push({ x1: refRight, y1: midY, x2: selected.x, y2: midY, distance: dist, orientation: 'horizontal' });
  } else if (ref.x >= selRight) {
    const dist = Math.round(ref.x - selRight);
    const midY = (Math.max(selected.y, ref.y) + Math.min(selBottom, refBottom)) / 2;
    lines.push({ x1: selRight, y1: midY, x2: ref.x, y2: midY, distance: dist, orientation: 'horizontal' });
  }

  // Vertical gap
  if (selected.y >= refBottom) {
    const dist = Math.round(selected.y - refBottom);
    const midX = (Math.max(selected.x, ref.x) + Math.min(selRight, refRight)) / 2;
    lines.push({ x1: midX, y1: refBottom, x2: midX, y2: selected.y, distance: dist, orientation: 'vertical' });
  } else if (ref.y >= selBottom) {
    const dist = Math.round(ref.y - selBottom);
    const midX = (Math.max(selected.x, ref.x) + Math.min(selRight, refRight)) / 2;
    lines.push({ x1: midX, y1: selBottom, x2: midX, y2: ref.y, distance: dist, orientation: 'vertical' });
  }

  return lines;
}