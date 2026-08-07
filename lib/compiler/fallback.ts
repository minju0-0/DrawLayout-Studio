import type {
  DesignToken,
  FrameworkTarget,
  LayoutASTDocument,
  LayoutASTNode,
  LayoutProps,
  SpacingValue,
} from '@/types/ast';
import { isLeafNode } from '@/types/ast';
import type { CompiledFile, CompilerLLMOutput } from './prompts';
import { FRAMEWORK_FILE_CONVENTIONS } from './prompts';
import { createNameAllocator, toPascalCase, toKebabCase } from './naming';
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
function cssDeclarationsForNode(node: LayoutASTNode): Array<[string, string]> {
  const { layoutProps } = node;
  const decls: Array<[string, string]> = [];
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
  const width = sizeToCSS(layoutProps.width);
  if (width) decls.push(['width', width]);
  const height = sizeToCSS(layoutProps.height);
  if (height) decls.push(['height', height]);
  if ((node.children ?? []).some((c) => c.type === 'freehand')) {
    decls.push(['position', 'relative']);
  }
  return decls;
}
function styleOverrideDeclarations(node: LayoutASTNode): Array<[string, string]> {
  if (!node.styleProps) return [];
  const decls: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(node.styleProps)) {
    if (key === 'alt' || key === 'src') continue;
    const cssKey = key.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
    decls.push([cssKey, String(value)]);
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
  const lines = tokens.map((t) => `  --${t.category}-${t.key}: ${t.value};`);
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
    default:
      return 'div';
  }
}
function escapeHTML(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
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
      return `      <path d="${d}" fill="none" stroke="${s.color}" strokeWidth={${s.strokeWidth}} strokeLinecap="round" strokeLinejoin="round" opacity={${freehandOpacity(s)}} />`;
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
      return `${indent}    <path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.strokeWidth}" stroke-linecap="round" stroke-linejoin="round" opacity="${freehandOpacity(s)}" />`;
    })
    .filter(Boolean)
    .join('\n');
  return `${indent}<svg class="${className}" style="position:absolute; left:${pos.x}px; top:${pos.y}px; width:${pos.width}px; height:${pos.height}px; pointer-events:none; overflow:visible;" viewBox="0 0 ${pos.width} ${pos.height}" xmlns="http://www.w3.org/2000/svg">
${paths}
${indent}</svg>`;
}
function generateHTMLCSS(ast: LayoutASTDocument): CompilerLLMOutput {
  const convention = FRAMEWORK_FILE_CONVENTIONS['html-css'];
  const cssBlocks: string[] = [];
  const rootVars = tokensToCSSVariables(ast.tokens);
  if (rootVars) cssBlocks.push(rootVars);
  function renderNode(node: LayoutASTNode, depth: number): string {
    const className = toKebabCase(node.name);
    const indent = '  '.repeat(depth);
    if (node.type === 'freehand') {
      return freehandSVGMarkup(node, className, indent);
    }
    const tag = semanticTagForNode(node);
    const decls = [...cssDeclarationsForNode(node), ...styleOverrideDeclarations(node)];
    const block = renderCSSBlock(`.${className}`, decls);
    if (block) cssBlocks.push(block);
    if (node.type === 'image') {
      const alt = node.styleProps?.alt ? String(node.styleProps.alt) : node.name;
      const src = node.styleProps?.src ? String(node.styleProps.src) : '';
      return `${indent}<img class="${className}" src="${escapeHTML(src)}" alt="${escapeHTML(alt)}" />`;
    }
    if (node.type === 'input') {
      const placeholder = node.textContent ? escapeHTML(node.textContent) : '';
      return `${indent}<input class="${className}" type="text" placeholder="${placeholder}" />`;
    }
    if (isLeafNode(node)) {
      const content = node.textContent ? escapeHTML(node.textContent) : '';
      return `${indent}<${tag} class="${className}">${content}</${tag}>`;
    }
    const children = (node.children ?? [])
      .map((child) => renderNode(child, depth + 1))
      .join('\n');
    return `${indent}<${tag} class="${className}">\n${children}\n${indent}</${tag}>`;
  }
  const bodyMarkup = renderNode(ast.root, 2);
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHTML(ast.metadata.title)}</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
${bodyMarkup}
</body>
</html>
`;
  const css = cssBlocks.filter(Boolean).join('\n\n') + '\n';
  return {
    entryFile: convention.rootFileName,
    files: [
      { path: convention.rootFileName, content: html },
      { path: `${convention.componentDirectory}/styles.css`, content: css },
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
  function renderNode(node: LayoutASTNode): { componentName: string; jsxTag: string } {
    const componentName = allocate(node);
    if (node.type === 'freehand') {
      const jsxBody = freehandJSXMarkup(node, 'freehand-ink');
      files.push({
        path: `${dir}/${componentName}.tsx`,
        content: `export interface ${componentName}Props {}
