import { describe, expect, it } from 'vitest';
import { compileASTWithFallback } from './fallback';
import { COMPILER_FIXTURES } from './fixtures';
import type { CompiledFile } from './prompts';
function fixture(name: string) {
  const found = COMPILER_FIXTURES.find((f) => f.name === name);
  if (!found) throw new Error(`Missing fixture "${name}" — did fixtures.ts change?`);
  return found.document;
}
function joinedContent(files: CompiledFile[]): string {
  return files.map((f) => f.content).join('\n---\n');
}
const doc = fixture('responsive-component-instances');
describe('Step 13.6 — responsive + component-instance interaction (react-tailwind)', () => {
  const { files } = compileASTWithFallback(doc, 'react-tailwind');
  const all = joinedContent(files);
  it('emits the definition root\'s own sm: responsive classes (definition-level responsiveness)', () => {
    expect(all).toContain('sm:flex-col');
    expect(all).toContain('sm:p-[4px]');
  });
  it('emits the plain non-instanced node\'s md/lg responsive classes', () => {
    expect(all).toContain('md:flex-row');
    expect(all).toContain('md:gap-[16px]');
    expect(all).toContain('lg:p-[32px]');
  });
  it('does NOT forward a base placement override for an instance with none (instance A)', () => {
    const wrapperFile = files.find((f) => f.content.includes('Definition wins at sm'));
    expect(wrapperFile).toBeDefined();
    expect(wrapperFile!.content).not.toMatch(/style=\{\{/);
  });
  it('forwards instance B\'s base padding override via inline style, not a conflicting Tailwind class', () => {
    const wrapperFile = files.find((f) => f.content.includes('Instance wins at sm'));
    expect(wrapperFile).toBeDefined();
    expect(wrapperFile!.content).toMatch(/style=\{\{\s*padding: '12px'\s*\}\}/);
  });
  it('never emits two conflicting arbitrary-value padding classes for the same breakpoint on one node', () => {
    for (const file of files) {
      const matches = file.content.match(/sm:p-\[\d+px\]/g) ?? [];
      expect(new Set(matches).size).toBeLessThanOrEqual(1);
    }
  });
});
describe('Step 13.6 — responsive + component-instance interaction (react-css-modules)', () => {
  const { files } = compileASTWithFallback(doc, 'react-css-modules');
  const cssFiles = files.filter((f) => f.path.endsWith('.module.css'));
  const allCSS = joinedContent(cssFiles);
  it('emits a mobile-first @media (min-width) block for the definition\'s own sm override', () => {
    expect(allCSS).toContain('@media (min-width: 640px)');
    expect(allCSS).toMatch(/flex-direction:\s*column/);
  });
  it("instance B's own generated CSS resolves padding to 20px at sm (instance wins), not the definition's 4px", () => {
    const instanceBCSS = cssFiles.find((f) => f.content.includes('padding: 20px'));
    expect(instanceBCSS).toBeDefined();
  });
  it("instance A's rendering carries the definition's own 4px sm padding unchanged", () => {
    expect(allCSS).toMatch(/@media \(min-width: 640px\) \{[\s\S]*?padding: 4px;/);
  });
});
describe('Step 13.6 — responsive + component-instance interaction (vue-sfc)', () => {
  const { files } = compileASTWithFallback(doc, 'vue-sfc');
  const all = joinedContent(files);
  it('generates a per-instance class distinct from the shared definition\'s own class', () => {
    expect(all).toMatch(/class="vi-[0-9a-f]{6}"/);
  });
  it("instance B's per-instance @media block resolves padding to 20px at sm, overriding the definition's 4px", () => {
    const viMatch = all.match(/\.vi-[0-9a-f]{6}\s*\{[^}]*padding:\s*12px;[^}]*\}\s*@media \(min-width: 640px\) \{[\s\S]*?padding:\s*20px;/);
    expect(viMatch).not.toBeNull();
  });
});
describe('Step 13.6 — responsive + component-instance interaction (html-css)', () => {
  const { files } = compileASTWithFallback(doc, 'html-css');
  const css = files.find((f) => f.path.endsWith('.css'));
  it('produces a styles.css file', () => {
    expect(css).toBeDefined();
  });
  it("resolves instance B's own inlined class to padding 20px at sm (instance wins over the definition's inlined 4px)", () => {
    expect(css!.content).toContain('@media (min-width: 640px)');
    const smBlocks = css!.content.match(/@media \(min-width: 640px\) \{[\s\S]*?\n\}/g) ?? [];
    const paddingValues = smBlocks.flatMap((b) => [...b.matchAll(/padding:\s*(\d+)px;/g)].map((m) => m[1]));
    expect(paddingValues).toContain('20');
    expect(paddingValues).toContain('4');
  });
});
describe('Step 13.6 — responsive + component-instance interaction (flutter)', () => {
  const { files } = compileASTWithFallback(doc, 'flutter');
  const all = joinedContent(files);
  it('wraps a responsive component-instance call site in a LayoutBuilder', () => {
    expect(all).toContain('LayoutBuilder(');
    expect(all).toContain('constraints.maxWidth >= 640');
  });
  it("resolves instance B's sm branch to padding 20, and instance A's sm branch to the definition's own padding 4", () => {
    expect(all).toMatch(/EdgeInsets\.all\(20\)/);
    expect(all).toMatch(/EdgeInsets\.all\(4\)/);
  });
});
describe('Task 9.2 — nodeLineRanges for generateFlutter', () => {
  it('every file in the main tree (file-per-node) carries a whole-file range for its own node id', () => {
    const nc = fixture('nested-containers');
    const { files } = compileASTWithFallback(nc, 'flutter');
    for (const f of files) {
      if (f.path.startsWith('lib/theme/')) continue; // tokens file, no owning node
      expect(f.nodeLineRanges, `${f.path} is missing nodeLineRanges`).toBeDefined();
      expect(f.nodeLineRanges!.length).toBeGreaterThan(0);
      const [range] = f.nodeLineRanges!;
      expect(range.startLine).toBe(1);
      // wholeFileRange: endLine = 1 + countNewlines(content); content.split('\n').length === countNewlines(content) + 1
      expect(range.endLine).toBe(f.content.split('\n').length);
    }
  });
  it('the root file keeps its nodeLineRanges after being renamed to layout.dart (regression guard)', () => {
    const nc = fixture('nested-containers');
    const { files, entryFile } = compileASTWithFallback(nc, 'flutter');
    const entry = files.find((f) => f.path === entryFile);
    expect(entry).toBeDefined();
    expect(entry!.nodeLineRanges).toBeDefined();
    expect(entry!.nodeLineRanges!.length).toBeGreaterThan(0);
    expect(entry!.nodeLineRanges![0].nodeId).toBe('root');
  });
  it('a ComponentDefinition body records a distinct range per descendant node, offset past the file header', () => {
    const { files } = compileASTWithFallback(doc, 'flutter');
    const defFile = files.find((f) => f.path === 'lib/widgets/symbols/badge.dart');
    expect(defFile).toBeDefined();
    const ids = defFile!.nodeLineRanges!.map((r) => r.nodeId);
    expect(ids).toContain('badge-root');
    expect(ids).toContain('badge-label');
    // header (imports + class decl + ctor) precedes the body, so no range should start on line 1
    for (const r of defFile!.nodeLineRanges!) {
      expect(r.startLine).toBeGreaterThan(1);
      expect(r.endLine).toBeGreaterThanOrEqual(r.startLine);
      expect(r.endLine).toBeLessThanOrEqual(defFile!.content.split('\n').length);
    }
  });
  it('a responsive ComponentDefinition root produces multiple ranges for the same node id (one per LayoutBuilder branch)', () => {
    const { files } = compileASTWithFallback(doc, 'flutter');
    const defFile = files.find((f) => f.path === 'lib/widgets/symbols/badge.dart');
    const rootRanges = defFile!.nodeLineRanges!.filter((r) => r.nodeId === 'badge-root');
    expect(rootRanges.length).toBeGreaterThanOrEqual(2);
    // Decision 2: each recorded range must cover the full wrapped expression,
    // i.e. include the EdgeInsets.all(...) Padding() wrapper, not just the bare Row/Column.
    for (const r of rootRanges) {
      const slice = defFile!.content.split('\n').slice(r.startLine - 1, r.endLine).join('\n');
      expect(slice).toMatch(/Padding\(/);
      expect(slice).toMatch(/EdgeInsets\.all\(/);
    }
  });
  it('a component-instance call site range covers the full wrapFlutterInstanceSizing() output, not just the bare constructor call', () => {
    const { files } = compileASTWithFallback(doc, 'flutter');
    const instanceFile = files.find((f) => f.path.endsWith('badge-instance-b.dart'));
    expect(instanceFile).toBeDefined();
    const range = instanceFile!.nodeLineRanges!.find((r) => r.nodeId === 'badge-instance-b');
    expect(range).toBeDefined();
    expect(range!.startLine).toBe(1);
    expect(range!.endLine).toBe(instanceFile!.content.split('\n').length);
  });
});

describe('Security — XSS and CSS injection sanitization', () => {
  it('escapes single quotes and prevents javascript: URLs in button onclick actions', () => {
    const maliciousDoc: typeof doc = {
      version: '1.0.0',
      metadata: {
        title: 'XSS Test',
        targetFramework: 'html-css',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
      tokens: [],
      components: [],
      root: {
        id: 'root-1',
        type: 'container',
        name: 'Root',
        layoutProps: { display: 'block' },
        children: [
          {
            id: 'btn-1',
            type: 'button',
            name: 'Malicious Button',
            textContent: 'Click me',
            layoutProps: { display: 'block' },
            styleProps: {
              actionType: 'url',
              actionUrl: "https://example.com', '_self'); alert('xss');",
            },
          },
          {
            id: 'btn-2',
            type: 'button',
            name: 'JS Protocol Button',
            textContent: 'JS Protocol',
            layoutProps: { display: 'block' },
            styleProps: {
              actionType: 'url',
              actionUrl: 'javascript:alert(1)',
            },
          },
        ],
      },
    };

    const { files } = compileASTWithFallback(maliciousDoc, 'html-css');
    const indexHtml = files.find((f) => f.path === 'index.html');
    expect(indexHtml).toBeDefined();
    // Verify single quote is escaped as \' so it cannot break out of JS string literal
    expect(indexHtml!.content).not.toContain("', '_self'); alert('xss');");
    expect(indexHtml!.content).toContain("\\'");
    // Verify javascript: protocol is sanitized to #
    expect(indexHtml!.content).not.toContain('javascript:alert(1)');
    expect(indexHtml!.content).toContain("window.open('#', '_blank')");
  });

  it('sanitizes malicious CSS injection in styleProps', () => {
    const maliciousCSSDoc: typeof doc = {
      version: '1.0.0',
      metadata: {
        title: 'CSS Injection Test',
        targetFramework: 'html-css',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
      tokens: [],
      components: [],
      root: {
        id: 'root-1',
        type: 'container',
        name: 'Root',
        layoutProps: { display: 'block' },
        children: [
          {
            id: 'card-1',
            type: 'card',
            name: 'Injected Card',
            layoutProps: { display: 'block' },
            styleProps: {
              color: 'red; } body { display: none; } /*',
            },
          },
        ],
      },
    };

    const { files } = compileASTWithFallback(maliciousCSSDoc, 'html-css');
    const cssFile = files.find((f) => f.path.endsWith('.css'));
    expect(cssFile).toBeDefined();
    // Must not contain curly braces or semicolons inside property value
    expect(cssFile!.content).not.toContain('body { display: none');
  });
});
describe('Target literals and styles', () => {
  it('keeps duplicate layer names distinct and emits CSS units', () => {
    const document = structuredClone(COMPILER_FIXTURES[0].document);
    const [first, second] = document.root.children!;
    first.name = second.name = 'Label';
    first.styleProps = { fontSize: 18 };
    second.styleProps = { fontSize: 22 };
    const css = compileASTWithFallback(document, 'html-css').files.find(f => f.path === 'styles.css')!;
    expect(css.content).toContain('font-size: 18px');
    expect(css.content).toContain('font-size: 22px');
    expect(css.content).toMatch(/\.label-\w+ \{/);
  });

  it('preserves literal interpolation markers in user text', () => {
    const document = structuredClone(COMPILER_FIXTURES[0].document);
    document.root.children![0].textContent = '$price\n{total}';
    const output = (target: 'flutter' | 'react-tailwind') =>
      compileASTWithFallback(document, target).files.map(f => f.content).join('\n');
    expect(output('flutter')).toContain('\\$price\\n{total}');
    expect(output('react-tailwind')).toContain('&#123;total&#125;');
  });
});
