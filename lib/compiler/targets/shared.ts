import type {
  Breakpoint,
  ComponentDefinition,
  DesignToken,
  ExposedProp,
  LayoutASTDocument,
  LayoutASTNode,
  LayoutProps,
  SpacingValue,
} from '@/types/ast';
import { BREAKPOINTS } from '@/types/ast';
import { effectiveLayoutProps, effectiveInstanceLayoutProps } from '@/lib/ast/responsive';
import { NODE_ID_ATTR } from '../sourceMap';

export function spacingToCSS(value: SpacingValue | undefined): string | null {
  if (value == null) return null;
  if (typeof value === 'number') return `${value}px`;
  if (value.length === 2) {
    const [vertical, horizontal] = value;
    return `${vertical}px ${horizontal}px`;
  }
  const [top, right, bottom, left] = value;
  return `${top}px ${right}px ${bottom}px ${left}px`;
}

export function sizeToCSS(value: LayoutProps['width']): string | null {
  if (value == null) return null;
  if (value === 'auto') return 'auto';
  if (value === 'full') return '100%';
  return `${value}px`;
}

const MAIN_ALIGNMENT_CSS: Record<NonNullable<LayoutProps['alignment']>, string> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  between: 'space-between',
  around: 'space-around',
};

const CROSS_ALIGNMENT_CSS: Record<NonNullable<LayoutProps['crossAlignment']>, string> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  stretch: 'stretch',
};

export function cssDeclarationsForLayoutProps(
  layoutProps: LayoutProps,
  node: LayoutASTNode
): Array<[string, string]> {
  const decls: Array<[string, string]> = [];

  if (node.type === 'frame') {
    decls.push(['position', 'relative']);
    if (node.clipContent !== false) decls.push(['overflow', 'hidden']);
  } else if (node.x !== undefined && node.y !== undefined) {
    decls.push(['position', 'absolute']);
    decls.push(['left', `${node.x}px`]);
    decls.push(['top', `${node.y}px`]);
  }

  decls.push(['display', layoutProps.display]);
  if (layoutProps.display === 'flex') {
    decls.push(['flex-direction', layoutProps.direction === 'row' ? 'row' : 'column']);
  }
  if (layoutProps.display === 'grid' && layoutProps.gridCols) {
    decls.push(['grid-template-columns', `repeat(${layoutProps.gridCols}, minmax(0, 1fr))`]);
  }
  if (layoutProps.alignment) {
    decls.push(['justify-content', MAIN_ALIGNMENT_CSS[layoutProps.alignment]]);
  }
  if (layoutProps.crossAlignment) {
    decls.push(['align-items', CROSS_ALIGNMENT_CSS[layoutProps.crossAlignment]]);
  }
  if (layoutProps.gap != null) {
    decls.push(['gap', `${layoutProps.gap}px`]);
  }
  const padding = spacingToCSS(layoutProps.padding);
  if (padding) decls.push(['padding', padding]);
  const margin = spacingToCSS(layoutProps.margin);
  if (margin) decls.push(['margin', margin]);
  const width = node.width !== undefined ? `${node.width}px` : sizeToCSS(layoutProps.width);
  if (width) decls.push(['width', width]);
  const height = node.height !== undefined ? `${node.height}px` : sizeToCSS(layoutProps.height);
  if (height) decls.push(['height', height]);
  if ((node.children ?? []).some((c) => c.type === 'freehand')) {
    decls.push(['position', 'relative']);
  }
  return decls;
}

const DOM_NON_STYLE_ATTRS = new Set([
  'alt',
  'src',
  'placeholder',
  'type',
  'value',
  'href',
  'title',
  'name',
  'id',
  'arialabel',
  'aria-label',
  'actiontype',
  'actionurl',
  'actionmessage',
  'inputtype',
  'defaultvalue',
  'disabled',
  'required',
]);

function isNonStyleAttr(key: string): boolean {
  const lower = key.toLowerCase();
  return DOM_NON_STYLE_ATTRS.has(lower) || lower.startsWith('aria-') || lower.startsWith('data-');
}