export default function ${componentName}(_props: ${componentName}Props) {
  return (
    ${jsxBody}
  );
}
`,
      });
      return { componentName, jsxTag: componentName };
    }
    const decls = [...cssDeclarationsForNode(node), ...styleOverrideDeclarations(node)];
    const cssBlock = renderCSSBlock('.root', decls);
    const cssContent = (tokensCSS ? `@import './tokens.css';\n\n` : '') + (cssBlock || '.root {\n}') + '\n';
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
      const placeholder = node.textContent ? escapeHTML(node.textContent) : '';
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
      files.push({
        path: `${dir}/${componentName}.tsx`,
        content: `${imports ? imports + '\n' : ''}import styles from './${componentName}.module.css';
export interface ${componentName}Props {}
export default function ${componentName}(_props: ${componentName}Props) {
  return (
    ${jsxBody}
  );
}
`,
      });
      return { componentName, jsxTag: componentName };
    }
    files.push({
      path: `${dir}/${componentName}.tsx`,
      content: `import styles from './${componentName}.module.css';
export interface ${componentName}Props {}
export default function ${componentName}(_props: ${componentName}Props) {
  return (
    ${jsxBody}
  );
}
`,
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
function tailwindClassesForNode(node: LayoutASTNode): string[] {
  const { layoutProps } = node;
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
function generateReactTailwind(ast: LayoutASTDocument): CompilerLLMOutput {
  const convention = FRAMEWORK_FILE_CONVENTIONS['react-tailwind'];
  const dir = convention.componentDirectory;
  const files: CompiledFile[] = [];
  const allocate = createNameAllocator();
  const tokensCSS = tokensToCSSVariables(ast.tokens);
  if (tokensCSS) {
    files.push({ path: 'app/globals.css', content: tokensCSS + '\n' });
  }
  function renderNode(node: LayoutASTNode): string {
    const componentName = allocate(node);
    if (node.type === 'freehand') {
      const jsxBody = freehandJSXMarkup(node, 'freehand-ink');
      files.push({
        path: `${dir}/${componentName}.tsx`,
        content: `export interface ${componentName}Props {}
export default function ${componentName}(_props: ${componentName}Props) {
  return (
    ${jsxBody}
  );
}
`,
      });
      return componentName;
    }
    const classNames = tailwindClassesForNode(node).join(' ');
    const residual = styleOverrideDeclarations(node);
    const styleAttr =
      residual.length > 0
        ? ` style={{ ${residual.map(([k, v]) => `${toCamelKey(k)}: '${v}'`).join(', ')} }}`
        : '';
    let jsxBody: string;
    if (node.type === 'image') {
      const alt = node.styleProps?.alt ? String(node.styleProps.alt) : node.name;
      const src = node.styleProps?.src ? String(node.styleProps.src) : '';
      jsxBody = `<img className="${classNames}"${styleAttr} src="${escapeHTML(src)}" alt="${escapeHTML(alt)}" />`;
    } else if (node.type === 'input') {
      const placeholder = node.textContent ? escapeHTML(node.textContent) : '';
      jsxBody = `<input className="${classNames}"${styleAttr} type="text" placeholder="${placeholder}" />`;
    } else if (node.type === 'button') {
      jsxBody = `<button className="${classNames}"${styleAttr}>${escapeHTML(node.textContent ?? '')}</button>`;
    } else if (isLeafNode(node)) {
      jsxBody = `<p className="${classNames}"${styleAttr}>${escapeHTML(node.textContent ?? '')}</p>`;
    } else {
      const childComponentNames = (node.children ?? []).map((child) => renderNode(child));
      const childTags = childComponentNames.map((name) => `      <${name} />`).join('\n');
      const imports = childComponentNames.map((name) => `import ${name} from './${name}';`).join('\n');
      files.push({
        path: `${dir}/${componentName}.tsx`,
        content: `${imports ? imports + '\n' : ''}export interface ${componentName}Props {}
