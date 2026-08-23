import { describe, expect, it } from 'vitest';
import {
  computeSnap,
  computeDistanceMeasurements,
  type SnapBox,
} from './snapping';

describe('lib/canvas/snapping', () => {
  describe('computeSnap', () => {
    it('snaps left edge to sibling left edge within threshold', () => {
      const moving: SnapBox = { id: 'm', x: 104, y: 50, width: 100, height: 100 };
      const sibling: SnapBox = { id: 's', x: 100, y: 200, width: 100, height: 100 };

      const result = computeSnap(moving, [sibling], 6);
      expect(result.dx).toBe(-4);
      expect(result.guides.length).toBeGreaterThan(0);
      expect(result.guides[0].position).toBe(100);
      expect(result.guides[0].orientation).toBe('vertical');
    });

    it('snaps center to center', () => {
      const moving: SnapBox = { id: 'm', x: 148, y: 50, width: 100, height: 100 }; // center = 198
      const sibling: SnapBox = { id: 's', x: 150, y: 200, width: 100, height: 100 }; // center = 200

      const result = computeSnap(moving, [sibling], 6);
      expect(result.dx).toBe(2);
    });

    it('detects equal spacing between items', () => {
      const boxA: SnapBox = { id: 'a', x: 0, y: 0, width: 100, height: 100 };
      const boxB: SnapBox = { id: 'b', x: 150, y: 0, width: 100, height: 100 }; // gap = 50, right = 250
      // Next equal gap item should be at x = 250 + 50 = 300
      const moving: SnapBox = { id: 'm', x: 302, y: 0, width: 100, height: 100 };

      const result = computeSnap(moving, [boxA, boxB], 6);
      expect(result.dx).toBe(-2);
      expect(result.spacingBadges.length).toBeGreaterThan(0);
      expect(result.spacingBadges[0].value).toBe(50);
    });
  });

  describe('computeDistanceMeasurements', () => {
    it('computes 4-way distance to parent frame edges', () => {
      const parent: SnapBox = { id: 'frame-1', x: 0, y: 0, width: 1000, height: 800 };
      const selected: SnapBox = { id: 'child-1', x: 50, y: 40, width: 200, height: 100 };

      const lines = computeDistanceMeasurements(selected, null, parent);
      expect(lines.length).toBe(4);

      const top = lines.find((l) => l.y1 === 0 && l.y2 === 40);
      expect(top?.distance).toBe(40);

      const left = lines.find((l) => l.x1 === 0 && l.x2 === 50);
      expect(left?.distance).toBe(50);
    });

    it('computes horizontal gap between side-by-side elements', () => {
      const selected: SnapBox = { id: 'node-1', x: 100, y: 100, width: 100, height: 100 };
      const target: SnapBox = { id: 'node-2', x: 250, y: 100, width: 100, height: 100 };

      const lines = computeDistanceMeasurements(selected, target, null);
      expect(lines.length).toBe(1);
      expect(lines[0].distance).toBe(50); // 250 - 200
      expect(lines[0].orientation).toBe('horizontal');
    });
  });
});