export function cssDeclarationsForNode(node: LayoutASTNode): Array<[string, string]> {
  return cssDeclarationsForLayoutProps(node.layoutProps, node);
}

function sanitizeCSSValue(val: string | number | boolean): string {
  const str = String(val);
  return str.replace(/[{};<>]/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
}

export function escapeJSString(input: string): string {
  return input
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '\\x22')
    .replace(/&/g, '\\x26')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/</g, '\\x3c')
    .replace(/>/g, '\\x3e');
}

export function styleOverrideDeclarations(
  node: LayoutASTNode,
  bindingKeys: ReadonlySet<string> | null = null
): Array<[string, string]> {
  if (!node.styleProps) return [];
  const decls: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(node.styleProps)) {
    if (isNonStyleAttr(key)) continue;
    if (bindingKeys && typeof value === 'string' && hasPropTokens(value, bindingKeys)) continue;
    const cssKey = key.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
    if (!/^[a-z0-9-]+$/.test(cssKey)) continue;
    const needsPixels = /^(font-size|border-radius|border-width|letter-spacing|padding|margin|gap)$/;
    const normalized = typeof value === 'number' && needsPixels.test(cssKey)
      ? String(value) + 'px'
      : cssKey === 'font-weight' && value === 'semibold' ? '600'
      : cssKey === 'font-weight' && value === 'medium' ? '500' : value;
    decls.push([cssKey, sanitizeCSSValue(normalized)]);
  }
  return decls;
}

export function renderCSSBlock(selector: string, decls: Array<[string, string]>): string {
  if (decls.length === 0) return '';
  const body = decls.map(([k, v]) => `  ${k}: ${v};`).join('\n');
  return `${selector} {\n${body}\n}`;
}

export function tokensToCSSVariables(tokens: DesignToken[]): string {
  if (tokens.length === 0) return '';
  const lines = tokens.map((t) => `  --${t.category}-${t.key}: ${sanitizeCSSValue(t.value)};`);
  return `:root {\n${lines.join('\n')}\n}`;
}

// ------------------------------------------------------------
// Semantic element mapping (shared by html-css and vue-sfc templates)
// ------------------------------------------------------------
export function semanticTagForNode(node: LayoutASTNode): string {
  switch (node.type) {
    case 'text':
      return 'p';
    case 'button':
      return 'button';
    case 'input':
      return 'input';
    case 'image':
      return 'img';
    case 'card':
      return 'article';
    case 'frame':
    case 'section':
      return 'section';
    case 'line':
      return 'hr';
    default:
      return 'div';
  }
}

export function escapeHTML(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/{/g, '&#123;')
    .replace(/}/g, '&#125;');
}

// ------------------------------------------------------------
// Freehand ink (Section 9 / Phase 7.7) — decorative overlay only.
// `position` is already computed (by the store, at stroke-commit time) and
function svgPathFromPoints(points: number[]): string {
  if (points.length < 4) return '';
  let d = `M ${points[0]} ${points[1]}`;
  for (let i = 2; i + 1 < points.length; i += 2) {
    d += ` L ${points[i]} ${points[i + 1]}`;
  }
  return d;
}

export function freehandOpacity(stroke: { tool: string; opacity?: number }): number {
  if (stroke.opacity != null) return stroke.opacity;
  return stroke.tool === 'highlighter' ? 0.4 : 1;
}

export function freehandJSXMarkup(node: LayoutASTNode, className: string): string {
  const pos = node.position ?? { x: 0, y: 0, width: 0, height: 0 };
  const strokes = node.strokeData ?? [];
  const paths = strokes
    .map((s) => {
      const d = svgPathFromPoints(s.points);
      if (!d) return '';
      return `      <path d="${d}" fill="none" stroke="${escapeHTML(s.color)}" strokeWidth={${s.strokeWidth}} strokeLinecap="round" strokeLinejoin="round" opacity={${freehandOpacity(s)}} />`;
    })
    .filter(Boolean)
    .join('\n');
  return `<svg className="${className}" style={{ position: 'absolute', left: ${pos.x}, top: ${pos.y}, width: ${pos.width}, height: ${pos.height}, pointerEvents: 'none', overflow: 'visible' }} viewBox="0 0 ${pos.width} ${pos.height}">
${paths}
    </svg>`;
}