export default function ${componentName}(_props: ${componentName}Props) {
  return (
    <div className="${classNames}"${styleAttr}>
${childTags}
    </div>
  );
}
`,
      });
      return componentName;
    }
    files.push({
      path: `${dir}/${componentName}.tsx`,
      content: `export interface ${componentName}Props {}
export default function ${componentName}(_props: ${componentName}Props) {
  return (
    ${jsxBody}
  );
}
`,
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
    };
  }
  return {
    entryFile: `${dir}/Layout.tsx`,
    files,
  };
}
function toCamelKey(kebab: string): string {
  return kebab.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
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
  function renderNode(node: LayoutASTNode): string {
    const componentName = allocate(node);
    if (node.type === 'freehand') {
      const template = freehandSVGMarkup(node, 'freehand-ink');
      files.push({
        path: `${dir}/${componentName}.vue`,
        content: `<script setup lang="ts">
</script>
<template>
  ${template}
</template>
`,
      });
      return componentName;
    }
    const decls = [...cssDeclarationsForNode(node), ...styleOverrideDeclarations(node)];
    const styleBlock = renderCSSBlock('.root', decls) || '.root {\n}';
    const tag = semanticTagForNode(node);
    let template: string;
    if (node.type === 'image') {
      const alt = node.styleProps?.alt ? String(node.styleProps.alt) : node.name;
      const src = node.styleProps?.src ? String(node.styleProps.src) : '';
      template = `<img class="root" src="${escapeHTML(src)}" alt="${escapeHTML(alt)}" />`;
    } else if (node.type === 'input') {
      const placeholder = node.textContent ? escapeHTML(node.textContent) : '';
      template = `<input class="root" type="text" placeholder="${placeholder}" />`;
    } else if (isLeafNode(node)) {
      template = `<${tag} class="root">${escapeHTML(node.textContent ?? '')}</${tag}>`;
    } else {
      const childComponentNames = (node.children ?? []).map((child) => renderNode(child));
      const childTags = childComponentNames.map((name) => `    <${name} />`).join('\n');
      const imports = childComponentNames
        .map((name) => `import ${name} from './${name}.vue';`)
        .join('\n');
      files.push({
        path: `${dir}/${componentName}.vue`,
        content: `<script setup lang="ts">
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
`,
      });
      return componentName;
    }
    files.push({
      path: `${dir}/${componentName}.vue`,
      content: `<script setup lang="ts">
</script>
<template>
  ${template}
