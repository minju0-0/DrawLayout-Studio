// lib/framework-targets.ts
//
// Single source of truth for compile targets. Previously duplicated inline
// in DashboardGrid.tsx with no equivalent on the login page — centralizing
// it is what makes the "framework cycling" motif on the login canvas and
// the filter row on the dashboard the same real device instead of two
// components that happen to list the same five strings.

import type { FrameworkTarget } from '@/types/ast';

export const FRAMEWORK_ORDER: FrameworkTarget[] = [
  'react-tailwind',
  'react-css-modules',
  'vue-sfc',
  'flutter',
  'html-css',
];

export const FRAMEWORK_LABELS: Record<FrameworkTarget, string> = {
  'react-tailwind': 'React + Tailwind',
  'react-css-modules': 'React + CSS Modules',
  'vue-sfc': 'Vue 3 SFC',
  flutter: 'Flutter',
  'html-css': 'HTML/CSS',
};

// Compact form for ruler ticks / cycling labels, where full names wrap.
export const FRAMEWORK_LABELS_COMPACT: Record<FrameworkTarget, string> = {
  'react-tailwind': 'REACT+TAILWIND',
  'react-css-modules': 'REACT+CSS',
  'vue-sfc': 'VUE 3 SFC',
  flutter: 'FLUTTER',
  'html-css': 'HTML/CSS',
};

export function frameworkLabel(target: string): string {
  return FRAMEWORK_LABELS[target as FrameworkTarget] ?? target;
}

export function frameworkLabelCompact(target: string): string {
  return FRAMEWORK_LABELS_COMPACT[target as FrameworkTarget] ?? target.toUpperCase();
}
