import type { ComponentDefinition, LayoutASTDocument, LayoutASTNode } from '@/types/ast';
import { isLeafNode } from '@/types/ast';
import { effectiveInstanceLayoutProps } from '@/lib/ast/responsive';
import type { CompiledFile, CompilerLLMOutput } from '../prompts';
import { FRAMEWORK_FILE_CONVENTIONS } from '../prompts';
import { createNameAllocator, stableSuffix } from '../naming';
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
  dynamicStyleTokenEntries,
  reactExprFromParts,
  tokensToCSSVariables,
  freehandJSXMarkup,
  findComponentDefinition,
  renderReactInstanceAttrs,
  cssDeclarationsForLayoutProps,
  renderCSSBlock,
  responsiveCSSBlocks,
  cssDeclarationsForNode,
  styleOverrideDeclarations,
  reactBindableAttr,
  resolveInputPlaceholder,
  reactBindableChild,
  exposedPropKeySet,
  tsTypeForExposedProp,
  jsLiteralForPropValue,
  escapeHTML,
} from './shared';

/** Dynamic-only `style={{ ... }}` — used by CSS-Modules definitions, where
 * static decls already live in the module stylesheet's class rule. */
function reactDynamicStyleAttr(node: LayoutASTNode, keys: ReadonlySet<string>): string {
  const dynamicDecls = dynamicStyleTokenEntries(node, keys, reactExprFromParts);
  if (dynamicDecls.length === 0) return '';
  return ` style={{ ${dynamicDecls.map(([k, v]) => `${k}: ${v}`).join(', ')} }}`;
}

export function generateReactCSSModules(ast: LayoutASTDocument): CompilerLLMOutput {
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
