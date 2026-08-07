'use client';
import { useEffect, useRef, useState } from 'react';
import { resolveLayout } from '@/lib/layout/resolver';
import type { LayoutASTNode, ResolvedPosition } from '@/types/ast';

export interface ResolvedLayoutState {
  positions: Record<string, ResolvedPosition>;
  isResolving: boolean;
  error: string | null;
}

const EMPTY_POSITIONS: Record<string, ResolvedPosition> = {};

const INITIAL_STATE: ResolvedLayoutState = {
  positions: EMPTY_POSITIONS,
  isResolving: true,
  error: null,
};

/**
 * Resolves `layoutProps` -> absolute `position` via the Yoga-backed
 * `resolveLayout` (lib/layout/resolver.ts, Phase 6.0), keyed to the current
 * AST root and viewport size.
 *
 * `positions` from a previous successful resolve are kept on screen while a
 * new resolve is in flight (isResolving flips true) so canvas interactions
 * never flash to an empty state between AST edits.
 */
export function useResolvedLayout(
  root: LayoutASTNode,
  viewportWidth: number,
  viewportHeight: number
): ResolvedLayoutState {
  const [state, setState] = useState<ResolvedLayoutState>(INITIAL_STATE);
  const requestId = useRef(0);

  useEffect(() => {
    if (viewportWidth <= 0 || viewportHeight <= 0) return;
    const id = ++requestId.current;
    let cancelled = false;

    setState((prev) => ({ ...prev, isResolving: true, error: null }));

    resolveLayout(root, { width: viewportWidth, height: viewportHeight })
      .then((result) => {
        if (cancelled || id !== requestId.current) return;
        setState({ positions: result.positions, isResolving: false, error: null });
      })
      .catch((err: unknown) => {
        if (cancelled || id !== requestId.current) return;
        setState((prev) => ({
          positions: prev.positions,
          isResolving: false,
          error: err instanceof Error ? err.message : 'Layout resolution failed.',
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [root, viewportWidth, viewportHeight]);

  return state;
}