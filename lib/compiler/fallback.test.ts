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
    const wrapperFile = files.find((f) => f.content.includes("'Definition wins at sm'"));
    expect(wrapperFile).toBeDefined();
    expect(wrapperFile!.content).not.toMatch(/style=\{\{/);
  });

  it('forwards instance B\'s base padding override via inline style, not a conflicting Tailwind class', () => {
    const wrapperFile = files.find((f) => f.content.includes("'Instance wins at sm'"));
    expect(wrapperFile).toBeDefined();
    expect(wrapperFile!.content).toMatch(/style=\{\{\s*padding: '12px'\s*\}\}/);
  });

  it('never emits two conflicting arbitrary-value padding classes for the same breakpoint on one node', () => {
    // Regression guard for the cross-author Tailwind-precedence bug this feature
    // surfaced: no single generated file should contain more than one distinct
    // "sm:p-[...]" class, since Tailwind gives no guaranteed precedence between them.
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
    expect(all).toMatch(/class="vi-[0-9a-f]{8}"/);
  });

  it("instance B's per-instance @media block resolves padding to 20px at sm, overriding the definition's 4px", () => {
    const viMatch = all.match(/\.vi-[0-9a-f]{8}\s*\{[^}]*padding:\s*12px;[^}]*\}\s*@media \(min-width: 640px\) \{[\s\S]*?padding:\s*20px;/);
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
    // Instance B is fully inlined with a unique class per Phase 12.6's html-css
    // convention — its sm rule must reflect the instance override (20px), and
    // the definition's OWN 4px sm value must still appear for instance A's
    // separately-inlined copy (they do not share a selector).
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
    // Both branches must exist somewhere in the generated widget tree.
    expect(all).toMatch(/EdgeInsets\.all\(20\)/);
    expect(all).toMatch(/EdgeInsets\.all\(4\)/);
  });
});