// lib/ast/responsive.ts — full file, replace entirely
import type { Breakpoint, ComponentDefinition, LayoutASTNode, LayoutProps } from '@/types/ast';

export function effectiveLayoutProps(
  node: Pick<LayoutASTNode, 'layoutProps' | 'responsive'>,
  breakpoint: Breakpoint | null | undefined
): LayoutProps {
  if (!breakpoint) return node.layoutProps;
  const override = node.responsive?.[breakpoint];
  if (!override) return node.layoutProps;
  return { ...node.layoutProps, ...override };
}

/** The only layoutProps keys a component-instance can meaningfully override on
 * its definition: properties describing how the instance itself is PLACED as a
 * child in the caller's flow. Keys describing how a node arranges ITS OWN
 * children (display, direction, alignment, crossAlignment, gap, gridCols) are
 * never instance-overridable — an instance has no children of its own; those
 * always come from (and are always governed by) the ComponentDefinition. */
const INSTANCE_OVERRIDABLE_KEYS = ['width', 'height', 'padding', 'margin'] as const;

export function effectiveInstanceLayoutProps(
  instanceNode: Pick<LayoutASTNode, 'layoutProps' | 'responsive'>,
  definition: ComponentDefinition,
  breakpoint: Breakpoint | null | undefined
): LayoutProps {
  const definitionEffective = effectiveLayoutProps(definition.root, breakpoint);
  const instanceEffective = effectiveLayoutProps(instanceNode, breakpoint);
  const placementOverrides: Partial<LayoutProps> = {};
  for (const key of INSTANCE_OVERRIDABLE_KEYS) {
    if (instanceEffective[key] !== undefined) {
      (placementOverrides as Record<string, unknown>)[key] = instanceEffective[key];
    }
  }
  return { ...definitionEffective, ...placementOverrides };
}