import type { Breakpoint } from '@/types/ast';

export const BREAKPOINT_ORDER: readonly Breakpoint[] = ['sm', 'md', 'lg', 'xl'] as const;

// Matches Tailwind CSS v4's default breakpoint scale — kept in lockstep so the
// react-tailwind fallback can emit native `sm:`/`md:`/`lg:`/`xl:` prefixes without
// a config file, and so CSS/Flutter targets derive equivalent `min-width` thresholds.
export const BREAKPOINT_MIN_WIDTH_PX: Record<Breakpoint, number> = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
};

// Representative canvas/iframe preview width used while a breakpoint is the active
// authoring context. Not itself the media-query threshold — just a concrete viewport
// to resolve layout against while editing overrides for that breakpoint.
export const BREAKPOINT_PREVIEW_WIDTH_PX: Record<Breakpoint, number> = {
  sm: 640,
  md: 820,
  lg: 1140,
  xl: 1440,
};

export function breakpointLabel(breakpoint: Breakpoint): string {
  return `${breakpoint.toUpperCase()} · ${BREAKPOINT_MIN_WIDTH_PX[breakpoint]}px+`;
}