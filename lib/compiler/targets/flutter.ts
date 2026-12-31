import type {
  ComponentDefinition,
  DesignToken,
  ExposedProp,
  LayoutASTDocument,
  LayoutASTNode,
  LayoutProps,
  SpacingValue,
} from '@/types/ast';
import { isLeafNode } from '@/types/ast';
import { effectiveLayoutProps, effectiveInstanceLayoutProps } from '@/lib/ast/responsive';
import type { CompiledFile, CompilerLLMOutput } from '../prompts';
import { FRAMEWORK_FILE_CONVENTIONS } from '../prompts';
import { createNameAllocator, toPascalCase, toKebabCase } from '../naming';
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
  hasPropTokens,
  parsePropTokenParts,
  freehandOpacity,
  findComponentDefinition,
  resolvedInstanceProps,
  activeBreakpoints,
  BREAKPOINT_MIN_WIDTH_PX,
  resolveInputPlaceholder,
  exposedPropKeySet,
} from './shared';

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

export function generateFlutter(ast: LayoutASTDocument): CompilerLLMOutput {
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