export function freehandSVGMarkup(node: LayoutASTNode, className: string, indent = ''): string {
  const pos = node.position ?? { x: 0, y: 0, width: 0, height: 0 };
  const strokes = node.strokeData ?? [];
  const paths = strokes
    .map((s) => {
      const d = svgPathFromPoints(s.points);
      if (!d) return '';
      return `${indent}    <path d="${d}" fill="none" stroke="${escapeHTML(s.color)}" stroke-width="${s.strokeWidth}" stroke-linecap="round" stroke-linejoin="round" opacity="${freehandOpacity(s)}" />`;
    })
    .filter(Boolean)
    .join('\n');
  return `${indent}<svg class="${className}" ${NODE_ID_ATTR}="${escapeHTML(node.id)}" style="position:absolute; left:${pos.x}px; top:${pos.y}px; width:${pos.width}px; height:${pos.height}px; pointer-events:none; overflow:visible;" viewBox="0 0 ${pos.width} ${pos.height}" xmlns="http://www.w3.org/2000/svg">
${paths}
${indent}</svg>`;
}

export function toCamelKey(kebab: string): string {
  return kebab.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
}

export const PROP_TOKEN_RE = /\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g;

export type PropTokenPart = { kind: 'text'; value: string } | { kind: 'prop'; key: string };

export function hasPropTokens(input: string, validKeys: ReadonlySet<string>): boolean {
  const re = new RegExp(PROP_TOKEN_RE);
  let match: RegExpExecArray | null;
  while ((match = re.exec(input)) !== null) {
    if (validKeys.has(match[1])) return true;
  }
  return false;
}

export function parsePropTokenParts(input: string, validKeys: ReadonlySet<string>): PropTokenPart[] {
  const parts: PropTokenPart[] = [];
  let lastIndex = 0;
  const re = new RegExp(PROP_TOKEN_RE);
  let match: RegExpExecArray | null;
  while ((match = re.exec(input)) !== null) {
    const [full, key] = match;
    if (match.index > lastIndex) parts.push({ kind: 'text', value: input.slice(lastIndex, match.index) });
    parts.push(validKeys.has(key) ? { kind: 'prop', key } : { kind: 'text', value: full });
    lastIndex = match.index + full.length;
  }
  if (lastIndex < input.length) parts.push({ kind: 'text', value: input.slice(lastIndex) });
  return parts;
}

export function exposedPropKeySet(definition: ComponentDefinition): Set<string> {
  return new Set(definition.exposedProps.map((p) => p.key));
}

export function tsTypeForExposedProp(type: ExposedProp['type']): string {
  switch (type) {
    case 'text':
    case 'color':
      return 'string';
    case 'boolean':
      return 'boolean';
    case 'number':
      return 'number';
    default: {
      const exhaustiveCheck: never = type;
      throw new Error(`Unsupported exposed prop type "${String(exhaustiveCheck)}".`);
    }
  }
}

export function jsLiteralForPropValue(type: ExposedProp['type'], value: unknown): string {
  switch (type) {
    case 'text':
    case 'color':
      return JSON.stringify(value == null ? '' : String(value));
    case 'boolean':
      return value ? 'true' : 'false';
    case 'number': {
      const n = typeof value === 'number' ? value : Number(value ?? 0);
      return Number.isFinite(n) ? String(n) : '0';
    }
    default: {
      const exhaustiveCheck: never = type;
      throw new Error(`Unsupported exposed prop type "${String(exhaustiveCheck)}".`);
    }
  }
}

interface ResolvedInstanceProp {
  key: string;
  type: ExposedProp['type'];
  value: unknown;
}

