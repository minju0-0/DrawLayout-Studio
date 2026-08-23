export const colors = {
  background: {
    app: '#0B0F14',
    surface: '#11161D',
    surfaceRaised: '#161D26',
    surfaceModal: '#1C2430',
    canvas: '#080B0E',
  },
  border: {
    default: '#262C36',
    strong: '#3D4756',
    subtle: '#181E27',
  },
  text: {
    primary: '#F0F3F6',
    secondary: '#8B949E',
    muted: '#57606A',
    disabled: '#3E4651',
  },
  accent: {
    structure: '#388BFD', // Blueprint Cobalt
    structureDim: '#1F6FEB',
    structureMuted: 'rgba(56, 139, 253, 0.12)',
    structureInk: '#0D419D',
    generative: '#D29922', // Warm Ochre
    generativeDim: '#9E6A03',
    generativeMuted: 'rgba(210, 153, 34, 0.12)',
    generativeInk: '#7A4C00',
    primary: '#388BFD',
    primaryHover: '#58A6FF',
    primaryMuted: 'rgba(56, 139, 253, 0.14)',
  },
  semantic: {
    success: '#3FB950',
    successInk: '#238636',
    warning: '#D29922',
    warningInk: '#9E6A03',
    danger: '#F85149',
    dangerInk: '#DA3633',
    dangerMuted: 'rgba(248, 81, 73, 0.12)',
    info: '#388BFD',
  },
  light: {
    surface0: '#F4F6F8', // Vellum base
    surface1: '#FFFFFF',
    surface2: '#EAEFF4',
    surface3: '#FFFFFF',
    border: '#D0D7DE',
    textPrimary: '#1F2328',
    textSecondary: '#59636E',
  },
  nodeType: {
    container: '#8B949E',
    grid: '#79C0FF',
    flex: '#58A6FF',
    text: '#7EE787',
    button: '#D29922',
    image: '#FFA657',
    input: '#D2A8FF',
    card: '#388BFD',
    freehand: '#FF7B72',
    'component-instance': '#F0883E',
    frame: '#388BFD',
    section: '#BC8CFF',
    group: '#6E7681',
    rectangle: '#388BFD',
    ellipse: '#FF7B72',
    line: '#D29922',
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
  xs: '2px',
  sm: '4px',
  md: '6px',
  lg: '8px',
  full: '9999px',
} as const;

export const typography = {
  fontSans:
    '"IBM Plex Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  fontMono:
    '"JetBrains Mono", ui-monospace, "SF Mono", "Cascadia Code", Menlo, Consolas, monospace',
  fontDisplay:
    '"IBM Plex Sans Condensed", "IBM Plex Sans", -apple-system, BlinkMacSystemFont, sans-serif',
  size: {
    '2xs': '11px',
    xs: '12px',
    sm: '13px',
    base: '14px',
    md: '16px',
    lg: '20px',
    display: '28px',
    code: '13px',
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
  sm: '0 1px 2px rgba(0, 0, 0, 0.4)',
  md: '0 4px 12px rgba(0, 0, 0, 0.5)',
  lg: '0 12px 32px rgba(0, 0, 0, 0.65)',
} as const;

export const motion = {
  duration: {
    instant: '80ms',
    fast: '120ms',
    standard: '180ms',
    moderate: '240ms',
    slow: '400ms',
  },
  easing: {
    easeOut: 'cubic-bezier(0.16, 1, 0.3, 1)',
    easeIn: 'cubic-bezier(0.7, 0, 0.84, 0)',
    easeSpring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    standard: 'cubic-bezier(0.4, 0, 0.2, 1)',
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