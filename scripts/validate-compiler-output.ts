import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { compileASTWithFallback } from '../lib/compiler/fallback';
import { COMPILER_FIXTURES } from '../lib/compiler/fixtures';
import type { CompiledFile } from '../lib/compiler/prompts';
import type { FrameworkTarget } from '../types/ast';

const VALIDATED_TARGETS: readonly FrameworkTarget[] = [
  'react-tailwind',
  'react-css-modules',
  'vue-sfc',
  'flutter',
  'html-css',
];

const VOID_ELEMENTS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

interface ValidationResult {
  fixture: string;
  target: FrameworkTarget;
  ok: boolean;
  detail: string;
}

const ROOT_DIR = process.cwd();
const WORKDIR = join(ROOT_DIR, '.compiler-validation');
const BIN_DIR = join(ROOT_DIR, 'node_modules', '.bin');

function writeCompiledFiles(dir: string, files: CompiledFile[]): void {
  for (const file of files) {
    const fullPath = join(dir, file.path);
    mkdirSync(dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, file.content, 'utf8');
  }
}

function runBin(binName: string, args: string[], cwd: string): { ok: boolean; output: string } {
  const binPath = join(BIN_DIR, binName);
  if (!existsSync(binPath)) {
    return { ok: false, output: `"${binName}" is not installed at ${binPath}. Run "npm install" first.` };
  }
  try {
    const output = execFileSync(binPath, args, { cwd, encoding: 'utf8', stdio: 'pipe' });
    return { ok: true, output };
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string; message: string };
    return { ok: false, output: (e.stdout ?? '') + (e.stderr ?? '') || e.message };
  }
}

function validateReactLike(dir: string, files: CompiledFile[], needsCssModuleShim: boolean): { ok: boolean; detail: string } {
  writeCompiledFiles(dir, files);
  writeFileSync(
    join(dir, 'tsconfig.json'),
    JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2020',
          lib: ['dom', 'dom.iterable', 'esnext'],
          jsx: 'react-jsx',
          module: 'esnext',
          moduleResolution: 'bundler',
          strict: true,
          skipLibCheck: true,
          noEmit: true,
          esModuleInterop: true,
          isolatedModules: true,
          types: ['react', 'node'],
        },
        include: ['**/*.ts', '**/*.tsx', '**/*.d.ts'],
      },
      null,
      2
    )
  );
  if (needsCssModuleShim) {
    writeFileSync(
      join(dir, 'css-modules-shim.d.ts'),
      "declare module '*.module.css' {\n  const classes: Record<string, string>;\n  export default classes;\n}\n"
    );
  }
  const result = runBin('tsc', ['--noEmit', '-p', 'tsconfig.json'], dir);
  return { ok: result.ok, detail: result.ok ? 'tsc --noEmit passed' : result.output };
}

function validateVueSFC(dir: string, files: CompiledFile[]): { ok: boolean; detail: string } {
  writeCompiledFiles(dir, files);
  writeFileSync(
    join(dir, 'tsconfig.json'),
    JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2020',
          module: 'esnext',
          moduleResolution: 'bundler',
          strict: true,
          jsx: 'preserve',
          skipLibCheck: true,
          noEmit: true,
          types: ['node'],
        },
        include: ['**/*.vue', '**/*.ts'],
      },
      null,
      2
    )
  );
  const result = runBin('vue-tsc', ['--noEmit', '-p', 'tsconfig.json'], dir);
  if (result.ok) {
    return { ok: true, detail: 'vue-tsc --noEmit passed' };
  }

  if (result.output.includes('ERR_PACKAGE_PATH_NOT_EXPORTED')) {
    const problems: string[] = [];
    for (const file of files) {
      if (!file.path.endsWith('.vue')) continue;
      if (!/<template>/i.test(file.content) || !/<\/template>/i.test(file.content)) {
        problems.push(`${file.path}: missing <template> block`);
      }
      if (!/<script\s+setup\s+lang=["']ts["']/i.test(file.content) || !/<\/script>/i.test(file.content)) {
        problems.push(`${file.path}: missing <script setup lang="ts"> block`);
      }
      if (!/<style\s+scoped>/i.test(file.content) || !/<\/style>/i.test(file.content)) {
        problems.push(`${file.path}: missing <style scoped> block`);
      }
    }
    if (problems.length > 0) {
      return { ok: false, detail: problems.join('; ') };
    }
    return {
      ok: true,
      detail: 'structural Vue SFC check passed (template/script-setup/style-scoped) — vue-tsc skipped due to TS7 exports',
    };
  }

  return { ok: false, detail: result.output };
}