</template>
<style scoped>
${styleBlock}
</style>
`,
    });
    return componentName;
  }
  const rootName = renderNode(ast.root);
  const rootFileIndex = files.findIndex((f) => f.path === `${dir}/${rootName}.vue`);
  if (rootFileIndex !== -1) {
    let content = files[rootFileIndex].content;
    if (tokensCSS) {
      content = content.replace(
        '<style scoped>',
        `<style scoped>\n@import './tokens.css';\n`
      );
    }
    files[rootFileIndex] = { path: `${dir}/Layout.vue`, content };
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
          fields.push(`  static const String ${fieldName} = '${token.value}';`);
        }
      }
    }
    files.push({
      path: 'lib/theme/generated_tokens.dart',
      content: `import 'package:flutter/material.dart';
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
  function renderNode(node: LayoutASTNode): string {
    const className = allocate(node);
    if (node.type === 'freehand') {
      const pos = node.position ?? { x: 0, y: 0, width: 0, height: 0 };
      const strokes = node.strokeData ?? [];
      const painterName = `_${className}Painter`;
      const paintCalls = strokes
        .map((s, i) => {
          if (s.points.length < 4) return '';
          const moveTo = `p.moveTo(${s.points[0]}, ${s.points[1]});`;
          const lineTos = [];
          for (let j = 2; j + 1 < s.points.length; j += 2) {
            lineTos.push(`p.lineTo(${s.points[j]}, ${s.points[j + 1]});`);
          }
          const hex = s.color.replace('#', '').padStart(6, '0');
          return `    final path${i} = Path();
    path${i}.${moveTo}
    ${lineTos.map((l) => `path${i}.${l}`).join('\n    ')}
    canvas.drawPath(
      path${i},
      Paint()
        ..color = const Color(0xFF${hex.toUpperCase()}).withOpacity(${freehandOpacity(s)})
        ..style = PaintingStyle.stroke
        ..strokeWidth = ${s.strokeWidth}
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round,
    );`;
        })
        .filter(Boolean)
        .join('\n');
      files.push({
        path: `${dir}/${toKebabCase(className)}.dart`,
        content: `import 'package:flutter/material.dart';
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
`,
      });
      return className;
    }
    const { layoutProps } = node;
    let coreWidget: string;
    if (node.type === 'image') {
      const src = node.styleProps?.src ? String(node.styleProps.src) : '';
      coreWidget = `Image.network(\n      '${src}',\n      fit: BoxFit.cover,\n    )`;
    } else if (node.type === 'input') {
      const placeholder = node.textContent ? node.textContent.replace(/'/g, "\\'") : '';
      coreWidget = `TextField(\n      decoration: const InputDecoration(hintText: '${placeholder}'),\n    )`;
    } else if (node.type === 'button') {
      const label = (node.textContent ?? '').replace(/'/g, "\\'");
      coreWidget = `ElevatedButton(\n      onPressed: () {},\n      child: const Text('${label}'),\n    )`;
    } else if (isLeafNode(node)) {
      const text = (node.textContent ?? '').replace(/'/g, "\\'");
      coreWidget = `Text('${text}')`;
    } else {
      const children = node.children ?? [];
      const isRow = layoutProps.display === 'flex' && layoutProps.direction === 'row';
      const isGrid = layoutProps.display === 'grid';
      const gap = layoutProps.gap ?? 0;
      const childWidgetNames = children.map((child) => renderNode(child));
      const childInstances = childWidgetNames.map(
        (name, i) => wrapChild(`const ${name}()`, gap, i === children.length - 1, isRow)
      );
      let inner: string;
      if (isGrid) {
        inner = `GridView.count(\n      crossAxisCount: ${layoutProps.gridCols ?? 2},\n      shrinkWrap: true,\n      mainAxisSpacing: ${gap},\n      crossAxisSpacing: ${gap},\n      children: [\n        ${childInstances.join(',\n        ')},\n      ],\n    )`;
      } else {
        const flexWidget = isRow ? 'Row' : 'Column';
        const mainAxis = layoutProps.alignment ? FLUTTER_MAIN_AXIS[layoutProps.alignment] : 'MainAxisAlignment.start';
        const crossAxis = layoutProps.crossAlignment ? FLUTTER_CROSS_AXIS[layoutProps.crossAlignment] : 'CrossAxisAlignment.start';
        inner = `${flexWidget}(\n      mainAxisAlignment: ${mainAxis},\n      crossAxisAlignment: ${crossAxis},\n      children: [\n        ${childInstances.join(',\n        ')},\n      ],\n    )`;
      }
      const padding = edgeInsetsFor(layoutProps.padding);
      coreWidget = padding ? `Padding(\n      padding: ${padding},\n      child: ${inner},\n    )` : inner;
      const importLines = Array.from(new Set(childWidgetNames))
        .map((name) => `import '${toKebabCase(name)}.dart';`)
        .join('\n');
      files.push({
        path: `${dir}/${toKebabCase(className)}.dart`,
        content: `import 'package:flutter/material.dart';
${importLines ? importLines + '\n' : ''}
class ${className} extends StatelessWidget {
  const ${className}({super.key});
  @override
  Widget build(BuildContext context) {
    return ${coreWidget};
  }
}
`,
      });
      return className;
    }
    const margin = edgeInsetsFor(layoutProps.margin);
    const wrapped = margin ? `Padding(\n      padding: ${margin},\n      child: ${coreWidget},\n    )` : coreWidget;
    files.push({
      path: `${dir}/${toKebabCase(className)}.dart`,
      content: `import 'package:flutter/material.dart';
class ${className} extends StatelessWidget {
  const ${className}({super.key});
  @override
  Widget build(BuildContext context) {
    return ${wrapped};
  }
}
`,
    });
    return className;
  }
  const rootName = renderNode(ast.root);
  const rootFileIndex = files.findIndex((f) => f.path === `${dir}/${toKebabCase(rootName)}.dart`);
  if (rootFileIndex !== -1) {
    files[rootFileIndex] = {
      path: `${dir}/layout.dart`,
      content: files[rootFileIndex].content.replace(new RegExp(rootName, 'g'), 'Layout'),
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