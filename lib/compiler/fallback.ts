import type {
  Breakpoint,
  ComponentDefinition,
  DesignToken,
  ExposedProp,
  FrameworkTarget,
  LayoutASTDocument,
  LayoutASTNode,
  LayoutProps,
  SpacingValue,
  StyleProps,
} from '@/types/ast';
import { BREAKPOINTS } from '@/types/ast';
import { isLeafNode } from '@/types/ast';
import { effectiveLayoutProps, effectiveInstanceLayoutProps } from '@/lib/ast/responsive';
import type { CompiledFile, CompilerLLMOutput } from './prompts';
import { FRAMEWORK_FILE_CONVENTIONS } from './prompts';
import { createNameAllocator, toPascalCase, toKebabCase, stableSuffix } from './naming';
import type { LineCursor, NodeLineRange } from './sourceMap';
import {
  advanceCursor,
  countNewlines,
  createLineCursor,
  NODE_ID_ATTR,
  recordNodeRange,
  seedCursorAfterHeader,
  shiftRanges,
  wholeFileRange,
} from './sourceMap';
function spacingToCSS(value: SpacingValue | undefined): string | null {
  if (value == null) return null;
  if (typeof value === 'number') return `${value}px`;
  if (value.length === 2) {
    const [vertical, horizontal] = value;
    return `${vertical}px ${horizontal}px`;
  }
  const [top, right, bottom, left] = value;
  return `${top}px ${right}px ${bottom}px ${left}px`;
}
function sizeToCSS(value: LayoutProps['width']): string | null {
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
function cssDeclarationsForLayoutProps(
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

function cssDeclarationsForNode(node: LayoutASTNode): Array<[string, string]> {
  return cssDeclarationsForLayoutProps(node.layoutProps, node);
}
function sanitizeCSSValue(val: string | number | boolean): string {
  const str = String(val);
  return str.replace(/[{};<>]/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
}

function escapeJSString(input: string): string {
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

function sanitizeActionURL(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (/[\u0000-\u001f]/.test(trimmed) || (/^[a-z][\w+.-]*:/i.test(trimmed) && !/^(?:https?|mailto|tel):/i.test(trimmed))) {
    return '#';
  }
  return trimmed;
}

function styleOverrideDeclarations(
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
function renderCSSBlock(selector: string, decls: Array<[string, string]>): string {
  if (decls.length === 0) return '';
  const body = decls.map(([k, v]) => `  ${k}: ${v};`).join('\n');
  return `${selector} {\n${body}\n}`;
}
function tokensToCSSVariables(tokens: DesignToken[]): string {
  if (tokens.length === 0) return '';
  const lines = tokens.map((t) => `  --${t.category}-${t.key}: ${sanitizeCSSValue(t.value)};`);
  return `:root {\n${lines.join('\n')}\n}`;
}
// ------------------------------------------------------------
// Semantic element mapping (shared by html-css and vue-sfc templates)
// ------------------------------------------------------------
function semanticTagForNode(node: LayoutASTNode): string {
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
function escapeHTML(input: string): string {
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
function freehandOpacity(stroke: { tool: string; opacity?: number }): number {
  if (stroke.opacity != null) return stroke.opacity;
  return stroke.tool === 'highlighter' ? 0.4 : 1;
}
function freehandJSXMarkup(node: LayoutASTNode, className: string): string {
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
function freehandSVGMarkup(node: LayoutASTNode, className: string, indent = ''): string {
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
function toCamelKey(kebab: string): string {
  return kebab.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
}
const PROP_TOKEN_RE = /\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g;
type PropTokenPart = { kind: 'text'; value: string } | { kind: 'prop'; key: string };
function hasPropTokens(input: string, validKeys: ReadonlySet<string>): boolean {
  const re = new RegExp(PROP_TOKEN_RE);
  let match: RegExpExecArray | null;
  while ((match = re.exec(input)) !== null) {
    if (validKeys.has(match[1])) return true;
  }
  return false;
}
function parsePropTokenParts(input: string, validKeys: ReadonlySet<string>): PropTokenPart[] {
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
function exposedPropKeySet(definition: ComponentDefinition): Set<string> {
  return new Set(definition.exposedProps.map((p) => p.key));
}
function tsTypeForExposedProp(type: ExposedProp['type']): string {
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
function dartTypeForExposedProp(type: ExposedProp['type']): string {
  switch (type) {
    case 'text':
    case 'color':
      return 'String';
    case 'boolean':
      return 'bool';
    case 'number':
      return 'num';
    default: {
      const exhaustiveCheck: never = type;
      throw new Error(`Unsupported exposed prop type "${String(exhaustiveCheck)}".`);
    }
  }
}
function jsLiteralForPropValue(type: ExposedProp['type'], value: unknown): string {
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
function escapeDart(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\$/g, '\\$')
    .replace(/\n/g, '\\n').replace(/\r/g, '\\r');
}

function dartLiteralForPropValue(type: ExposedProp['type'], value: unknown): string {
  switch (type) {
    case 'text':
    case 'color': {
      const s = value == null ? '' : String(value);
      return `'${escapeDart(s)}'`;
    }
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
function resolvedInstanceProps(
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
function findComponentDefinition(
  ast: LayoutASTDocument,
  instanceOf: string | undefined
): ComponentDefinition | undefined {
  if (!instanceOf) return undefined;
  return ast.components.find((c) => c.id === instanceOf);
}
function reactExprFromParts(parts: PropTokenPart[]): string {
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
function reactBindableChild(raw: string | undefined, keys: ReadonlySet<string>): string {
  const text = raw ?? '';
  if (!hasPropTokens(text, keys)) return escapeHTML(text);
  return `{${reactExprFromParts(parsePropTokenParts(text, keys))}}`;
}
function reactBindableAttr(name: string, raw: string, keys: ReadonlySet<string>): string {
  if (!hasPropTokens(raw, keys)) return `${name}="${escapeHTML(raw)}"`;
  return `${name}={${reactExprFromParts(parsePropTokenParts(raw, keys))}}`;
}
function resolveInputPlaceholder(node: LayoutASTNode): string {
  if (node.textContent) return node.textContent;
  if (node.styleProps?.placeholder != null) return String(node.styleProps.placeholder);
  return '';
}

function dynamicStyleTokenEntries(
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
/** Full `style={{ ... }}` attribute: static residual decls (as string
 * literals) plus any token-bound decls (as `props.key` expressions). Pass
 * `keys = null` for normal (non-definition) nodes to preserve prior output. */
function reactStyleAttr(
  node: LayoutASTNode,
  keys: ReadonlySet<string> | null,
  extraEntries: string[] = []
): string {
  const staticDecls = styleOverrideDeclarations(node, keys);
  const dynamicDecls = keys ? dynamicStyleTokenEntries(node, keys, reactExprFromParts) : [];
  if (staticDecls.length === 0 && dynamicDecls.length === 0 && extraEntries.length === 0) return '';
  const entries = [
    ...staticDecls.map(([k, v]) => `${toCamelKey(k)}: '${escapeJSString(v)}'`),
    ...dynamicDecls.map(([k, v]) => `${k}: ${v}`),
    ...extraEntries,
  ];
  return ` style={{ ${entries.join(', ')} }}`;
}
/** Dynamic-only `style={{ ... }}` — used by CSS-Modules definitions, where
 * static decls already live in the module stylesheet's class rule. */
function reactDynamicStyleAttr(node: LayoutASTNode, keys: ReadonlySet<string>): string {
  const dynamicDecls = dynamicStyleTokenEntries(node, keys, reactExprFromParts);
  if (dynamicDecls.length === 0) return '';
  return ` style={{ ${dynamicDecls.map(([k, v]) => `${k}: ${v}`).join(', ')} }}`;
}
/** JSX attribute list passed at a component-instance call site: concrete,
 * resolved (default merged with override) literal values — never tokens. */
function renderReactInstanceAttrs(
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
function vueExprFromParts(parts: PropTokenPart[]): string {
  if (parts.length === 1 && parts[0].kind === 'prop') return parts[0].key;
  const body = parts
    .map((p) =>
      p.kind === 'text' ? p.value.replace(/`/g, '\\`').replace(/\$\{/g, '\\${') : `\${${p.key}}`
    )
    .join('');
  return `\`${body}\``;
}
/** Vue's own mustache syntax (`{{ expr }}`) happens to match our AST token
 * convention, so mixed literal/bound text renders natively without needing a
 * wrapping expression — only the key needs a surrounding space. */
function vueBindableChild(raw: string | undefined, keys: ReadonlySet<string>): string {
  const text = raw ?? '';
  return parsePropTokenParts(text, keys)
    .map((p) => (p.kind === 'text' ? escapeHTML(p.value) : `{{ ${p.key} }}`))
    .join('');
}
function vueBindableAttr(name: string, raw: string, keys: ReadonlySet<string>): string {
  if (!hasPropTokens(raw, keys)) return `${name}="${escapeHTML(raw)}"`;
  const expr = vueExprFromParts(parsePropTokenParts(raw, keys)).replace(/"/g, '&quot;');
  return `:${name}="${expr}"`;
}
function vueLiteralAttr(key: string, type: ExposedProp['type'], value: unknown): string {
  if (type === 'boolean') return `:${key}="${value ? 'true' : 'false'}"`;
  if (type === 'number') return `:${key}="${Number(value ?? 0)}"`;
  return `${key}="${escapeHTML(value == null ? '' : String(value))}"`;
}
// ---- Dart (Flutter) expression codegen for bound strings ----
function dartExprFromParts(parts: PropTokenPart[]): string {
  return parts
    .map((p) =>
      p.kind === 'text'
        ? escapeDart(p.value)
        : `\${${p.key}}`
    )
    .join('');
}
/** Full quoted Dart string literal — static or interpolated. */
function dartBindableString(raw: string | undefined, keys: ReadonlySet<string>): string {
  const text = raw ?? '';
  if (!hasPropTokens(text, keys)) return `'${escapeDart(text)}'`;
  return `'${dartExprFromParts(parsePropTokenParts(text, keys))}'`;
}
// ---- html-css: no runtime, so definitions are documentation-only and each
// instance is inlined with concrete, resolved values (see generateHTMLCSS). ----
function substituteResolvedTokens(
  raw: string | undefined,
  values: Record<string, string>,
  keys: ReadonlySet<string>
): string {
  if (raw == null) return '';
  const re = new RegExp(PROP_TOKEN_RE);
  return raw.replace(re, (full, key: string) => (keys.has(key) ? values[key] ?? '' : full));
}
// ==============================================================
// html-css
// ==============================================================
function generateHTMLCSS(ast: LayoutASTDocument): CompilerLLMOutput {
  const convention = FRAMEWORK_FILE_CONVENTIONS['html-css'];
  const dir = convention.componentDirectory;
  const cssBlocks: string[] = [
    '*, *::before, *::after { box-sizing: border-box; }',
    'body, p { margin: 0; }',
    'body { font: 16px/1.5 system-ui, sans-serif; }',
    'button, input { font: inherit; }',
    'button { border: 0; align-items: center; justify-content: center; }',
  ];
  const emittedSelectors = new Set<string>();
  function uniqueClass(base: string, id: string) {
    if (!emittedSelectors.has(base)) return base;
    const candidate = base + '-' + stableSuffix(id);
    let name = candidate;
    let suffix = 2;
    while (emittedSelectors.has(name)) name = candidate + '-' + suffix++;
    return name;
  }
  const rootVars = tokensToCSSVariables(ast.tokens);
  if (rootVars) cssBlocks.push(rootVars);
  function pushCSSBlock(className: string, decls: Array<[string, string]>): void {
    if (emittedSelectors.has(className)) return;
    const block = renderCSSBlock(`.${className}`, decls);
    if (block) {
      emittedSelectors.add(className);
      cssBlocks.push(block);
    }
  }
  const emittedResponsiveSelectors = new Set<string>();
  function renderResolvedInstance(
    node: LayoutASTNode,
    values: Record<string, string>,
    keys: ReadonlySet<string>,
    instancePrefix: string,
    depth: number,
    instanceRootNode: LayoutASTNode,
    cursor: LineCursor,
    ranges: NodeLineRange[],
    instanceNode?: LayoutASTNode,
    targetDefForResponsive?: ComponentDefinition
  ): string {
    const startLine = cursor.line;
    const indent = '  '.repeat(depth);
    const className = uniqueClass(instancePrefix + "-" + toKebabCase(node.name), node.id);
    let result: string;
    if (node.type === 'freehand') {
      result = freehandSVGMarkup(node, className, indent);
    } else {
      const tag = semanticTagForNode(node);
      pushCSSBlock(className, [...cssDeclarationsForNode(node), ...styleOverrideDeclarations(node, keys)]);
      const responsiveBlock =
        node === instanceRootNode
          ? responsiveCSSBlocks(`.${className}`, instanceNode!, targetDefForResponsive!)
          : responsiveCSSBlocks(`.${className}`, node);
      if (responsiveBlock && !emittedResponsiveSelectors.has(className)) {
        emittedResponsiveSelectors.add(className);
        cssBlocks.push(responsiveBlock);
      }
      if (node.type === 'image') {
        const alt = node.styleProps?.alt
          ? substituteResolvedTokens(String(node.styleProps.alt), values, keys)
          : node.name;
        const src = node.styleProps?.src ? substituteResolvedTokens(String(node.styleProps.src), values, keys) : '';
        result = `${indent}<img class="${className}" ${NODE_ID_ATTR}="${escapeHTML(node.id)}" src="${escapeHTML(src)}" alt="${escapeHTML(alt)}" />`;
      } else if (node.type === 'input') {
        const inputType = escapeHTML(String(node.styleProps?.inputType || 'text'));
        const placeholder = substituteResolvedTokens(
          String(node.styleProps?.placeholder || resolveInputPlaceholder(node)),
          values,
          keys
        );
        const defVal = substituteResolvedTokens(String(node.styleProps?.defaultValue || ''), values, keys);
        const disabled = node.styleProps?.disabled ? ' disabled' : '';
        const required = node.styleProps?.required ? ' required' : '';
        result = `${indent}<input class="${className}" ${NODE_ID_ATTR}="${escapeHTML(node.id)}" type="${inputType}" placeholder="${escapeHTML(placeholder)}" value="${escapeHTML(defVal)}"${disabled}${required} />`;
      } else if (node.type === 'button') {
        const content = substituteResolvedTokens(node.textContent || 'Button', values, keys);
        const disabled = node.styleProps?.disabled ? ' disabled' : '';
        let actionAttr = '';
        if (node.styleProps?.actionType === 'url' && node.styleProps?.actionUrl) {
          const safeUrl = sanitizeActionURL(String(node.styleProps.actionUrl));
          actionAttr = ` onclick="window.open('${escapeJSString(safeUrl)}', '_blank')"`;
        } else if (node.styleProps?.actionType === 'alert' && node.styleProps?.actionMessage) {
          actionAttr = ` onclick="alert('${escapeJSString(String(node.styleProps.actionMessage))}')"`;
        }
        result = `${indent}<button class="${className}" ${NODE_ID_ATTR}="${escapeHTML(node.id)}" type="button"${actionAttr}${disabled}>${escapeHTML(content)}</button>`;
      } else if (isLeafNode(node)) {
        const content = substituteResolvedTokens(node.textContent, values, keys);
        result = `${indent}<${tag} class="${className}" ${NODE_ID_ATTR}="${escapeHTML(node.id)}">${escapeHTML(content)}</${tag}>`;
      } else {
        advanceCursor(cursor, `${indent}<${tag} class="${className}" ${NODE_ID_ATTR}="${escapeHTML(node.id)}">\n`);
        const childNodes = node.children ?? [];
        const childStrings = childNodes.map((child, i) => {
          const s = renderResolvedInstance(
            child,
            values,
            keys,
            instancePrefix,
            depth + 1,
            instanceRootNode,
            cursor,
            ranges
          );
          if (i < childNodes.length - 1) advanceCursor(cursor, '\n');
          return s;
        });
        const children = childStrings.join('\n');
        result = `${indent}<${tag} class="${className}" ${NODE_ID_ATTR}="${escapeHTML(node.id)}">\n${children}\n${indent}</${tag}>`;
      }
    }
    cursor.line = startLine + countNewlines(result);
    recordNodeRange(ranges, startLine, node.id, result);
    return result;
  }
  function renderNode(node: LayoutASTNode, depth: number, cursor: LineCursor, ranges: NodeLineRange[]): string {
    const startLine = cursor.line;
    const indent = '  '.repeat(depth);
    let result: string;
    if (node.type === 'component-instance') {
      const targetDef = findComponentDefinition(ast, node.instanceOf);
      if (targetDef) {
        const keys = exposedPropKeySet(targetDef);
        const values: Record<string, string> = {};
        for (const { key, value } of resolvedInstanceProps(targetDef, node.propOverrides)) {
          values[key] = value == null ? '' : String(value);
        }
        const instancePrefix = `${toKebabCase(node.name || targetDef.name)}-${toKebabCase(node.id.slice(0, 6))}`;
        const commentLine = `${indent}<!-- component: ${escapeHTML(targetDef.name)} -->\n`;
        advanceCursor(cursor, commentLine);
        const markup = renderResolvedInstance(
          targetDef.root,
          values,
          keys,
          instancePrefix,
          depth,
          targetDef.root,
          cursor,
          ranges,
          node,
          targetDef
        );
        result = `${indent}<!-- component: ${escapeHTML(targetDef.name)} -->\n${markup}`;
      } else {
        result = `${indent}<!-- unresolved component instance: ${escapeHTML(String(node.instanceOf ?? ''))} -->`;
      }
    } else {
      const className = uniqueClass(toKebabCase(node.name), node.id);
      if (node.type === 'freehand') {
        result = freehandSVGMarkup(node, className, indent);
      } else {
        const tag = semanticTagForNode(node);
        const decls = [...cssDeclarationsForNode(node), ...styleOverrideDeclarations(node)];
        pushCSSBlock(className, decls);
        const responsiveBlock = responsiveCSSBlocks(`.${className}`, node);
        if (responsiveBlock) cssBlocks.push(responsiveBlock);
        if (node.type === 'image') {
          const alt = node.styleProps?.alt ? String(node.styleProps.alt) : node.name;
          const src = node.styleProps?.src ? String(node.styleProps.src) : '';
          result = `${indent}<img class="${className}" ${NODE_ID_ATTR}="${escapeHTML(node.id)}" src="${escapeHTML(src)}" alt="${escapeHTML(alt)}" />`;
        } else if (node.type === 'input') {
          const inputType = escapeHTML(String(node.styleProps?.inputType || 'text'));
          const placeholder = escapeHTML(
            String(node.styleProps?.placeholder || resolveInputPlaceholder(node))
          );
          const defVal = escapeHTML(String(node.styleProps?.defaultValue || ''));
          const disabled = node.styleProps?.disabled ? ' disabled' : '';
          const required = node.styleProps?.required ? ' required' : '';
          result = `${indent}<input class="${className}" ${NODE_ID_ATTR}="${escapeHTML(node.id)}" type="${inputType}" placeholder="${placeholder}" value="${defVal}"${disabled}${required} />`;
        } else if (node.type === 'button') {
          const content = node.textContent ? escapeHTML(node.textContent) : 'Button';
          const disabled = node.styleProps?.disabled ? ' disabled' : '';
          let actionAttr = '';
          if (node.styleProps?.actionType === 'url' && node.styleProps?.actionUrl) {
            const safeUrl = sanitizeActionURL(String(node.styleProps.actionUrl));
            actionAttr = ` onclick="window.open('${escapeJSString(safeUrl)}', '_blank')"`;
          } else if (node.styleProps?.actionType === 'alert' && node.styleProps?.actionMessage) {
            actionAttr = ` onclick="alert('${escapeJSString(String(node.styleProps.actionMessage))}')"`;
          }
          result = `${indent}<button class="${className}" ${NODE_ID_ATTR}="${escapeHTML(node.id)}" type="button"${actionAttr}${disabled}>${content}</button>`;
        } else if (isLeafNode(node)) {
          const content = node.textContent ? escapeHTML(node.textContent) : '';
          result = `${indent}<${tag} class="${className}" ${NODE_ID_ATTR}="${escapeHTML(node.id)}">${content}</${tag}>`;
        } else {
          advanceCursor(cursor, `${indent}<${tag} class="${className}" ${NODE_ID_ATTR}="${escapeHTML(node.id)}">\n`);
          const childNodes = node.children ?? [];
          const childStrings = childNodes.map((child, i) => {
            const s = renderNode(child, depth + 1, cursor, ranges);
            if (i < childNodes.length - 1) advanceCursor(cursor, '\n');
            return s;
          });
          const children = childStrings.join('\n');
          result = `${indent}<${tag} class="${className}" ${NODE_ID_ATTR}="${escapeHTML(node.id)}">\n${children}\n${indent}</${tag}>`;
        }
      }
    }
    cursor.line = startLine + countNewlines(result);
    recordNodeRange(ranges, startLine, node.id, result);
    return result;
  }
  const headerPrefix = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHTML(ast.metadata.title)}</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
`;
  const htmlRanges: NodeLineRange[] = [];
  const htmlCursor = seedCursorAfterHeader(headerPrefix);
  const bodyMarkup = renderNode(ast.root, 2, htmlCursor, htmlRanges);
  const html = `${headerPrefix}${bodyMarkup}
</body>
</html>
`;
  const css = cssBlocks.join('\n\n') + '\n';
  return {
    entryFile: convention.rootFileName,
    files: [
      { path: convention.rootFileName, content: html, nodeLineRanges: htmlRanges },
      { path: 'styles.css', content: css },
    ],
  };
}
function generateReactCSSModules(ast: LayoutASTDocument): CompilerLLMOutput {
  const convention = FRAMEWORK_FILE_CONVENTIONS['react-css-modules'];
  const dir = convention.componentDirectory;
  const files: CompiledFile[] = [];
  const allocate = createNameAllocator();
  const tokensCSS = tokensToCSSVariables(ast.tokens);
  if (tokensCSS) {
    files.push({ path: `${dir}/tokens.css`, content: tokensCSS + '\n' });
  }
  const definitionNameById = new Map<string, string>();
  for (const definition of ast.components) {
    definitionNameById.set(definition.id, allocate(definition));
  }
  function renderDefinitionBody(
    node: LayoutASTNode,
    keys: ReadonlySet<string>,
    imports: Set<string>,
    cssRules: string[],
    idx: { n: number },
    cursor: LineCursor,
    ranges: NodeLineRange[]
  ): string {
    const startLine = cursor.line;
    let result: string;
    if (node.type === 'freehand') {
      result = freehandJSXMarkup(node, 'freehand-ink');
    } else if (node.type === 'component-instance' && findComponentDefinition(ast, node.instanceOf)) {
      const targetDef = findComponentDefinition(ast, node.instanceOf)!;
      const compName = definitionNameById.get(targetDef.id)!;
      imports.add(compName);
      const attrs = renderReactInstanceAttrs(targetDef, node.propOverrides);
      const instanceClass = `vi${stableSuffix(node.id)}`;
      const decls = cssDeclarationsForLayoutProps(effectiveInstanceLayoutProps(node, targetDef, null), node);
      const instanceBlock = renderCSSBlock(`.${instanceClass}`, decls);
      const instanceResponsive = responsiveCSSBlocks(`.${instanceClass}`, node, targetDef);
      if (instanceBlock) cssRules.push(instanceBlock);
      if (instanceResponsive) cssRules.push(instanceResponsive);
      result = `<${compName}${attrs ? ' ' + attrs : ''} className={styles.${instanceClass}} />`;
    } else {
      const cls = `n${idx.n++}`;
      const staticDecls = [...cssDeclarationsForNode(node), ...styleOverrideDeclarations(node, keys)];
      const cssBlock = renderCSSBlock(`.${cls}`, staticDecls);
      if (cssBlock) cssRules.push(cssBlock);
      const responsiveBlock = responsiveCSSBlocks(`.${cls}`, node);
      if (responsiveBlock) cssRules.push(responsiveBlock);
      const dynamicStyle = reactDynamicStyleAttr(node, keys);
      if (node.type === 'image') {
        const alt = node.styleProps?.alt ? String(node.styleProps.alt) : node.name;
        const src = node.styleProps?.src ? String(node.styleProps.src) : '';
        result = `<img className={styles.${cls}}${dynamicStyle} ${reactBindableAttr('src', src, keys)} ${reactBindableAttr('alt', alt, keys)} />`;
      } else if (node.type === 'input') {
        result = `<input className={styles.${cls}}${dynamicStyle} type="text" ${reactBindableAttr('placeholder', resolveInputPlaceholder(node), keys)} />`;
      } else if (node.type === 'button') {
        result = `<button className={styles.${cls}}${dynamicStyle}>${reactBindableChild(node.textContent, keys)}</button>`;
      } else if (isLeafNode(node)) {
        result = `<p className={styles.${cls}}${dynamicStyle}>${reactBindableChild(node.textContent, keys)}</p>`;
      } else {
        advanceCursor(cursor, `<div className={styles.${cls}}${dynamicStyle}>\n`);
        const childNodes = node.children ?? [];
        const childStrings = childNodes.map((child, i) => {
          const childInner = renderDefinitionBody(child, keys, imports, cssRules, idx, cursor, ranges);
          if (i < childNodes.length - 1) advanceCursor(cursor, '\n');
          return `      ${childInner}`;
        });
        const children = childStrings.join('\n');
        result = `<div className={styles.${cls}}${dynamicStyle}>\n${children}\n    </div>`;
      }
    }
    cursor.line = startLine + countNewlines(result);
    recordNodeRange(ranges, startLine, node.id, result);
    return result;
  }
  function renderComponentDefinitionFile(definition: ComponentDefinition): void {
    const defName = definitionNameById.get(definition.id)!;
    const keys = exposedPropKeySet(definition);
    const imports = new Set<string>();
    const cssRules: string[] = [];
    const bodyRanges: NodeLineRange[] = [];
    const bodyCursor = createLineCursor(1);
    const rawJsx = renderDefinitionBody(definition.root, keys, imports, cssRules, { n: 0 }, bodyCursor, bodyRanges);
    const jsx = rawJsx.replace(
      /className=\{styles\.([^}]+)\}/,
      (_match, existing) => `className={\`\${styles.${existing}}\${className ? ' ' + className : ''}\`}`
    );
    const propsIface = `export interface ${defName}Props {\n${definition.exposedProps
      .map((p) => `  ${p.key}?: ${tsTypeForExposedProp(p.type)};`)
      .join('\n')}${definition.exposedProps.length > 0 ? '\n' : ''}  style?: React.CSSProperties;\n  className?: string;\n}`;
    const destructure = [
      ...definition.exposedProps.map((p) => `${p.key} = ${jsLiteralForPropValue(p.type, p.defaultValue)}`),
      'style',
      'className',
    ].join(', ');
    const paramList = `{ ${destructure} }: ${defName}Props`;
    const importLines = [
      `import styles from './${defName}.module.css';`,
      ...Array.from(imports).map((name) => `import ${name} from '../symbols/${name}';`),
    ].join('\n');
    const header = `${importLines}\n${propsIface}
export default function ${defName}(${paramList}) {
  return (
    `;
    const fileRanges = shiftRanges(bodyRanges, countNewlines(header));
    files.push({
      path: `${dir}/symbols/${defName}.tsx`,
      content: `${header}${jsx}
  );
}
`,
      nodeLineRanges: fileRanges,
    });
    files.push({
      path: `${dir}/symbols/${defName}.module.css`,
      content: (tokensCSS ? `@import '../tokens.css';\n\n` : '') + (cssRules.join('\n\n') || '.n0 {\n}') + '\n',
    });
  }
  for (const definition of ast.components) {
    renderComponentDefinitionFile(definition);
  }
  function renderNode(node: LayoutASTNode): { componentName: string; jsxTag: string } {
    if (node.type === 'component-instance') {
      const targetDef = findComponentDefinition(ast, node.instanceOf);
      if (targetDef) {
        const compName = definitionNameById.get(targetDef.id)!;
        const wrapperName = allocate(node);
        const attrs = renderReactInstanceAttrs(targetDef, node.propOverrides);
        const instanceClass = `vi${stableSuffix(node.id)}`;
        const decls = cssDeclarationsForLayoutProps(effectiveInstanceLayoutProps(node, targetDef, null), node);
        const instanceResponsive = responsiveCSSBlocks(`.${instanceClass}`, node, targetDef);
        const cssContent =
          (tokensCSS ? `@import './tokens.css';\n\n` : '') +
          (renderCSSBlock(`.${instanceClass}`, decls) || `.${instanceClass} {\n}`) +
          (instanceResponsive ? '\n\n' + instanceResponsive : '') +
          '\n';
        files.push({
          path: `${dir}/${wrapperName}.module.css`,
          content: cssContent,
        });
        const wrapperContent = `import ${compName} from './symbols/${compName}';
import styles from './${wrapperName}.module.css';
export interface ${wrapperName}Props {}
export default function ${wrapperName}(_props: ${wrapperName}Props) {
  return <${compName}${attrs ? ' ' + attrs : ''} className={styles.${instanceClass}} />;
}
`;
        files.push({
          path: `${dir}/${wrapperName}.tsx`,
          content: wrapperContent,
          nodeLineRanges: wholeFileRange(node.id, wrapperContent),
        });
        return { componentName: wrapperName, jsxTag: wrapperName };
      }
    }
    const componentName = allocate(node);
    if (node.type === 'freehand') {
      const jsxBody = freehandJSXMarkup(node, 'freehand-ink');
      const freehandContent = `export interface ${componentName}Props {}
export default function ${componentName}(_props: ${componentName}Props) {
  return (
    ${jsxBody}
  );
}
`;
      files.push({
        path: `${dir}/${componentName}.tsx`,
        content: freehandContent,
        nodeLineRanges: wholeFileRange(node.id, freehandContent),
      });
      return { componentName, jsxTag: componentName };
    }
    const decls = [...cssDeclarationsForNode(node), ...styleOverrideDeclarations(node)];
    const cssBlock = renderCSSBlock('.root', decls);
    const responsiveBlock = responsiveCSSBlocks('.root', node);
    const cssContent =
      (tokensCSS ? `@import './tokens.css';\n\n` : '') +
      (cssBlock || '.root {\n}') +
      (responsiveBlock ? '\n\n' + responsiveBlock : '') +
      '\n';
    files.push({
      path: `${dir}/${componentName}.module.css`,
      content: cssContent,
    });
    let jsxBody: string;
    if (node.type === 'image') {
      const alt = node.styleProps?.alt ? String(node.styleProps.alt) : node.name;
      const src = node.styleProps?.src ? String(node.styleProps.src) : '';
      jsxBody = `<img className={styles.root} src="${escapeHTML(src)}" alt="${escapeHTML(alt)}" />`;
    } else if (node.type === 'input') {
      const placeholder = escapeHTML(resolveInputPlaceholder(node));
      jsxBody = `<input className={styles.root} type="text" placeholder="${placeholder}" />`;
    } else if (node.type === 'button') {
      jsxBody = `<button className={styles.root}>${escapeHTML(node.textContent ?? '')}</button>`;
    } else if (isLeafNode(node)) {
      jsxBody = `<p className={styles.root}>${escapeHTML(node.textContent ?? '')}</p>`;
    } else {
      const childrenResults = (node.children ?? []).map((child) => renderNode(child));
      const childTags = childrenResults.map((c) => `      <${c.jsxTag} />`).join('\n');
      jsxBody = `<div className={styles.root}>\n${childTags}\n    </div>`;
      const imports = childrenResults
        .map((c) => `import ${c.componentName} from './${c.componentName}';`)
        .join('\n');
      const containerContent = `${imports ? imports + '\n' : ''}import styles from './${componentName}.module.css';
export interface ${componentName}Props {}
export default function ${componentName}(_props: ${componentName}Props) {
  return (
    ${jsxBody}
  );
}
`;
      files.push({
        path: `${dir}/${componentName}.tsx`,
        content: containerContent,
        nodeLineRanges: wholeFileRange(node.id, containerContent),
      });
      return { componentName, jsxTag: componentName };
    }
    const leafContent = `import styles from './${componentName}.module.css';
export interface ${componentName}Props {}
export default function ${componentName}(_props: ${componentName}Props) {
  return (
    ${jsxBody}
  );
}
`;
    files.push({
      path: `${dir}/${componentName}.tsx`,
      content: leafContent,
      nodeLineRanges: wholeFileRange(node.id, leafContent),
    });
    return { componentName, jsxTag: componentName };
  }
  const { componentName: rootName } = renderNode(ast.root);
  const rootFileIndex = files.findIndex((f) => f.path === `${dir}/${rootName}.tsx`);
  const rootCSSIndex = files.findIndex((f) => f.path === `${dir}/${rootName}.module.css`);
  if (rootFileIndex !== -1) {
    files[rootFileIndex] = {
      path: `${dir}/Layout.tsx`,
      content: files[rootFileIndex].content
        .replace(new RegExp(`${rootName}.module.css`, 'g'), 'Layout.module.css')
        .replace(new RegExp(`${rootName}Props`, 'g'), 'LayoutProps')
        .replace(`export default function ${rootName}`, 'export default function Layout'),
      nodeLineRanges: files[rootFileIndex].nodeLineRanges,
    };
  }
  if (rootCSSIndex !== -1) {
    files[rootCSSIndex] = { path: `${dir}/Layout.module.css`, content: files[rootCSSIndex].content };
  }
  return {
    entryFile: `${dir}/Layout.tsx`,
    files,
  };
}
function tailwindClassesForLayoutProps(layoutProps: LayoutProps, node: LayoutASTNode): string[] {
  const classes: string[] = [];
  if (layoutProps.display === 'flex') {
    classes.push('flex', layoutProps.direction === 'row' ? 'flex-row' : 'flex-col');
  } else if (layoutProps.display === 'grid') {
    classes.push('grid');
    if (layoutProps.gridCols) classes.push(`grid-cols-${layoutProps.gridCols}`);
  } else {
    classes.push('block');
  }
  const mainMap: Record<NonNullable<LayoutProps['alignment']>, string> = {
    start: 'justify-start',
    center: 'justify-center',
    end: 'justify-end',
    between: 'justify-between',
    around: 'justify-around',
  };
  if (layoutProps.alignment) classes.push(mainMap[layoutProps.alignment]);
  const crossMap: Record<NonNullable<LayoutProps['crossAlignment']>, string> = {
    start: 'items-start',
    center: 'items-center',
    end: 'items-end',
    stretch: 'items-stretch',
  };
  if (layoutProps.crossAlignment) classes.push(crossMap[layoutProps.crossAlignment]);
  if (layoutProps.gap != null) classes.push(`gap-[${layoutProps.gap}px]`);
  const padding = layoutProps.padding;
  if (padding != null) {
    if (typeof padding === 'number') classes.push(`p-[${padding}px]`);
    else if (padding.length === 2) classes.push(`py-[${padding[0]}px]`, `px-[${padding[1]}px]`);
    else classes.push(`pt-[${padding[0]}px]`, `pr-[${padding[1]}px]`, `pb-[${padding[2]}px]`, `pl-[${padding[3]}px]`);
  }
  const margin = layoutProps.margin;
  if (margin != null) {
    if (typeof margin === 'number') classes.push(`m-[${margin}px]`);
    else if (margin.length === 2) classes.push(`my-[${margin[0]}px]`, `mx-[${margin[1]}px]`);
    else classes.push(`mt-[${margin[0]}px]`, `mr-[${margin[1]}px]`, `mb-[${margin[2]}px]`, `ml-[${margin[3]}px]`);
  }
  if (layoutProps.width === 'full') classes.push('w-full');
  else if (layoutProps.width === 'auto') classes.push('w-auto');
  else if (typeof layoutProps.width === 'number') classes.push(`w-[${layoutProps.width}px]`);
  if (layoutProps.height === 'full') classes.push('h-full');
  else if (layoutProps.height === 'auto') classes.push('h-auto');
  else if (typeof layoutProps.height === 'number') classes.push(`h-[${layoutProps.height}px]`);
  if ((node.children ?? []).some((c) => c.type === 'freehand')) classes.push('relative');
  return classes;
}
function tailwindClassesForNode(node: LayoutASTNode): string[] {
  return tailwindClassesForLayoutProps(node.layoutProps, node);
}
function instancePlacementStyleEntries(instanceNode: LayoutASTNode): string[] {
  const props = effectiveLayoutProps(instanceNode, null);
  const entries: string[] = [];
  const padding = spacingToCSS(props.padding);
  if (padding) entries.push(`padding: '${padding}'`);
  const margin = spacingToCSS(props.margin);
  if (margin) entries.push(`margin: '${margin}'`);
  const width = sizeToCSS(props.width);
  if (width) entries.push(`width: '${width}'`);
  const height = sizeToCSS(props.height);
  if (height) entries.push(`height: '${height}'`);
  return entries;
}
const BREAKPOINT_MIN_WIDTH_PX: Record<Breakpoint, number> = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
};
function activeBreakpoints(
  node: Pick<LayoutASTNode, 'responsive'>,
  definitionRoot?: Pick<LayoutASTNode, 'responsive'>
): Breakpoint[] {
  return BREAKPOINTS.filter((bp) => Boolean(node.responsive?.[bp] || definitionRoot?.responsive?.[bp]));
}
function responsiveTailwindClasses(node: LayoutASTNode, definition?: ComponentDefinition): string {
  const breakpoints = activeBreakpoints(node, definition?.root);
  const runs: string[] = [];
  for (const bp of breakpoints) {
    const merged = definition
      ? effectiveInstanceLayoutProps(node, definition, bp)
      : effectiveLayoutProps(node, bp);
    runs.push(...tailwindClassesForLayoutProps(merged, node).map((c) => `${bp}:${c}`));
  }
  return runs.join(' ');
}
function responsiveCSSBlocks(selector: string, node: LayoutASTNode, definition?: ComponentDefinition): string {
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
function generateReactTailwind(ast: LayoutASTDocument): CompilerLLMOutput {
  const convention = FRAMEWORK_FILE_CONVENTIONS['react-tailwind'];
  const dir = convention.componentDirectory;
  const files: CompiledFile[] = [];
  const allocate = createNameAllocator();
  const tokensCSS = tokensToCSSVariables(ast.tokens);
  if (tokensCSS) {
    files.push({ path: 'app/globals.css', content: tokensCSS + '\n' });
  }
  const definitionNameById = new Map<string, string>();
  for (const definition of ast.components) {
    definitionNameById.set(definition.id, allocate(definition));
  }
  function renderDefinitionBody(
    node: LayoutASTNode,
    keys: ReadonlySet<string>,
    imports: Set<string>,
    cursor: LineCursor,
    ranges: NodeLineRange[],
    isRoot = false
  ): string {
    const startLine = cursor.line;
    let result: string;
    if (node.type === 'freehand') {
      result = freehandJSXMarkup(node, 'freehand-ink');
    } else if (node.type === 'component-instance' && findComponentDefinition(ast, node.instanceOf)) {
      const targetDef = findComponentDefinition(ast, node.instanceOf)!;
      const compName = definitionNameById.get(targetDef.id)!;
      imports.add(compName);
      const attrs = renderReactInstanceAttrs(targetDef, node.propOverrides);
      const placementEntries = instancePlacementStyleEntries(node);
      const styleAttr = placementEntries.length > 0 ? ` style={{ ${placementEntries.join(', ')} }}` : '';
      result = `<${compName}${attrs ? ' ' + attrs : ''}${styleAttr} />`;
    } else {
      const classNames = [tailwindClassesForNode(node).join(' '), responsiveTailwindClasses(node)]
        .filter(Boolean)
        .join(' ');
      const styleAttr = reactStyleAttr(node, keys, isRoot ? ['...style'] : []);
      if (node.type === 'image') {
        const alt = node.styleProps?.alt ? String(node.styleProps.alt) : node.name;
        const src = node.styleProps?.src ? String(node.styleProps.src) : '';
        result = `<img className="${classNames}"${styleAttr} ${reactBindableAttr('src', src, keys)} ${reactBindableAttr('alt', alt, keys)} />`;
      } else if (node.type === 'input') {
        result = `<input className="${classNames}"${styleAttr} type="text" ${reactBindableAttr('placeholder', resolveInputPlaceholder(node), keys)} />`;
      } else if (node.type === 'button') {
        result = `<button className="${classNames}"${styleAttr}>${reactBindableChild(node.textContent, keys)}</button>`;
      } else if (isLeafNode(node)) {
        result = `<p className="${classNames}"${styleAttr}>${reactBindableChild(node.textContent, keys)}</p>`;
      } else {
        advanceCursor(cursor, `<div className="${classNames}"${styleAttr}>\n`);
        const childNodes = node.children ?? [];
        const childStrings = childNodes.map((child, i) => {
          const inner = renderDefinitionBody(child, keys, imports, cursor, ranges);
          if (i < childNodes.length - 1) advanceCursor(cursor, '\n');
          return `      ${inner}`;
        });
        const children = childStrings.join('\n');
        result = `<div className="${classNames}"${styleAttr}>\n${children}\n    </div>`;
      }
    }
    cursor.line = startLine + countNewlines(result);
    recordNodeRange(ranges, startLine, node.id, result);
    return result;
  }
  function renderComponentDefinitionFile(definition: ComponentDefinition): void {
    const defName = definitionNameById.get(definition.id)!;
    const keys = exposedPropKeySet(definition);
    const imports = new Set<string>();
    const bodyRanges: NodeLineRange[] = [];
    const bodyCursor = createLineCursor(1);
    const jsx = renderDefinitionBody(definition.root, keys, imports, bodyCursor, bodyRanges, true);
    const propsIface = `export interface ${defName}Props {\n${definition.exposedProps
      .map((p) => `  ${p.key}?: ${tsTypeForExposedProp(p.type)};`)
      .join('\n')}${definition.exposedProps.length > 0 ? '\n' : ''}  style?: React.CSSProperties;\n}`;
    const destructure = [
      ...definition.exposedProps.map((p) => `${p.key} = ${jsLiteralForPropValue(p.type, p.defaultValue)}`),
      'style',
    ].join(', ');
    const paramList = `{ ${destructure} }: ${defName}Props`;
    const importLines = Array.from(imports)
      .map((name) => `import ${name} from './${name}';`)
      .join('\n');
    const header = `${importLines ? importLines + '\n' : ''}${propsIface}
export default function ${defName}(${paramList}) {
  return (
    `;
    const fileRanges = shiftRanges(bodyRanges, countNewlines(header));
    files.push({
      path: `${dir}/symbols/${defName}.tsx`,
      content: `${header}${jsx}
  );
}
`,
      nodeLineRanges: fileRanges,
    });
  }
  for (const definition of ast.components) {
    renderComponentDefinitionFile(definition);
  }
  function renderNode(node: LayoutASTNode): string {
    if (node.type === 'component-instance') {
      const targetDef = findComponentDefinition(ast, node.instanceOf);
      if (targetDef) {
        const compName = definitionNameById.get(targetDef.id)!;
        const wrapperName = allocate(node);
        const attrs = renderReactInstanceAttrs(targetDef, node.propOverrides);
        const placementEntries = instancePlacementStyleEntries(node);
        const styleAttr = placementEntries.length > 0 ? ` style={{ ${placementEntries.join(', ')} }}` : '';
        const wrapperContent = `import ${compName} from './symbols/${compName}';
export interface ${wrapperName}Props {}
export default function ${wrapperName}(_props: ${wrapperName}Props) {
  return <${compName}${attrs ? ' ' + attrs : ''}${styleAttr} />;
}
`;
        files.push({
          path: `${dir}/${wrapperName}.tsx`,
          content: wrapperContent,
          nodeLineRanges: wholeFileRange(node.id, wrapperContent),
        });
        return wrapperName;
      }
    }
    const componentName = allocate(node);
    if (node.type === 'freehand') {
      const jsxBody = freehandJSXMarkup(node, 'freehand-ink');
      const freehandContent = `export interface ${componentName}Props {}
export default function ${componentName}(_props: ${componentName}Props) {
  return (
    ${jsxBody}
  );
}
`;
      files.push({
        path: `${dir}/${componentName}.tsx`,
        content: freehandContent,
        nodeLineRanges: wholeFileRange(node.id, freehandContent),
      });
      return componentName;
    }
    const classNames = [tailwindClassesForNode(node).join(' '), responsiveTailwindClasses(node)]
      .filter(Boolean)
      .join(' ');
    const styleAttr = reactStyleAttr(node, null);
    let jsxBody: string;
    if (node.type === 'image') {
      const alt = node.styleProps?.alt ? String(node.styleProps.alt) : node.name;
      const src = node.styleProps?.src ? String(node.styleProps.src) : '';
      jsxBody = `<img className="${classNames}"${styleAttr} src="${escapeHTML(src)}" alt="${escapeHTML(alt)}" />`;
    } else if (node.type === 'input') {
      const placeholder = escapeHTML(resolveInputPlaceholder(node));
      jsxBody = `<input className="${classNames}"${styleAttr} type="text" placeholder="${placeholder}" />`;
    } else if (node.type === 'button') {
      jsxBody = `<button className="${classNames}"${styleAttr}>${escapeHTML(node.textContent ?? '')}</button>`;
    } else if (isLeafNode(node)) {
      jsxBody = `<p className="${classNames}"${styleAttr}>${escapeHTML(node.textContent ?? '')}</p>`;
    } else {
      const childComponentNames = (node.children ?? []).map((child) => renderNode(child));
      const childTags = childComponentNames.map((name) => `      <${name} />`).join('\n');
      const imports = childComponentNames.map((name) => `import ${name} from './${name}';`).join('\n');
      const containerContent = `${imports ? imports + '\n' : ''}export interface ${componentName}Props {}
export default function ${componentName}(_props: ${componentName}Props) {
  return (
    <div className="${classNames}"${styleAttr}>
${childTags}
    </div>
  );
}
`;
      files.push({
        path: `${dir}/${componentName}.tsx`,
        content: containerContent,
        nodeLineRanges: wholeFileRange(node.id, containerContent),
      });
      return componentName;
    }
    const leafContent = `export interface ${componentName}Props {}
export default function ${componentName}(_props: ${componentName}Props) {
  return (
    ${jsxBody}
  );
}
`;
    files.push({
      path: `${dir}/${componentName}.tsx`,
      content: leafContent,
      nodeLineRanges: wholeFileRange(node.id, leafContent),
    });
    return componentName;
  }
  const rootName = renderNode(ast.root);
  const rootFileIndex = files.findIndex((f) => f.path === `${dir}/${rootName}.tsx`);
  if (rootFileIndex !== -1) {
    files[rootFileIndex] = {
      path: `${dir}/Layout.tsx`,
      content: files[rootFileIndex].content
        .replace(new RegExp(`${rootName}Props`, 'g'), 'LayoutProps')
        .replace(`export default function ${rootName}`, 'export default function Layout'),
      nodeLineRanges: files[rootFileIndex].nodeLineRanges,
    };
  }
  return {
    entryFile: `${dir}/Layout.tsx`,
    files,
  };
}
function generateVueSFC(ast: LayoutASTDocument): CompilerLLMOutput {
  const convention = FRAMEWORK_FILE_CONVENTIONS['vue-sfc'];
  const dir = convention.componentDirectory;
  const files: CompiledFile[] = [];
  const allocate = createNameAllocator();
  const tokensCSS = tokensToCSSVariables(ast.tokens);
  if (tokensCSS) {
    files.push({ path: `${dir}/tokens.css`, content: tokensCSS + '\n' });
  }
  const definitionNameById = new Map<string, string>();
  for (const definition of ast.components) {
    definitionNameById.set(definition.id, allocate(definition));
  }
  function renderDefinitionBody(
    node: LayoutASTNode,
    keys: ReadonlySet<string>,
    imports: Set<string>,
    cssRules: string[],
    idx: { n: number },
    cursor: LineCursor,
    ranges: NodeLineRange[]
  ): string {
    const startLine = cursor.line;
    let result: string;
    if (node.type === 'freehand') {
      result = freehandSVGMarkup(node, 'freehand-ink');
    } else if (node.type === 'component-instance' && findComponentDefinition(ast, node.instanceOf)) {
      const targetDef = findComponentDefinition(ast, node.instanceOf)!;
      const compName = definitionNameById.get(targetDef.id)!;
      imports.add(compName);
      const attrs = resolvedInstanceProps(targetDef, node.propOverrides)
        .map(({ key, type, value }) => vueLiteralAttr(key, type, value))
        .join(' ');
      const instanceClass = `vi-${stableSuffix(node.id)}`;
      const decls = cssDeclarationsForLayoutProps(effectiveInstanceLayoutProps(node, targetDef, null), node);
      const instanceBlock = renderCSSBlock(`.${instanceClass}`, decls);
      const instanceResponsive = responsiveCSSBlocks(`.${instanceClass}`, node, targetDef);
      if (instanceBlock) cssRules.push(instanceBlock);
      if (instanceResponsive) cssRules.push(instanceResponsive);
      result = `<${compName}${attrs ? ' ' + attrs : ''} class="${instanceClass}" />`;
    } else {
      const cls = `n${idx.n++}`;
      const staticDecls = [...cssDeclarationsForNode(node), ...styleOverrideDeclarations(node, keys)];
      const cssBlock = renderCSSBlock(`.${cls}`, staticDecls);
      if (cssBlock) cssRules.push(cssBlock);
      const responsiveBlock = responsiveCSSBlocks(`.${cls}`, node);
      if (responsiveBlock) cssRules.push(responsiveBlock);
      const dynamicDecls = dynamicStyleTokenEntries(node, keys, vueExprFromParts);
      const styleAttr =
        dynamicDecls.length > 0
          ? ` :style="{ ${dynamicDecls.map(([k, v]) => `${k}: ${v}`).join(', ')} }"`
          : '';
      const tag = semanticTagForNode(node);
      if (node.type === 'image') {
        const alt = node.styleProps?.alt ? String(node.styleProps.alt) : node.name;
        const src = node.styleProps?.src ? String(node.styleProps.src) : '';
        result = `<img class="${cls}"${styleAttr} ${vueBindableAttr('src', src, keys)} ${vueBindableAttr('alt', alt, keys)} />`;
      } else if (node.type === 'input') {
        result = `<input class="${cls}"${styleAttr} type="text" ${vueBindableAttr('placeholder', resolveInputPlaceholder(node), keys)} />`;
      } else if (isLeafNode(node)) {
        result = `<${tag} class="${cls}"${styleAttr}>${vueBindableChild(node.textContent, keys)}</${tag}>`;
      } else {
        advanceCursor(cursor, `<div class="${cls}"${styleAttr}>\n`);
        const childNodes = node.children ?? [];
        const childStrings = childNodes.map((child, i) => {
          const inner = renderDefinitionBody(child, keys, imports, cssRules, idx, cursor, ranges);
          if (i < childNodes.length - 1) advanceCursor(cursor, '\n');
          return `    ${inner}`;
        });
        const children = childStrings.join('\n');
        result = `<div class="${cls}"${styleAttr}>\n${children}\n  </div>`;
      }
    }
    cursor.line = startLine + countNewlines(result);
    recordNodeRange(ranges, startLine, node.id, result);
    return result;
  }
  function renderComponentDefinitionFile(definition: ComponentDefinition): void {
    const defName = definitionNameById.get(definition.id)!;
    const keys = exposedPropKeySet(definition);
    const imports = new Set<string>();
    const cssRules: string[] = [];
    const bodyRanges: NodeLineRange[] = [];
    const bodyCursor = createLineCursor(1);
    const template = renderDefinitionBody(definition.root, keys, imports, cssRules, { n: 0 }, bodyCursor, bodyRanges);
    const propsIface =
      definition.exposedProps.length > 0
        ? `interface Props {\n${definition.exposedProps
            .map((p) => `  ${p.key}?: ${tsTypeForExposedProp(p.type)};`)
            .join('\n')}\n}`
        : 'interface Props {}';
    const defaultsObj = definition.exposedProps
      .map((p) => `${p.key}: ${jsLiteralForPropValue(p.type, p.defaultValue)}`)
      .join(', ');
    const scriptDefine =
      definition.exposedProps.length > 0
        ? `withDefaults(defineProps<Props>(), { ${defaultsObj} });`
        : '';
    const importLines = Array.from(imports)
      .map((name) => `import ${name} from './${name}.vue';`)
      .join('\n');
    const header = `<script setup lang="ts">
${importLines ? importLines + '\n' : ''}${propsIface}
${scriptDefine}
</script>
<template>
  `;
    const fileRanges = shiftRanges(bodyRanges, countNewlines(header));
    files.push({
      path: `${dir}/symbols/${defName}.vue`,
      content: `${header}${template}
</template>
<style scoped>
${cssRules.join('\n\n') || '.n0 {\n}'}
</style>
`,
      nodeLineRanges: fileRanges,
    });
  }  for (const definition of ast.components) {
    renderComponentDefinitionFile(definition);
  }
  function renderNode(node: LayoutASTNode): string {
    if (node.type === 'component-instance') {
      const targetDef = findComponentDefinition(ast, node.instanceOf);
      if (targetDef) {
        const compName = definitionNameById.get(targetDef.id)!;
        const wrapperName = allocate(node);
        const attrs = resolvedInstanceProps(targetDef, node.propOverrides)
          .map(({ key, type, value }) => vueLiteralAttr(key, type, value))
          .join(' ');
        const instanceClass = `vi-${stableSuffix(node.id)}`;
        const decls = cssDeclarationsForLayoutProps(effectiveInstanceLayoutProps(node, targetDef, null), node);
        const responsiveBlock = responsiveCSSBlocks(`.${instanceClass}`, node, targetDef);
        const styleBlock = (renderCSSBlock(`.${instanceClass}`, decls) || `.${instanceClass} {\n}`) +
          (responsiveBlock ? '\n\n' + responsiveBlock : '');
        const wrapperContent = `<script setup lang="ts">
import ${compName} from './symbols/${compName}.vue';
</script>
<template>
  <${compName}${attrs ? ' ' + attrs : ''} class="${instanceClass}" />
</template>
<style scoped>
${styleBlock}
</style>
`;
        files.push({
          path: `${dir}/${wrapperName}.vue`,
          content: wrapperContent,
          nodeLineRanges: wholeFileRange(node.id, wrapperContent),
        });
        return wrapperName;
      }
    }
    const componentName = allocate(node);
    if (node.type === 'freehand') {
      const template = freehandSVGMarkup(node, 'freehand-ink');
      const freehandContent = `<script setup lang="ts">
</script>
<template>
  ${template}
</template>
<style scoped>
.freehand-ink {
  pointer-events: none;
}
</style>
`;
      files.push({
        path: `${dir}/${componentName}.vue`,
        content: freehandContent,
        nodeLineRanges: wholeFileRange(node.id, freehandContent),
      });
      return componentName;
    }
    const decls = [...cssDeclarationsForNode(node), ...styleOverrideDeclarations(node)];
    const responsiveBlock = responsiveCSSBlocks('.root', node);
    const styleBlock = (renderCSSBlock('.root', decls) || '.root {\n}') + (responsiveBlock ? '\n\n' + responsiveBlock : '');
    const tag = semanticTagForNode(node);
    let template: string;
    if (node.type === 'image') {
      const alt = node.styleProps?.alt ? String(node.styleProps.alt) : node.name;
      const src = node.styleProps?.src ? String(node.styleProps.src) : '';
      template = `<img class="root" src="${escapeHTML(src)}" alt="${escapeHTML(alt)}" />`;
    } else if (node.type === 'input') {
      const placeholder = escapeHTML(resolveInputPlaceholder(node));
      template = `<input class="root" type="text" placeholder="${placeholder}" />`;
    } else if (isLeafNode(node)) {
      template = `<${tag} class="root">${escapeHTML(node.textContent ?? '')}</${tag}>`;
    } else {
      const childComponentNames = (node.children ?? []).map((child) => renderNode(child));
      const childTags = childComponentNames.map((name) => `    <${name} />`).join('\n');
      const imports = childComponentNames
        .map((name) => `import ${name} from './${name}.vue';`)
        .join('\n');
      const containerContent = `<script setup lang="ts">
${imports}
</script>
<template>
  <div class="root">
${childTags}
  </div>
</template>
<style scoped>
${styleBlock}
</style>
`;
      files.push({
        path: `${dir}/${componentName}.vue`,
        content: containerContent,
        nodeLineRanges: wholeFileRange(node.id, containerContent),
      });
      return componentName;
    }
    const leafContent = `<script setup lang="ts">
</script>
<template>
  ${template}
</template>
<style scoped>
${styleBlock}
</style>
`;
    files.push({
      path: `${dir}/${componentName}.vue`,
      content: leafContent,
      nodeLineRanges: wholeFileRange(node.id, leafContent),
    });
    return componentName;
  }
  const rootName = renderNode(ast.root);
  const rootFileIndex = files.findIndex((f) => f.path === `${dir}/${rootName}.vue`);
  if (rootFileIndex !== -1) {
    let content = files[rootFileIndex].content;
    if (tokensCSS) {
      content = content.replace('<style scoped>', `<style scoped>\n@import './tokens.css';\n`);
    }
    files[rootFileIndex] = {
      path: `${dir}/Layout.vue`,
      content,
      nodeLineRanges: files[rootFileIndex].nodeLineRanges,
    };
  }
  return {
    entryFile: `${dir}/Layout.vue`,
    files,
  };
}
function edgeInsetsFor(value: SpacingValue | undefined): string | null {
  if (value == null) return null;
  if (typeof value === 'number') return `EdgeInsets.all(${value})`;
  if (value.length === 2) return `EdgeInsets.symmetric(vertical: ${value[0]}, horizontal: ${value[1]})`;
  const [top, right, bottom, left] = value;
  return `EdgeInsets.fromLTRB(${left}, ${top}, ${right}, ${bottom})`;
}
const FLUTTER_MAIN_AXIS: Record<NonNullable<LayoutProps['alignment']>, string> = {
  start: 'MainAxisAlignment.start',
  center: 'MainAxisAlignment.center',
  end: 'MainAxisAlignment.end',
  between: 'MainAxisAlignment.spaceBetween',
  around: 'MainAxisAlignment.spaceAround',
};
const FLUTTER_CROSS_AXIS: Record<NonNullable<LayoutProps['crossAlignment']>, string> = {
  start: 'CrossAxisAlignment.start',
  center: 'CrossAxisAlignment.center',
  end: 'CrossAxisAlignment.end',
  stretch: 'CrossAxisAlignment.stretch',
};
function generateFlutter(ast: LayoutASTDocument): CompilerLLMOutput {
  const convention = FRAMEWORK_FILE_CONVENTIONS.flutter;
  const dir = convention.componentDirectory;
  const files: CompiledFile[] = [];
  const allocate = createNameAllocator();
  if (ast.tokens.length > 0) {
    const byCategory = new Map<string, DesignToken[]>();
    for (const token of ast.tokens) {
      const bucket = byCategory.get(token.category) ?? [];
      bucket.push(token);
      byCategory.set(token.category, bucket);
    }
    const fields: string[] = [];
    for (const [category, group] of byCategory.entries()) {
      for (const token of group) {
        const fieldName = `${category}${toPascalCase(token.key)}`;
        if (category === 'color') {
          const hex = token.value.replace('#', '').padStart(6, '0');
          fields.push(`  static const Color ${fieldName} = Color(0xFF${hex.toUpperCase()});`);
        } else {
          fields.push(`  static const String ${fieldName} = '${escapeDart(token.value)}';`);
        }
      }
    }
    files.push({
      path: 'lib/theme/generated_tokens.dart',
      content: `import 'package:flutter/widgets.dart';
class GeneratedTokens {
${fields.join('\n')}
}
`,
    });
  }
  function wrapChild(childExpr: string, gap: number, isLast: boolean, isRow: boolean): string {
    if (isLast || gap <= 0) return childExpr;
    const sizedBox = isRow ? `SizedBox(width: ${gap})` : `SizedBox(height: ${gap})`;
    return `${childExpr},\n        ${sizedBox}`;
  }
  function pushFreehandWidgetFile(node: LayoutASTNode, className: string): void {
    const pos = node.position ?? { x: 0, y: 0, width: 0, height: 0 };
    const strokes = node.strokeData ?? [];
    const painterName = `_${className}Painter`;
    const paintCalls = strokes
      .map((s, i) => {
        if (s.points.length < 4) return '';
        const moveTo = `moveTo(${s.points[0]}, ${s.points[1]});`;
        const lineTos: string[] = [];
        for (let j = 2; j + 1 < s.points.length; j += 2) {
          lineTos.push(`lineTo(${s.points[j]}, ${s.points[j + 1]});`);
        }
        const hex = s.color.replace('#', '').padStart(6, '0');
        return `    final path${i} = Path();
    path${i}.${moveTo}
    ${lineTos.map((l) => `path${i}.${l}`).join('\n    ')}
    canvas.drawPath(
      path${i},
      Paint()
        ..color = const Color(0xFF${hex.toUpperCase()}).withValues(alpha: ${freehandOpacity(s)})
        ..style = PaintingStyle.stroke
        ..strokeWidth = ${s.strokeWidth}
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round,
    );`;
      })
      .filter(Boolean)
      .join('\n');
    const freehandContent = `import 'package:flutter/widgets.dart';
class ${className} extends StatelessWidget {
  const ${className}({super.key});
  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: ${pos.width},
      height: ${pos.height},
      child: CustomPaint(
        painter: ${painterName}(),
        size: const Size(${pos.width}, ${pos.height}),
      ),
    );
  }
}
class ${painterName} extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
${paintCalls}
  }
  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
`;
    files.push({
      path: `${dir}/${toKebabCase(className)}.dart`,
      content: freehandContent,
      nodeLineRanges: wholeFileRange(node.id, freehandContent),
    });
  }
  const definitionNameById = new Map<string, string>();
  for (const definition of ast.components) {
    definitionNameById.set(definition.id, toPascalCase(definition.name));
  }
  // NOTE (Finding 2, tracked as follow-up — out of scope for Task 9.2 per Decision 1):
  // the top-level renderNode() tree below (as opposed to this renderDefinitionBody()
  // used for ComponentDefinition subtrees) does not consult activeBreakpoints()/
  // LayoutBuilder at all, so a plain tree node's `responsive` overrides (e.g. the
  // "responsive-panel" fixture node) are silently dropped in Flutter output. Not
  // fixed here; renderNode's responsive handling needs its own pass.
  function renderDefinitionBody(
    node: LayoutASTNode,
    keys: ReadonlySet<string>,
    imports: Set<string>,
    cursor: LineCursor,
    ranges: NodeLineRange[]
  ): string {
    if (node.type === 'freehand') {
      const startLine = cursor.line;
      const freehandName = allocate(node);
      pushFreehandWidgetFile(node, freehandName);
      const result = `${freehandName}()`;
      cursor.line = startLine + countNewlines(result);
      recordNodeRange(ranges, startLine, node.id, result);
      return result;
    }
    if (node.type === 'component-instance') {
      const targetDef = findComponentDefinition(ast, node.instanceOf);
      if (targetDef) {
        // Decision 2: the recorded range for a component-instance call site covers
        // the FULL wrapFlutterInstanceSizing() output — including any outer
        // Padding/SizedBox sizing wrappers it injects (and, when responsive, every
        // LayoutBuilder branch) — not just the bare `CompName(args)` expression.
        const startLine = cursor.line;
        const compName = definitionNameById.get(targetDef.id)!;
        imports.add(compName);
        const args = resolvedInstanceProps(targetDef, node.propOverrides)
          .map(({ key, type, value }) => `${key}: ${dartLiteralForPropValue(type, value)}`)
          .join(', ');
        const result = wrapFlutterInstanceSizing(node, targetDef, `${compName}(${args})`);
        cursor.line = startLine + countNewlines(result);
        recordNodeRange(ranges, startLine, node.id, result);
        return result;
      }
    }
    const breakpoints = activeBreakpoints(node);
    if (breakpoints.length > 0 && !isLeafNode(node) && node.type !== 'image' && node.type !== 'input') {
      // Each breakpoint branch re-renders `node` via renderDefinitionBodyWithProps,
      // which records its own range for node.id at the branch's real position in
      // the file. That intentionally yields multiple NodeLineRange entries for the
      // same node id — one per LayoutBuilder branch — which the data model already
      // tolerates (see Session Context: "Nodes with responsive overrides render
      // multiple times... producing multiple line ranges per node ID").
      const header = `LayoutBuilder(\n      builder: (context, constraints) {\n        `;
      advanceCursor(cursor, header);
      const orderedBreakpoints = breakpoints.slice().reverse();
      const branchParts: string[] = [];
      orderedBreakpoints.forEach((bp, i) => {
        if (i > 0) advanceCursor(cursor, ' else ');
        const merged = effectiveLayoutProps(node, bp);
        const prefix = `if (constraints.maxWidth >= ${BREAKPOINT_MIN_WIDTH_PX[bp]}) {\n          return `;
        advanceCursor(cursor, prefix);
        const branchExpr = renderDefinitionBodyWithProps(node, merged, keys, imports, cursor, ranges);
        const suffix = `;\n        }`;
        advanceCursor(cursor, suffix);
        branchParts.push(`${prefix}${branchExpr}${suffix}`);
      });
      const branches = branchParts.join(' else ');
      advanceCursor(cursor, ' else {\n          return ');
      const fallbackExpr = renderDefinitionBodyWithProps(node, node.layoutProps, keys, imports, cursor, ranges);
      const footer = `;\n        }\n      },\n    )`;
      advanceCursor(cursor, footer);
      return `${header}${branches} else {\n          return ${fallbackExpr}${footer}`;
    }
    return renderDefinitionBodyWithProps(node, node.layoutProps, keys, imports, cursor, ranges);
  }
  function renderDefinitionBodyWithProps(
    node: LayoutASTNode,
    layoutProps: LayoutProps,
    keys: ReadonlySet<string>,
    imports: Set<string>,
    cursor: LineCursor,
    ranges: NodeLineRange[]
  ): string {
    const startLine = cursor.line;
    let result: string;
    if (node.type === 'image') {
      const src = node.styleProps?.src ? String(node.styleProps.src) : '';
      result = `Image.network(\n      ${dartBindableString(src, keys)},\n      fit: BoxFit.cover,\n    )`;
    } else if (node.type === 'input') {
      result = `TextField(\n      decoration: InputDecoration(hintText: ${dartBindableString(resolveInputPlaceholder(node), keys)}),\n    )`;
    } else if (node.type === 'button') {
      result = `ElevatedButton(\n      onPressed: () {},\n      child: Text(${dartBindableString(node.textContent, keys)}),\n    )`;
    } else if (isLeafNode(node)) {
      result = `Text(${dartBindableString(node.textContent, keys)})`;
    } else {
      // Decision 2: this branch is where a container's own Padding(padding:)/
      // Padding(margin:) sizing wrappers get applied. The prefix/suffix text for
      // both wrappers is advanced over the cursor *before* the children are
      // rendered (margin outermost, then padding, matching the nesting order the
      // final string is assembled in below), so nested children's own recorded
      // ranges land at their true position inside the wrapped expression, and this
      // node's own final recordNodeRange() call (at the bottom of the function)
      // covers the full wrapped expression, not just the bare Row/Column/GridView.
      const children = node.children ?? [];
      const isRow = layoutProps.display === 'flex' && layoutProps.direction === 'row';
      const isGrid = layoutProps.display === 'grid';
      const gap = layoutProps.gap ?? 0;
      const padding = edgeInsetsFor(layoutProps.padding);
      const margin = edgeInsetsFor(layoutProps.margin);
      const marginPrefix = margin ? `Padding(\n      padding: ${margin},\n      child: ` : '';
      const marginSuffix = margin ? `,\n    )` : '';
      const paddingPrefix = padding ? `Padding(\n      padding: ${padding},\n      child: ` : '';
      const paddingSuffix = padding ? `,\n    )` : '';
      advanceCursor(cursor, marginPrefix);
      advanceCursor(cursor, paddingPrefix);
      const header = isGrid
        ? `GridView.count(\n      crossAxisCount: ${layoutProps.gridCols ?? 2},\n      shrinkWrap: true,\n      mainAxisSpacing: ${gap},\n      crossAxisSpacing: ${gap},\n      children: [\n        `
        : (() => {
            const flexWidget = isRow ? 'Row' : 'Column';
            const mainAxis = layoutProps.alignment ? FLUTTER_MAIN_AXIS[layoutProps.alignment] : 'MainAxisAlignment.start';
            const crossAxis = layoutProps.crossAlignment
              ? FLUTTER_CROSS_AXIS[layoutProps.crossAlignment]
              : 'CrossAxisAlignment.start';
            return `${flexWidget}(\n      mainAxisAlignment: ${mainAxis},\n      crossAxisAlignment: ${crossAxis},\n      children: [\n        `;
          })();
      advanceCursor(cursor, header);
      const wrapped: string[] = [];
      children.forEach((child, i) => {
        const childExpr = renderDefinitionBody(child, keys, imports, cursor, ranges);
        const isLast = i === children.length - 1;
        let piece = childExpr;
        if (!isLast && gap > 0) {
          const sizedBox = isRow ? `SizedBox(width: ${gap})` : `SizedBox(height: ${gap})`;
          const gapSuffix = `,\n        ${sizedBox}`;
          advanceCursor(cursor, gapSuffix);
          piece = `${childExpr}${gapSuffix}`;
        }
        wrapped.push(piece);
        if (i < children.length - 1) advanceCursor(cursor, ',\n        ');
      });
      const footer = `,\n      ],\n    )`;
      advanceCursor(cursor, footer);
      const inner = `${header}${wrapped.join(',\n        ')}${footer}`;
      const withPadding = padding ? `${paddingPrefix}${inner}${paddingSuffix}` : inner;
      result = margin ? `${marginPrefix}${withPadding}${marginSuffix}` : withPadding;
      advanceCursor(cursor, paddingSuffix);
      advanceCursor(cursor, marginSuffix);
    }
    cursor.line = startLine + countNewlines(result);
    recordNodeRange(ranges, startLine, node.id, result);
    return result;
  }
  function wrapFlutterInstanceSizing(
    instanceNode: LayoutASTNode,
    definition: ComponentDefinition,
    widgetExpr: string
  ): string {
    const breakpoints = activeBreakpoints(instanceNode, definition.root);
    if (breakpoints.length === 0) {
      return flutterSizingWrap(effectiveInstanceLayoutProps(instanceNode, definition, null), widgetExpr);
    }
    const branches = breakpoints
      .slice()
      .reverse()
      .map((bp) => {
        const merged = effectiveInstanceLayoutProps(instanceNode, definition, bp);
        return `if (constraints.maxWidth >= ${BREAKPOINT_MIN_WIDTH_PX[bp]}) {\n          return ${flutterSizingWrap(merged, widgetExpr)};\n        }`;
      })
      .join(' else ');
    const base = effectiveInstanceLayoutProps(instanceNode, definition, null);
    return `LayoutBuilder(\n      builder: (context, constraints) {\n        ${branches} else {\n          return ${flutterSizingWrap(base, widgetExpr)};\n        }\n      },\n    )`;
  }
  function flutterSizingWrap(props: LayoutProps, widgetExpr: string): string {
    let expr = widgetExpr;
    const padding = edgeInsetsFor(props.padding);
    if (padding) expr = `Padding(\n      padding: ${padding},\n      child: ${expr},\n    )`;
    if (props.width === 'full') expr = `SizedBox(width: double.infinity, child: ${expr})`;
    else if (typeof props.width === 'number') expr = `SizedBox(width: ${props.width}, child: ${expr})`;
    if (props.height === 'full') expr = `SizedBox(height: double.infinity, child: ${expr})`;
    else if (typeof props.height === 'number') expr = `SizedBox(height: ${props.height}, child: ${expr})`;
    const margin = edgeInsetsFor(props.margin);
    if (margin) expr = `Padding(\n      padding: ${margin},\n      child: ${expr},\n    )`;
    return expr;
  }
  function renderComponentDefinitionFile(definition: ComponentDefinition): void {
    const defName = definitionNameById.get(definition.id)!;
    const keys = exposedPropKeySet(definition);
    const imports = new Set<string>();
    const bodyRanges: NodeLineRange[] = [];
    const bodyCursor = createLineCursor(1);
    const body = renderDefinitionBody(definition.root, keys, imports, bodyCursor, bodyRanges);
    const fields = definition.exposedProps
      .map((p) => `  final ${dartTypeForExposedProp(p.type)} ${p.key};`)
      .join('\n');
    const ctorParams = definition.exposedProps
      .map((p) => `this.${p.key} = ${dartLiteralForPropValue(p.type, p.defaultValue)}`)
      .join(', ');
    const importLines = Array.from(imports)
      .map((name) => `import '${toKebabCase(name)}.dart';`)
      .join('\n');
    const header = `import 'package:flutter/material.dart';
${importLines ? importLines + '\n' : ''}
class ${defName} extends StatelessWidget {
  const ${defName}({super.key${ctorParams ? ', ' + ctorParams : ''}});
${fields ? fields + '\n' : ''}  @override
  Widget build(BuildContext context) {
    return `;
    const fileRanges = shiftRanges(bodyRanges, countNewlines(header));
    const symbolsDir = dir.replace(/\/generated$/, '');
    files.push({
      path: `${symbolsDir}/symbols/${toKebabCase(defName)}.dart`,
      content: `${header}${body};
  }
}
`,
      nodeLineRanges: fileRanges,
    });
  }``
  for (const definition of ast.components) {
    renderComponentDefinitionFile(definition);
  }
  function renderNode(node: LayoutASTNode): string {
    const className = allocate(node);
    if (node.type === 'component-instance') {
      const targetDef = findComponentDefinition(ast, node.instanceOf);
      if (targetDef) {
        const instanceClassName = toPascalCase(node.id);
        const compName = definitionNameById.get(targetDef.id)!;
        const args = resolvedInstanceProps(targetDef, node.propOverrides)
          .map(({ key, type, value }) => `${key}: ${dartLiteralForPropValue(type, value)}`)
          .join(', ');
        const instanceContent = `import 'package:flutter/widgets.dart';
import '../symbols/${toKebabCase(compName)}.dart' as symbol;
class ${instanceClassName} extends StatelessWidget {
  const ${instanceClassName}({super.key});
  @override
  Widget build(BuildContext context) {
    return ${wrapFlutterInstanceSizing(node, targetDef, `symbol.${compName}(${args})`)};
  }
}
`;
        files.push({
          path: `${dir}/${toKebabCase(instanceClassName)}.dart`,
          content: instanceContent,
          nodeLineRanges: wholeFileRange(node.id, instanceContent),
        });
        return instanceClassName;
      }
    }
    if (node.type === 'freehand') {
      pushFreehandWidgetFile(node, className);
      return className;
    }
    const { layoutProps } = node;
    let coreWidget: string;
    if (node.type === 'image') {
      const src = node.styleProps?.src ? String(node.styleProps.src) : '';
      coreWidget = `Image.network(\n      '${escapeDart(src)}',\n      fit: BoxFit.cover,\n    )`;
    } else if (node.type === 'input') {
      const placeholder = escapeDart(resolveInputPlaceholder(node));
      coreWidget = `TextField(\n      decoration: const InputDecoration(hintText: '${placeholder}'),\n    )`;
    } else if (node.type === 'button') {
      const label = escapeDart(node.textContent ?? '');
      coreWidget = `ElevatedButton(\n      onPressed: () {},\n      child: const Text('${label}'),\n    )`;
    } else if (isLeafNode(node)) {
      const text = escapeDart(node.textContent ?? '');
      coreWidget = `Text('${text}')`;
    } else {
      const children = node.children ?? [];
      const isRow = layoutProps.display === 'flex' && layoutProps.direction === 'row';
      const isGrid = layoutProps.display === 'grid';
      const gap = layoutProps.gap ?? 0;
      const childWidgetNames = children.map((child) => renderNode(child));
      const childInstances = childWidgetNames.map((name, i) =>
        wrapChild(`const ${name}()`, isGrid ? 0 : gap, i === children.length - 1, isRow)
      );
      let inner: string;
      if (isGrid) {
        inner = `GridView.count(\n      crossAxisCount: ${layoutProps.gridCols ?? 2},\n      shrinkWrap: true,\n      mainAxisSpacing: ${gap},\n      crossAxisSpacing: ${gap},\n      children: [\n        ${childInstances.join(',\n        ')}${childInstances.length ? ',' : ''}\n      ],\n    )`;
      } else {
        const flexWidget = isRow ? 'Row' : 'Column';
        const mainAxis = layoutProps.alignment ? FLUTTER_MAIN_AXIS[layoutProps.alignment] : 'MainAxisAlignment.start';
        const crossAxis = layoutProps.crossAlignment
          ? FLUTTER_CROSS_AXIS[layoutProps.crossAlignment]
          : 'CrossAxisAlignment.start';
        inner = `${flexWidget}(\n      mainAxisAlignment: ${mainAxis},\n      crossAxisAlignment: ${crossAxis},\n      children: [\n        ${childInstances.join(',\n        ')}${childInstances.length ? ',' : ''}\n      ],\n    )`;
      }
      const padding = edgeInsetsFor(layoutProps.padding);
      coreWidget = padding ? `Padding(\n      padding: ${padding},\n      child: ${inner},\n    )` : inner;
      const importLines = Array.from(new Set(childWidgetNames))
        .map((name) => `import '${toKebabCase(name)}.dart';`)
        .join('\n');
      const containerContent = `import 'package:flutter/widgets.dart';
${importLines ? importLines + '\n' : ''}
class ${className} extends StatelessWidget {
  const ${className}({super.key});
  @override
  Widget build(BuildContext context) {
    return ${coreWidget};
  }
}
`;
      files.push({
        path: `${dir}/${toKebabCase(className)}.dart`,
        content: containerContent,
        nodeLineRanges: wholeFileRange(node.id, containerContent),
      });
      return className;
    }
    const margin = edgeInsetsFor(layoutProps.margin);
    const wrapped = margin ? `Padding(\n      padding: ${margin},\n      child: ${coreWidget},\n    )` : coreWidget;
    const library = node.type === 'button' || node.type === 'input' ? 'material' : 'widgets';
    const leafContent = `import 'package:flutter/${library}.dart';
class ${className} extends StatelessWidget {
  const ${className}({super.key});
  @override
  Widget build(BuildContext context) {
    return ${wrapped};
  }
}
`;
    files.push({
      path: `${dir}/${toKebabCase(className)}.dart`,
      content: leafContent,
      nodeLineRanges: wholeFileRange(node.id, leafContent),
    });
    return className;
  }
  const rootName = renderNode(ast.root);
  const rootFileIndex = files.findIndex((f) => f.path === `${dir}/${toKebabCase(rootName)}.dart`);
  if (rootFileIndex !== -1) {
    files[rootFileIndex] = {
      path: `${dir}/layout.dart`,
      content: files[rootFileIndex].content.replace(new RegExp(rootName, 'g'), 'Layout'),
      nodeLineRanges: files[rootFileIndex].nodeLineRanges,
    };
  }
  return {
    entryFile: `${dir}/layout.dart`,
    files,
  };
}
export function compileASTWithFallback(
  ast: LayoutASTDocument,
  target: FrameworkTarget
): CompilerLLMOutput {
  switch (target) {
    case 'html-css':
      return generateHTMLCSS(ast);
    case 'react-css-modules':
      return generateReactCSSModules(ast);
    case 'react-tailwind':
      return generateReactTailwind(ast);
    case 'vue-sfc':
      return generateVueSFC(ast);
    case 'flutter':
      return generateFlutter(ast);
    default: {
      const exhaustiveCheck: never = target;
      throw new Error(`compileASTWithFallback: unsupported target "${String(exhaustiveCheck)}".`);
    }
  }
}