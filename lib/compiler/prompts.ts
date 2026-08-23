import type {
  DesignToken,
  FrameworkTarget,
  LayoutASTDocument,
} from '@/types/ast';
import { isFrameworkTarget } from '@/types/ast';
import type { NodeLineRange } from './sourceMap';
import {
  NODE_MARKER_START_PREFIX,
  NODE_MARKER_END_PREFIX,
  resolveNodeLineRangesAndStripMarkers,
} from './sourceMap';
export interface CompiledFile {
  path: string;
  content: string;
  /**
   * Node-id -> line-range source map for this file's `content`, 1-indexed and
   * inclusive on both ends. ONLY ever populated by the deterministic fallback
   * compiler (lib/compiler/fallback.ts), which can compute exact ranges because
   * it constructs `content` itself. Always absent/undefined on LLM-sourced
   * output (see `CompileSource` in lib/compiler/events.ts) — the LLM has no
   * reliable way to self-report accurate ranges, and guessing would be worse
   * than omitting: consumers (CodeInspector, PreviewIframe) must treat a
   * missing `nodeLineRanges` as "no highlight sync available for this file,"
   * not as "empty tree," and should key off `SSEEventMap['done'].source` to
   * decide whether to attempt sync UI at all rather than probing per-file.
   */
  nodeLineRanges?: NodeLineRange[];
}
export interface CompilerLLMOutput {
  entryFile: string;
  files: CompiledFile[];
}
export const COMPILER_OUTPUT_JSON_SHAPE_HINT = `{
  "entryFile": "<relative path string>",
  "files": [
    { "path": "<relative path string>", "content": "<full file text>" }
  ]
}`;
export interface FrameworkFileConvention {
  primaryExtension: string;
  styleExtension?: string;
  rootFileName: string;
  componentDirectory: string;
}
export const FRAMEWORK_FILE_CONVENTIONS: Record<
  FrameworkTarget,
  FrameworkFileConvention