export function resolvedInstanceProps(
  definition: ComponentDefinition,
  overrides: Record<string, unknown> | undefined
): ResolvedInstanceProp[] {
  return definition.exposedProps.map((prop) => ({
    key: prop.key,
    type: prop.type,
    value:
      overrides && Object.prototype.hasOwnProperty.call(overrides, prop.key)
        ? overrides[prop.key]
        : prop.defaultValue,
  }));
}

export function findComponentDefinition(
  ast: LayoutASTDocument,
  instanceOf: string | undefined
): ComponentDefinition | undefined {
  if (!instanceOf) return undefined;
  return ast.components.find((c) => c.id === instanceOf);
}

export function reactExprFromParts(parts: PropTokenPart[]): string {
  if (parts.length === 1 && parts[0].kind === 'prop') {
    return parts[0].key;
  }
  const body = parts
    .map((p) =>
      p.kind === 'text'
        ? p.value.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')
        : `\${${p.key}}`
    )
    .join('');
  return `\`${body}\``;
}

export function reactBindableChild(raw: string | undefined, keys: ReadonlySet<string>): string {
  const text = raw ?? '';
  if (!hasPropTokens(text, keys)) return escapeHTML(text);
  return `{${reactExprFromParts(parsePropTokenParts(text, keys))}}`;
}

export function reactBindableAttr(name: string, raw: string, keys: ReadonlySet<string>): string {
  if (!hasPropTokens(raw, keys)) return `${name}="${escapeHTML(raw)}"`;
  return `${name}={${reactExprFromParts(parsePropTokenParts(raw, keys))}}`;
}

export function resolveInputPlaceholder(node: LayoutASTNode): string {
  if (node.textContent) return node.textContent;
  if (node.styleProps?.placeholder != null) return String(node.styleProps.placeholder);
  return '';
}

export function dynamicStyleTokenEntries(
  node: LayoutASTNode,
  bindingKeys: ReadonlySet<string>,
  exprFor: (parts: PropTokenPart[]) => string
): Array<[string, string]> {
  if (!node.styleProps) return [];
  const out: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(node.styleProps)) {
    if (isNonStyleAttr(key)) continue;
    if (typeof value !== 'string' || !hasPropTokens(value, bindingKeys)) continue;
    const cssKey = toCamelKey(key.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase());
    out.push([cssKey, exprFor(parsePropTokenParts(value, bindingKeys))]);
  }
  return out;
}

/** JSX attribute list passed at a component-instance call site: concrete,
 * resolved (default merged with override) literal values — never tokens. */
export function renderReactInstanceAttrs(
  definition: ComponentDefinition,
  overrides: Record<string, unknown> | undefined
): string {
  return resolvedInstanceProps(definition, overrides)
    .map(({ key, type, value }) => {
      if (type === 'boolean') return value ? key : `${key}={false}`;
      if (type === 'number') return `${key}={${jsLiteralForPropValue(type, value)}}`;
      return `${key}=${jsLiteralForPropValue(type, value)}`;
    })
    .join(' ');
}

export const BREAKPOINT_MIN_WIDTH_PX: Record<Breakpoint, number> = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
};

export function activeBreakpoints(
  node: Pick<LayoutASTNode, 'responsive'>,
  definitionRoot?: Pick<LayoutASTNode, 'responsive'>
): Breakpoint[] {
  return BREAKPOINTS.filter((bp) => Boolean(node.responsive?.[bp] || definitionRoot?.responsive?.[bp]));
}

export function responsiveCSSBlocks(selector: string, node: LayoutASTNode, definition?: ComponentDefinition): string {
  const breakpoints = activeBreakpoints(node, definition?.root);
  const blocks: string[] = [];
  for (const bp of breakpoints) {
    const merged = definition
      ? effectiveInstanceLayoutProps(node, definition, bp)
      : effectiveLayoutProps(node, bp);
    const block = renderCSSBlock(selector, cssDeclarationsForLayoutProps(merged, node));
    if (block) blocks.push(`@media (min-width: ${BREAKPOINT_MIN_WIDTH_PX[bp]}px) {\n  ${block.split('\n').join('\n  ')}\n}`);
  }
  return blocks.join('\n\n');
}
