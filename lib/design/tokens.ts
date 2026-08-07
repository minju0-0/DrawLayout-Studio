export const colors = {
  background: {
    app: '#050506',
    surface: '#0b0b0f',
    surfaceRaised: '#111116',
    canvas: '#ffffff',
  },
  border: {
    default: 'rgba(255, 255, 255, 0.1)',
    strong: 'rgba(255, 255, 255, 0.2)',
  },
  text: {
    primary: '#ffffff',
    secondary: 'rgba(255, 255, 255, 0.7)',
    muted: 'rgba(255, 255, 255, 0.5)',
    disabled: 'rgba(255, 255, 255, 0.3)',
  },
  accent: {
    primary: '#38bdf8',
    primaryHover: '#0ea5e9',
    primaryMuted: 'rgba(56, 189, 248, 0.15)',
  },
  semantic: {
    success: '#34d399',
    warning: '#fbbf24',
    danger: '#f87171',
    dangerMuted: 'rgba(248, 113, 113, 0.12)',
    info: '#818cf8',
  },
  nodeType: {
    container: '#94a3b8',
    grid: '#818cf8',
    flex: '#60a5fa',
    text: '#34d399',
    button: '#fbbf24',
    image: '#f472b6',
    input: '#a78bfa',
    card: '#38bdf8',
    freehand: '#fb7185',
    'component-instance': '#e879f9',
  },
} as const;
export const spacing = {
  0: '0px',
  1: '4px',
  2: '8px',
  3: '12px',
  4: '16px',
  5: '20px',
  6: '24px',
  8: '32px',
  10: '40px',
  12: '48px',
  16: '64px',
} as const;
export const radius = {
  sm: '4px',
  md: '6px',
  lg: '10px',
  xl: '16px',
  full: '9999px',
} as const;
export const typography = {
  fontSans:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, "Helvetica Neue", Arial, sans-serif',
  fontMono:
    'ui-monospace, "SF Mono", "Cascadia Code", "JetBrains Mono", Menlo, Consolas, monospace',
  size: {
    xs: '11px',
    sm: '12px',
    base: '13px',
    md: '14px',
    lg: '16px',
    xl: '20px',
    '2xl': '24px',
  },
  weight: {
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
  lineHeight: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.7,
  },
} as const;
export const shadow = {
  sm: '0 1px 2px rgba(0, 0, 0, 0.3)',
  md: '0 4px 12px rgba(0, 0, 0, 0.35)',
  lg: '0 12px 32px rgba(0, 0, 0, 0.45)',
} as const;
export const motion = {
  duration: {
    fast: '120ms',
    base: '180ms',
    slow: '260ms',
  },
  easing: {
    standard: 'cubic-bezier(0.4, 0, 0.2, 1)',
    decelerate: 'cubic-bezier(0, 0, 0.2, 1)',
    accelerate: 'cubic-bezier(0.4, 0, 1, 1)',
  },
} as const;
export const zIndex = {
  base: 0,
  panel: 10,
  overlay: 40,
  modal: 50,
  toast: 60,
  tooltip: 70,
} as const;
export const designTokens = {
  colors,
  spacing,
  radius,
  typography,
  shadow,
  motion,
  zIndex,
} as const;
export type DesignTokens = typeof designTokens;
export type NodeTypeColorKey = keyof typeof colors.nodeType;
export function getNodeTypeColor(nodeType: string): string {
  return (colors.nodeType as Record<string, string>)[nodeType] ?? colors.nodeType.container;
}