> = {
  'react-tailwind': {
    primaryExtension: '.tsx',
    rootFileName: 'Layout.tsx',
    componentDirectory: 'components/generated',
  },
  'react-css-modules': {
    primaryExtension: '.tsx',
    styleExtension: '.module.css',
    rootFileName: 'Layout.tsx',
    componentDirectory: 'components/generated',
  },
  'vue-sfc': {
    primaryExtension: '.vue',
    rootFileName: 'Layout.vue',
    componentDirectory: 'components/generated',
  },
  flutter: {
    primaryExtension: '.dart',
    rootFileName: 'layout.dart',
    componentDirectory: 'lib/widgets/generated',
  },
  'html-css': {
    primaryExtension: '.html',
    styleExtension: '.css',
    rootFileName: 'index.html',
    componentDirectory: 'generated',
  },
};
const ROLE_PREAMBLE = `You are the code synthesis stage of DrawLayout Studio's compiler pipeline. You receive a validated Layout AST (Abstract Syntax Tree) — never raw pixels, never a screenshot — and you deterministically translate it into production-grade frontend source files. You are a compiler backend, not a conversational assistant.`;
const HIERARCHY_RULES = `
AST INTERPRETATION RULES (mandatory, apply to every node):
1. Respect "children" order and nesting exactly as given. The tree structure IS the DOM/widget structure — do not flatten, reorder, merge, or invent nodes.
2. "layoutProps" is the primary source of truth for layout:
   - display: 'flex' | 'grid' | 'block' selects the layout mechanism for that node's children.
   - direction: 'row' | 'column' (flex only) sets main-axis direction.
   - alignment: main-axis alignment ('start' | 'center' | 'end' | 'between' | 'around').
   - crossAlignment: cross-axis alignment ('start' | 'center' | 'end' | 'stretch').
   - gap: spacing between direct children, in the framework's native spacing unit.
   - padding / margin: number = uniform; [a,b] = [vertical, horizontal]; [a,b,c,d] = [top, right, bottom, left].
   - width / height: 'auto' | 'full' | number(px).
   - gridCols: number of grid template columns (grid only).
3. "styleProps" are per-node overrides layered ON TOP of layoutProps-derived styling. If a key in styleProps conflicts with a layoutProps-derived value, styleProps wins for that node only.
4. "promptDirective" is a natural-language instruction scoped to that single node (e.g. "make this sticky with a frosted glass effect"). Implement it as faithfully as the target framework allows, without breaking the node's layoutProps-derived structure or its children's rendering. Never let a directive on one node alter sibling or ancestor nodes.
5. "textContent" is literal content for text/button nodes — render it verbatim, do not paraphrase or omit it.
6. Leaf node types (text, button, image, input) never have meaningful children — ignore an empty or absent children array for them.
7. "tokens" (design tokens: color, spacing, typography, border, shadow) define the theme. Prefer referencing tokens (CSS variables / theme constants / Dart constants, per target) over hardcoded literal values whenever a node's styling matches a token value.
8. Never fabricate content, props, or nodes that are not present in the AST. If information is missing, choose the most minimal reasonable default rather than inventing new structure.`;
const FREEHAND_RULES = `
FREEHAND INK NODES (type: "freehand") — mandatory, treat as a deliberate exception to every rule above:
- A freehand node is decorative annotation ink, never structural content. It always has "isOverlay": true and an explicit "position": { x, y, width, height } already computed for you — do NOT run it through the normal layoutProps flow logic (no flex/grid placement, no gap contribution, it must not push sibling nodes apart).
- Render it as an absolutely-positioned overlay anchored to its nearest ancestor container's own box, sized and placed using "position" verbatim (treat position.x/position.y as an offset from that ancestor's top-left corner). Give that ancestor a positioning context (e.g. CSS "position: relative", or the Flutter/Dart equivalent Stack) if it does not already have one.
- Its visual content comes from "strokeData": an array of strokes, each with "points" (a flat [x1,y1,x2,y2,...] array already local to the node's own position box — i.e. do not subtract position.x/position.y again), "color", "strokeWidth", optional "opacity", and "tool" ('pen' | 'highlighter' | 'eraser'; 'eraser' strokes are already resolved and will not appear here).
- Emission per target: for React/Vue/HTML targets, emit an inline SVG <path> built from the points ("M x,y L x,y L x,y ..."), stroke = color, stroke-width = strokeWidth, fill: none, stroke-linecap/linejoin = round, pointer-events: none. For Flutter, emit a CustomPainter drawing the equivalent Path with a matching Paint (color, strokeWidth, style: PaintingStyle.stroke, strokeCap: StrokeCap.round), wrapped in CustomPaint sized to position.width/position.height.
- A stroke whose tool is 'highlighter' should render at reduced opacity (use the stroke's own "opacity" if present, otherwise ~0.4) suitable for a translucent marker effect.
- Never infer semantic meaning from a stroke's shape (do not turn a rectangle-ish stroke into a button/input/container) — it stays ink, always. Never attach interactive handlers to it.
- A freehand node never carries "promptDirective" and never has "children" — ignore both if present.`;
const RESPONSIVE_COMPONENT_RULES = `
RESPONSIVE OVERRIDES (mandatory):
- "responsive" is an optional per-node map of breakpoint -> partial layoutProps deltas (keys: "sm" >= 640px, "md" >= 768px, "lg" >= 1024px, "xl" >= 1280px, mobile-first / min-width semantics — a breakpoint's styling applies at that width AND above, layering on top of the base layoutProps and any smaller breakpoint already active).
- Merge each breakpoint's delta over the node's own base layoutProps per key (a delta only overrides the keys it specifies; every other key keeps its base value). This applies to any node, not only containers.
- COMPONENT-INSTANCE NODES ("type": "component-instance") are the one case with two authors: the referenced ComponentDefinition's own "root" node may itself declare "responsive", and the instance node in the caller's tree may ALSO declare its own "responsive". Resolve both at each breakpoint, then merge per key with the INSTANCE's value winning over the DEFINITION's for any key both specify — the call site is always the more specific author, exactly like "propOverrides" already wins over "exposedProps" defaultValue.
- Never let a responsive delta on one node affect siblings, ancestors, or (for a component-instance) the definition's other instances elsewhere in the tree.`;
const NODE_MARKER_RULES = `
NODE LINE MARKERS (mandatory — required for the editor's code↔canvas highlight sync; the compiler pipeline computes real line numbers from these itself, it does NOT ask you to report them, so follow the placement rule exactly):
- For every AST node you render (every node that has an "id" in the AST you were given — including leaf and freehand nodes, but never for structural wrapper elements you invent that don't correspond to an AST node), emit two single-purpose marker comments, each entirely alone on its own line, using the target language's native comment syntax for the context you're in (HTML or a Vue "<template>" block -> "<!-- ... -->"; JSX/TSX -> "{/* ... */}"; CSS -> "/* ... */"; Dart -> "// ...").
  - Immediately BEFORE the line that begins rendering the node (its opening tag/widget call): a line containing exactly "${NODE_MARKER_START_PREFIX}<nodeId>", with "<nodeId>" replaced by that node's real "id" from the AST, verbatim.
  - Immediately AFTER the line that ends the node's rendering (after its closing tag/widget call, including all of its children): a line containing exactly "${NODE_MARKER_END_PREFIX}<nodeId>".
- Never place a start marker, an end marker, or any rendered content together on the same line as each other — every marker line contains nothing but that one marker comment.
- These markers are a build-time-only compiler contract, mechanically parsed and then stripped from the final output after you respond — do not omit them to keep output "clean", and do not use any other comment convention in their place.`;
const OUTPUT_CONTRACT_RULES = `
OUTPUT CONTRACT (mandatory):
- Respond with RAW JSON ONLY. No markdown code fences (no \`\`\`), no leading/trailing prose, no explanations, no comments outside the JSON string values.
- The JSON MUST conform exactly to this shape:
${COMPILER_OUTPUT_JSON_SHAPE_HINT}
- "files" must be modular: split into multiple component/widget files rather than one monolithic file, matching the AST's container hierarchy where it makes structural sense.
- Every file in "files" must be complete and independently valid (correct imports, no dangling references to files you did not include).
- Properly escape all newlines and quotes inside JSON string values — the output must be valid, parseable JSON with no trailing commas.
- Do not include an "entryFile" value that is absent from "files".`;
const CODE_QUALITY_RULES = `
CODE QUALITY RULES (mandatory):
- Production-grade output: fully typed (where the language supports typing), no placeholders, no TODO comments, no implicit any, no unused imports.
- Use idiomatic, modern conventions for the target framework and current stable APIs.
- Accessibility is mandatory, not a preference — see ACCESSIBILITY RULES below and apply every relevant clause to every node.
- Do not add authentication, data fetching, animation libraries, or any behavior not implied by the AST — stay scoped to rendering the layout faithfully.`;
const ACCESSIBILITY_RULES = `
ACCESSIBILITY RULES (mandatory, apply to every node in every target — this governs GENERATED output, not DrawLayout Studio's own editor UI):
1. Use semantic elements/widgets over generic ones wherever the node type implies a semantic meaning:
   - button -> a real <button> (React/Vue/HTML) or a tappable Material/Cupertino button widget (Flutter), never a clickable <div>/GestureDetector wrapping a plain container with no semantics.
   - input -> a real <input> associated with a <label> (via "for"/"id" or wrapping), or Flutter's TextField/TextFormField with a "labelText"/Semantics label. Never a bare input with no discoverable label.
   - a text node functioning as a heading (styleProps indicates a heading level, or its name/content clearly reads as a page/section title) -> an <h1>-<h6> (React/Vue/HTML) or a Flutter widget wrapped in Semantics(header: true), not a <p> or generic Text relying on font-size alone.
   - image -> alt text is REQUIRED: use styleProps.alt if present; if absent, derive a reasonable non-empty alt from node.name (e.g. "UserAvatar" -> alt="User avatar"); never emit alt="" or omit alt/semanticLabel unless the image is explicitly decorative per styleProps.
   - a card/container node grouping related interactive content should use a landmark/sectioning element (<section>, <article>, <nav>, <aside> per context) instead of a bare <div> when its name or position in the tree makes its role unambiguous (e.g. a top-level node named "Navbar" -> <nav>).
2. Every interactive element (button, input, and any node whose promptDirective implies interactivity) must be keyboard-reachable by default: prefer native interactive elements over non-interactive elements with only a click/tap handler; if the target framework has no native equivalent, add the appropriate ARIA role plus tabIndex/focus handling.
3. Icon-only or label-less interactive elements must carry an accessible name — "aria-label" (React/Vue/HTML) or "Semantics(label: ...)"/tooltip (Flutter) — derived from the node's "name" field when no textContent is present.
4. This entire section applies ONLY to non-"freehand" nodes. Freehand ink is governed exclusively by the FREEHAND INK RULES above: decorative, pointer-events: none, no ARIA role, no alt text, never treated as content requiring an accessible name.`;
const FRAMEWORK_PROMPT_FRAGMENTS: Record<FrameworkTarget, string> = {
  'react-tailwind': `
TARGET: React 19 + Next.js (App Router) + Tailwind CSS v4.
- Output ".tsx" files under "components/generated/". The root component file must be named "Layout.tsx" and be the "entryFile".
- Each container-type AST node (container, flex, grid, card) with 2+ children, or any node carrying a promptDirective, should generally become its own named PascalCase functional component in its own file, imported by its parent. Trivial leaf nodes may be inlined.
- Map layoutProps to Tailwind utility classes on the root element of each component:
  - display 'flex' -> "flex", plus "flex-row"/"flex-col" from direction.
  - display 'grid' -> "grid" plus "grid-cols-{gridCols}".
  - alignment -> justify-{start|center|end|between|around}; crossAlignment -> items-{start|center|end|stretch}.
  - gap -> gap-[{n}px]; padding/margin -> p-[...]/m-[...] using arbitrary value syntax for exact px values, or matching spacing-scale classes if the value aligns with a design token.
  - width/height 'full' -> w-full/h-full; 'auto' -> w-auto/h-auto; numeric -> w-[{n}px]/h-[{n}px].
- Use "className" only — no inline "style" objects unless a styleProps key has no Tailwind equivalent, in which case merge via a "style" attribute containing only that residual property.
- Every component must have an explicit props interface (even if empty) and a default export.
- Represent design tokens as CSS custom properties declared once in a top-level "globals.css" file (include it in "files") and reference them via arbitrary value syntax, e.g. "text-[color:var(--color-primary)]".
- KNOWN LIMITATION for component-instance responsive conflicts: if a component-instance node's own "responsive" overrides the SAME layoutProps key as its ComponentDefinition's root "responsive" AT THE SAME breakpoint, prefer expressing the instance's override as inline "style" only for the non-breakpoint (base) case — do not emit two conflicting Tailwind arbitrary-value classes (e.g. two different "sm:p-[...]" classes) for the same property, since Tailwind gives no guaranteed precedence between them. If the conflict is genuinely breakpoint-specific, note it in a comment rather than emitting ambiguous output.`,
  'react-css-modules': `
TARGET: React 19 + Next.js (App Router) + CSS Modules.
- Output ".tsx" files under "components/generated/" paired 1:1 with a ".module.css" file of the same base name. The root component file must be named "Layout.tsx" (with "Layout.module.css") and be the "entryFile".
- Each container-type AST node (container, flex, grid, card) with 2+ children, or any node carrying a promptDirective, should generally become its own named PascalCase functional component + module pair.
- In each ".module.css" file, define one root class (e.g. ".root") whose declarations are derived from that node's layoutProps: display, flex-direction, justify-content, align-items, gap, padding, margin, width, height, grid-template-columns.
- Import styles as "import styles from './ComponentName.module.css'" and apply via "className={styles.root}"; add additional scoped classes as needed for children-specific tweaks.
- Represent design tokens as CSS custom properties in a shared "tokens.css" file (include it in "files") imported globally, referenced via "var(--category-key)" inside module files.
- Every component must have an explicit props interface (even if empty) and a default export.`,
  'vue-sfc': `
TARGET: Vue 3 Single File Components with "<script setup lang=\"ts\">".
- Output ".vue" files under "components/generated/". The root component file must be named "Layout.vue" and be the "entryFile".
- Each container-type AST node (container, flex, grid, card) with 2+ children, or any node carrying a promptDirective, should generally become its own PascalCase ".vue" component, imported and registered implicitly via "<script setup>" auto-import convention (explicit "import Child from './Child.vue'" plus usage in "<template>").
- Each component has three blocks: "<script setup lang=\"ts\">" (typed props via "defineProps<{...}>()" when the component needs data, otherwise omit props), "<template>", and "<style scoped>".
- In "<style scoped>", derive CSS from layoutProps exactly as in the CSS Modules target (display/flex-direction/justify-content/align-items/gap/padding/margin/width/height/grid-template-columns), scoped to a root class on the component's outer element.
- Represent design tokens as CSS custom properties in a shared, unscoped "tokens.css" file (include it in "files") imported once in the entry file's "<style>" via "@import './tokens.css';", referenced as "var(--category-key)".
- Use semantic HTML elements inside "<template>" matching each node's type (e.g. button -> "<button>", input -> "<input>", image -> "<img>").`,
  flutter: `
TARGET: Flutter (Dart), responsive widget tree.
- Output ".dart" files under "lib/widgets/generated/". The root widget file must be named "layout.dart" and be the "entryFile".
- Each container-type AST node (container, flex, grid, card) with 2+ children, or any node carrying a promptDirective, should generally become its own "StatelessWidget" subclass in its own file, referenced by its parent via a normal Dart "import" of a relative path.
- Map layoutProps to Flutter widgets:
  - display 'flex' + direction 'row' -> "Row"; direction 'column' -> "Column".
  - display 'grid' -> "GridView.count(crossAxisCount: gridCols, ...)" or "GridView.builder" if children count is dynamic.
  - display 'block' with a single child -> "Container" wrapping the child.
  - alignment -> "mainAxisAlignment: MainAxisAlignment.{start|center|end|spaceBetween|spaceAround}"; crossAlignment -> "crossAxisAlignment: CrossAxisAlignment.{start|center|end|stretch}".
  - gap -> insert "SizedBox(width/height: n)" between children (Row -> width, Column -> height), or use "spacing:" on Row/Column if targeting a Flutter version that supports it.
  - padding/margin -> wrap in "Padding(padding: EdgeInsets...)" using "EdgeInsets.all", "EdgeInsets.symmetric(vertical:, horizontal:)", or "EdgeInsets.fromLTRB" matching the shorthand shape.
  - width/height 'full' -> "double.infinity" via "SizedBox(width/height: double.infinity, child: ...)"; numeric -> exact "SizedBox" dimension; 'auto' -> no explicit sizing constraint.
- Represent design tokens as "static const" fields grouped by category in a single "lib/theme/generated_tokens.dart" file (include it in "files"), e.g. "static const Color colorPrimary = Color(0xFF...)"; reference them from widget files via import.
- Every generated widget class must have a well-formed "build(BuildContext context)" method and a "const" constructor where possible.
- Responsive overrides: wrap a node whose "responsive" (or, for a component-instance, either its own or its definition's root) declares breakpoint deltas in a "LayoutBuilder" and branch on "constraints.maxWidth" (widest breakpoint checked first, mobile-first fallback last) to pick the merged layoutProps at each width.`,
  'html-css': `
TARGET: Semantic HTML5 + external CSS (framework-agnostic).
- Output exactly one "index.html" (the "entryFile") plus one "styles.css" under "generated/". Do not split into multiple HTML files.
- Map each AST node type to a semantic element: container -> "<div>" (or "<section>" if it is a top-level structural block), flex/grid -> "<div>", card -> "<article>" or "<div class=\"card\">", text -> "<p>" or heading tag if styleProps indicates heading level, button -> "<button>", input -> "<input>", image -> "<img>" with "alt" from styleProps.alt if present, card -> semantic wrapper as noted.
- Assign each node a stable, human-readable class name derived from its "name" field (kebab-case, BEM-style modifiers allowed), and define its layout rules in "styles.css" using standard CSS: display/flex-direction/justify-content/align-items/gap/padding/margin/width/height/grid-template-columns as appropriate.
- Declare all design tokens as ":root" CSS custom properties at the top of "styles.css" (e.g. "--color-primary: #...;") and reference them via "var(--category-key)" throughout.
- "index.html" must be a complete, valid HTML5 document (doctype, html/head/body, "<link rel=\"stylesheet\" href=\"styles.css\">", no inline "<style>" or "<script>" unless strictly required by a promptDirective).`,
};
export function buildDesignTokenBlock(tokens: DesignToken[]): string {
  if (tokens.length === 0) {
    return 'DESIGN TOKENS: none provided. Do not invent token references; use literal values derived from layoutProps/styleProps only.';
  }
  const byCategory = new Map<string, DesignToken[]>();
  for (const token of tokens) {
    const bucket = byCategory.get(token.category) ?? [];
    bucket.push(token);
    byCategory.set(token.category, bucket);
  }
  const lines: string[] = ['DESIGN TOKENS (prefer these over literal values when they match):'];
  for (const [category, group] of byCategory.entries()) {
    lines.push(`  [${category}]`);
    for (const token of group) {
      lines.push(`    --${category}-${token.key}: ${token.value}`);
    }
  }
  return lines.join('\n');
}
export function serializeASTDocument(ast: LayoutASTDocument): string {
  return JSON.stringify(ast, null, 2);
}
export function getSystemPromptForTarget(
  target: FrameworkTarget,
  ast: LayoutASTDocument
): string {
  if (!isFrameworkTarget(target)) {
    throw new Error(`getSystemPromptForTarget: unsupported target "${String(target)}".`);
  }
  const convention = FRAMEWORK_FILE_CONVENTIONS[target];
  const fragment = FRAMEWORK_PROMPT_FRAGMENTS[target];
  return [
    ROLE_PREAMBLE,
    HIERARCHY_RULES,
    FREEHAND_RULES,
    RESPONSIVE_COMPONENT_RULES,
    NODE_MARKER_RULES,
    fragment.trim(),
    `FILE CONVENTIONS: primary extension "${convention.primaryExtension}"${
      convention.styleExtension ? `, style extension "${convention.styleExtension}"` : ''
    }, root file "${convention.rootFileName}", component directory "${convention.componentDirectory}".`,
    CODE_QUALITY_RULES,
    ACCESSIBILITY_RULES,
    OUTPUT_CONTRACT_RULES,
    buildDesignTokenBlock(ast.tokens),
    `LAYOUT AST DOCUMENT (source of truth — compile exactly this tree):\n${serializeASTDocument(ast)}`,
  ]
    .map((section) => section.trim())
    .join('\n\n');
}
export function buildCompilationPromptParts(
  target: FrameworkTarget,
  ast: LayoutASTDocument
): { systemInstruction: string; userMessage: string } {
  if (!isFrameworkTarget(target)) {
    throw new Error(`buildCompilationPromptParts: unsupported target "${String(target)}".`);
  }
  const convention = FRAMEWORK_FILE_CONVENTIONS[target];
  const fragment = FRAMEWORK_PROMPT_FRAGMENTS[target];
  const systemInstruction = [
    ROLE_PREAMBLE,
    HIERARCHY_RULES,
    FREEHAND_RULES,
    RESPONSIVE_COMPONENT_RULES,
    NODE_MARKER_RULES,
    fragment.trim(),
    `FILE CONVENTIONS: primary extension "${convention.primaryExtension}"${
      convention.styleExtension ? `, style extension "${convention.styleExtension}"` : ''
    }, root file "${convention.rootFileName}", component directory "${convention.componentDirectory}".`,
    CODE_QUALITY_RULES,
    ACCESSIBILITY_RULES,
    OUTPUT_CONTRACT_RULES,
  ]
    .map((section) => section.trim())
    .join('\n\n');
  const userMessage = [
    buildDesignTokenBlock(ast.tokens),
    `LAYOUT AST DOCUMENT (source of truth — compile exactly this tree):\n${serializeASTDocument(ast)}`,
    `Respond now with ONLY the JSON object described in the output contract. No markdown fences, no commentary.`,
  ].join('\n\n');
  return { systemInstruction, userMessage };
}
export function parseCompilerLLMOutput(raw: string): CompilerLLMOutput {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '');
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    throw new Error(
      `parseCompilerLLMOutput: response was not valid JSON (${(err as Error).message}).`
    );
  }
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    typeof (parsed as Record<string, unknown>).entryFile !== 'string' ||
    !Array.isArray((parsed as Record<string, unknown>).files)
  ) {
    throw new Error('parseCompilerLLMOutput: response did not match CompilerLLMOutput shape.');
  }
  const candidate = parsed as CompilerLLMOutput;
  for (const file of candidate.files) {
    if (typeof file?.path !== 'string' || typeof file?.content !== 'string') {
      throw new Error('parseCompilerLLMOutput: encountered a malformed file entry.');
    }
  }
  if (!candidate.files.some((f) => f.path === candidate.entryFile)) {
    throw new Error('parseCompilerLLMOutput: entryFile does not match any file in "files".');
  }
  // NODE_MARKER_RULES asks the model to bracket each rendered node with
  // marker comments rather than self-report line numbers. Resolve those
  // markers into real NodeLineRange data deterministically here, and strip
  // the marker comments so they never reach shipped output.
  candidate.files = candidate.files.map((file) => {
    const { content, nodeLineRanges } = resolveNodeLineRangesAndStripMarkers(file.content);
    return {
      ...file,
      content,
      nodeLineRanges: nodeLineRanges.length > 0 ? nodeLineRanges : undefined,
    };
  });
  return candidate;
}