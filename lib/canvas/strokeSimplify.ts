// lib/canvas/strokeSimplify.ts
// Ramer–Douglas–Peucker simplification for freehand ink, plus the small
// geometry helpers needed to turn a raw pointer trail into a `freehand`
// AST node: a bounding-box `position` and points expressed in that box's
// local space (so the node compiles to a self-contained <path>/CustomPaint
// regardless of where it sits on the canvas).

export const DEFAULT_SIMPLIFY_EPSILON = 1.5;
const MIN_STROKE_EXTENT = 8;

export interface StrokeExtent {
  x: number;
  y: number;
  width: number;
  height: number;
}

type Point = readonly [number, number];

function toPairs(flat: number[]): Point[] {
  const pairs: Point[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) {
    pairs.push([flat[i], flat[i + 1]]);
  }
  return pairs;
}

function toFlat(pairs: Point[]): number[] {
  const flat: number[] = [];
  for (const [x, y] of pairs) {
    flat.push(x, y);
  }
  return flat;
}

function perpendicularDistance(point: Point, lineStart: Point, lineEnd: Point): number {
  const [px, py] = point;
  const [x1, y1] = lineStart;
  const [x2, y2] = lineEnd;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) {
    return Math.hypot(px - x1, py - y1);
  }
  const t = ((px - x1) * dx + (py - y1) * dy) / lengthSquared;
  const clampedT = Math.max(0, Math.min(1, t));
  const projX = x1 + clampedT * dx;
  const projY = y1 + clampedT * dy;
  return Math.hypot(px - projX, py - projY);
}

function rdp(points: Point[], epsilon: number): Point[] {
  if (points.length < 3) return points;
  let maxDist = 0;
  let maxIndex = 0;
  const first = points[0];
  const last = points[points.length - 1];
  for (let i = 1; i < points.length - 1; i += 1) {
    const dist = perpendicularDistance(points[i], first, last);
    if (dist > maxDist) {
      maxDist = dist;
      maxIndex = i;
    }
  }
  if (maxDist > epsilon) {
    const left = rdp(points.slice(0, maxIndex + 1), epsilon);
    const right = rdp(points.slice(maxIndex), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

/**
 * Simplifies a flattened [x1, y1, x2, y2, ...] point trail via RDP.
 * Always keeps the first and last point so the stroke's endpoints are stable.
 */
export function simplifyFlatPoints(
  flat: number[],
  epsilon: number = DEFAULT_SIMPLIFY_EPSILON
): number[] {
  const pairs = toPairs(flat);
  if (pairs.length < 3) return flat;
  return toFlat(rdp(pairs, epsilon));
}

/**
 * Bounding box of a flattened point trail, padded by half the stroke width
 * so the ink isn't clipped at its own edges. Degenerate (straight
 * horizontal/vertical) strokes are floored to a minimum extent so the
 * resulting node is still selectable/resizable-looking on the canvas.
 */
export function strokeExtent(flat: number[], strokeWidth: number): StrokeExtent {
  const pairs = toPairs(flat);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of pairs) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  const pad = strokeWidth / 2;
  minX -= pad;
  minY -= pad;
  maxX += pad;
  maxY += pad;
  const width = Math.max(MIN_STROKE_EXTENT, maxX - minX);
  const height = Math.max(MIN_STROKE_EXTENT, maxY - minY);
  return { x: minX, y: minY, width, height };
}

/** Rewrites a flattened point trail relative to a given origin (a node's own position). */
export function toLocalPoints(flat: number[], originX: number, originY: number): number[] {
  const out: number[] = new Array(flat.length);
  for (let i = 0; i + 1 < flat.length; i += 2) {
    out[i] = flat[i] - originX;
    out[i + 1] = flat[i + 1] - originY;
  }
  return out;
}