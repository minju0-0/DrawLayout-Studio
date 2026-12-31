import type { ComponentDefinition, LayoutASTDocument, LayoutASTNode } from '@/types/ast';
import { isLeafNode } from '@/types/ast';
import type { CompilerLLMOutput } from '../prompts';
import { FRAMEWORK_FILE_CONVENTIONS } from '../prompts';
import { toKebabCase, stableSuffix } from '../naming';
import type { LineCursor, NodeLineRange } from '../sourceMap';
import {
  advanceCursor,
  countNewlines,
  NODE_ID_ATTR,
  recordNodeRange,
  seedCursorAfterHeader,
} from '../sourceMap';
import {
  PROP_TOKEN_RE,
  tokensToCSSVariables,
  renderCSSBlock,
  freehandSVGMarkup,
  semanticTagForNode,
  cssDeclarationsForNode,
  styleOverrideDeclarations,
  responsiveCSSBlocks,
  escapeHTML,
  resolveInputPlaceholder,
  escapeJSString,
  findComponentDefinition,
  exposedPropKeySet,
  resolvedInstanceProps,
} from './shared';

function sanitizeActionURL(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (/[\u0000-\u001f]/.test(trimmed) || (/^[a-z][\w+.-]*:/i.test(trimmed) && !/^(?:https?|mailto|tel):/i.test(trimmed))) {
    return '#';
  }
  return trimmed;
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
export function generateHTMLCSS(ast: LayoutASTDocument): CompilerLLMOutput {
  const convention = FRAMEWORK_FILE_CONVENTIONS['html-css'];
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
    const className = uniqueClass(instancePrefix + '-' + toKebabCase(node.name), node.id);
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