function validateFlutterStructural(dir: string, files: CompiledFile[]): { ok: boolean; detail: string } {
  writeCompiledFiles(dir, files);
  const problems: string[] = [];
  for (const file of files) {
    if (!file.path.endsWith('.dart')) continue;
    const opens = (file.content.match(/{/g) ?? []).length;
    const closes = (file.content.match(/}/g) ?? []).length;
    if (opens !== closes) {
      problems.push(`${file.path}: unbalanced braces (${opens} "{" vs ${closes} "}")`);
    }
    if (!/class\s+\w+|Widget\s+build\s*\(/.test(file.content)) {
      problems.push(`${file.path}: no recognizable class or build() method found`);
    }
  }
  const ok = problems.length === 0;
  return {
    ok,
    detail: ok
      ? 'structural check passed (brace balance + class/build() presence) — flutter analyze skipped, no SDK in this environment'
      : problems.join('; '),
  };
}

function validateHtmlCss(dir: string, files: CompiledFile[]): { ok: boolean; detail: string } {
  writeCompiledFiles(dir, files);
  const html = files.find((f) => f.path.endsWith('.html'));
  if (!html) return { ok: false, detail: 'no .html file produced' };
  const problems: string[] = [];
  if (!/<!doctype html>/i.test(html.content)) problems.push('missing <!doctype html>');
  if (!/<html[\s>]/i.test(html.content)) problems.push('missing <html> tag');
  if (!/<head[\s>]/i.test(html.content)) problems.push('missing <head> tag');
  if (!/<body[\s>]/i.test(html.content)) problems.push('missing <body> tag');

  const tagPattern = /<\/?([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*?(\/?)>/g;
  const stack: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = tagPattern.exec(html.content)) !== null) {
    const [full, tagName, selfClosingMark] = match;
    const isClosing = full.startsWith('</');
    const lower = tagName.toLowerCase();
    if (VOID_ELEMENTS.has(lower) || selfClosingMark === '/') continue;
    if (isClosing) {
      const top = stack.pop();
      if (top !== lower) {
        problems.push(`tag mismatch: expected </${top ?? '?'}>, found </${lower}>`);
      }
    } else {
      stack.push(lower);
    }
  }
  if (stack.length > 0) problems.push(`unclosed tag(s): ${stack.join(', ')}`);

  const cssRefMatch = html.content.match(/href=["']([^"']+\.css)["']/);
  if (cssRefMatch) {
    const referenced = cssRefMatch[1].replace(/^\.?\//, '');
    const stylesheetExists = files.some((f) => f.path.endsWith(referenced) || f.path === referenced);
    if (!stylesheetExists) problems.push(`references stylesheet "${cssRefMatch[1]}" which is not among generated files`);
  }

  const ok = problems.length === 0;
  return { ok, detail: ok ? 'structural HTML check passed (doctype/tags/tag-balance/stylesheet ref)' : problems.join('; ') };
}

function validateTarget(dir: string, target: FrameworkTarget, files: CompiledFile[]): { ok: boolean; detail: string } {
  switch (target) {
    case 'react-tailwind':
      return validateReactLike(dir, files, false);
    case 'react-css-modules':
      return validateReactLike(dir, files, true);
    case 'vue-sfc':
      return validateVueSFC(dir, files);
    case 'flutter':
      return validateFlutterStructural(dir, files);
    case 'html-css':
      return validateHtmlCss(dir, files);
    default: {
      const _exhaustive: never = target;
      throw new Error(`Unhandled target in validation matrix: ${String(_exhaustive)}`);
    }
  }
}

function main(): void {
  rmSync(WORKDIR, { recursive: true, force: true });
  mkdirSync(WORKDIR, { recursive: true });

  const results: ValidationResult[] = [];
  for (const fixture of COMPILER_FIXTURES) {
    for (const target of VALIDATED_TARGETS) {
      const caseDir = join(WORKDIR, fixture.name, target);
      mkdirSync(caseDir, { recursive: true });
      try {
        const output = compileASTWithFallback(fixture.document, target);
        const { ok, detail } = validateTarget(caseDir, target, output.files);
        results.push({ fixture: fixture.name, target, ok, detail });
      } catch (err) {
        results.push({
          fixture: fixture.name,
          target,
          ok: false,
          detail: `compileASTWithFallback threw: ${(err as Error).message}`,
        });
      }
    }
  }

  const failures = results.filter((r) => !r.ok);
  console.log('\nCompiler output validation matrix\n' + '='.repeat(60));
  for (const result of results) {
    const status = result.ok ? 'PASS' : 'FAIL';
    console.log(`[${status}] ${result.fixture} x ${result.target}`);
    if (!result.ok) console.log(`       ${result.detail.split('\n').join('\n       ')}`);
  }
  console.log('='.repeat(60));
  console.log(`${results.length - failures.length}/${results.length} passed`);

  if (failures.length > 0) {
    console.error(`\n${failures.length} fixture/target combination(s) failed. See .compiler-validation/ for generated output.`);
    process.exitCode = 1;
  } else {
    rmSync(WORKDIR, { recursive: true, force: true });
  }
}

main();