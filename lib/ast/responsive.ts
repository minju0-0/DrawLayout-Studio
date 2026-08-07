import type { Breakpoint, LayoutASTNode, LayoutProps } from '@/types/ast';

/**
 * Returns the node's effective layoutProps for a given breakpoint: the base
 * layoutProps with that breakpoint's override (if any) shallow-merged on top.
 * Passing `null`/`undefined` returns the base layoutProps untouched — this is
 * the "authoring/base" view with no breakpoint active.
 */
export function effectiveLayoutProps(
  node: Pick<LayoutASTNode, 'layoutProps' | 'responsive'>,
  breakpoint: Breakpoint | null | undefined
): LayoutProps {
  if (!breakpoint) return node.layoutProps;
  const override = node.responsive?.[breakpoint];
  if (!override) return node.layoutProps;
  return { ...node.layoutProps, ...override };
}