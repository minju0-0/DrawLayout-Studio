import type { ComponentDefinition, ExposedProp, LayoutASTDocument, LayoutASTNode } from '@/types/ast';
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
import type { PropTokenPart } from './shared';
import {
  parsePropTokenParts,
  escapeHTML,
  hasPropTokens,
  tokensToCSSVariables,
  freehandSVGMarkup,
  findComponentDefinition,
  resolvedInstanceProps,
  cssDeclarationsForLayoutProps,
  renderCSSBlock,
  responsiveCSSBlocks,
  cssDeclarationsForNode,
  styleOverrideDeclarations,
  dynamicStyleTokenEntries,
  semanticTagForNode,
  resolveInputPlaceholder,
  exposedPropKeySet,
  tsTypeForExposedProp,
  jsLiteralForPropValue,
} from './shared';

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

export function generateVueSFC(ast: LayoutASTDocument): CompilerLLMOutput {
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
