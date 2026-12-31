import type { ComponentDefinition, LayoutASTDocument, LayoutASTNode, LayoutProps } from '@/types/ast';
import { isLeafNode } from '@/types/ast';
import { effectiveLayoutProps, effectiveInstanceLayoutProps } from '@/lib/ast/responsive';
import type { CompiledFile, CompilerLLMOutput } from '../prompts';
import { FRAMEWORK_FILE_CONVENTIONS } from '../prompts';
import { createNameAllocator } from '../naming';
import type { LineCursor, NodeLineRange } from '../sourceMap';
import {
  advanceCursor,
  countNewlines,
  createLineCursor,
  recordNodeRange,
  shiftRanges,
  wholeFileRange,
} from '../sourceMap';
import {
  styleOverrideDeclarations,
  dynamicStyleTokenEntries,
  reactExprFromParts,
  toCamelKey,
  escapeJSString,
  spacingToCSS,
  sizeToCSS,
  activeBreakpoints,
  tokensToCSSVariables,
  freehandJSXMarkup,
  findComponentDefinition,
  renderReactInstanceAttrs,
  reactBindableAttr,
  resolveInputPlaceholder,
  reactBindableChild,
  exposedPropKeySet,
  tsTypeForExposedProp,
  jsLiteralForPropValue,
  escapeHTML,
} from './shared';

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

export function generateReactTailwind(ast: LayoutASTDocument): CompilerLLMOutput {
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
