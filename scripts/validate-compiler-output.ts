import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { compileASTWithFallback } from '../lib/compiler/fallback';
import { COMPILER_FIXTURES } from '../lib/compiler/fixtures';
import { STARTER_TEMPLATES } from '../lib/templates/starterTemplates';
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
const WORKDIR = join(ROOT_DIR, '.compiler-validation', 'matrix');
const BINARIES = {
  tsc: join(ROOT_DIR, 'node_modules/typescript/bin/tsc'),
  'vue-tsc': join(ROOT_DIR, 'node_modules/vue-tsc/bin/vue-tsc.js'),
};

function writeCompiledFiles(dir: string, files: CompiledFile[]): void {
  for (const file of files) {
    const fullPath = join(dir, file.path);
    mkdirSync(dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, file.content, 'utf8');
  }
}

function runBin(binName: keyof typeof BINARIES, args: string[], cwd: string): { ok: boolean; output: string } {
  const binPath = BINARIES[binName];
  if (!existsSync(binPath)) {
    return { ok: false, output: `"${binName}" is not installed at ${binPath}. Run "npm ci" first.` };
  }
  try {
    const output = execFileSync(process.execPath, [binPath, ...args], { cwd, encoding: 'utf8', stdio: 'pipe' });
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
  return { ok: result.ok, detail: result.ok ? 'vue-tsc --noEmit passed' : result.output };
}

function precheckFlutter(dir: string, files: CompiledFile[]): { ok: boolean; detail: string } {
  writeCompiledFiles(dir, files);
  if (!files.some((file) => file.path.endsWith('.dart'))) {
    return { ok: false, detail: 'no .dart file produced' };
  }
  const problems: string[] = [];
  for (const file of files) {
    if (!file.path.endsWith('.dart')) continue;
    const opens = (file.content.match(/{/g) ?? []).length;
    const closes = (file.content.match(/}/g) ?? []).length;
    if (opens !== closes) {
      problems.push(`${file.path}: unbalanced braces (${opens} "{" vs ${closes} "}")`);
    }
    if (!/class\s+\w+/.test(file.content) || (file.content.includes('extends StatelessWidget') && !/Widget\s+build\s*\(/.test(file.content))) {
      problems.push(`${file.path}: no recognizable class or build() method found`);
    }
  }
  const ok = problems.length === 0;
  return {
    ok,
    detail: ok
      ? 'Flutter structural pre-check only (run npm run validate:flutter for SDK analysis)'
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
    const stylesheetExists = files.some((f) => f.path === referenced);
    if (!stylesheetExists) problems.push(`references stylesheet "${cssRefMatch[1]}" which is not among generated files`);
  }

  const ok = problems.length === 0;
  return { ok, detail: ok ? 'structural HTML check passed (doctype/tags/tag-balance/stylesheet ref)' : problems.join('; ') };
}

// A separate project per target keeps the CSS shim out of Tailwind checks.
// Each module uses relative imports inside its fixture's own subdirectory.
function validateBatch(dir: string, target: FrameworkTarget, files: CompiledFile[]) {
  switch (target) {
    case 'react-tailwind':
    case 'react-css-modules':
      return validateReactLike(dir, files, target === 'react-css-modules');
    case 'vue-sfc':
      return validateVueSFC(dir, files);
    default:
      throw new Error('Unexpected batch target ' + target);
  }
}

function main(): void {
  const inputs = [
    ...COMPILER_FIXTURES,
    ...STARTER_TEMPLATES.map(({ id, createDocument }) => ({
      name: 'template-' + id, document: createDocument(),
    })),
  ];
  if (process.argv.includes('--flutter')) {
    const project = join(ROOT_DIR, '.compiler-validation', 'flutter');
    rmSync(project, { recursive: true, force: true });
    mkdirSync(project, { recursive: true });
    writeFileSync(join(project, 'pubspec.yaml'), [
      'name: drawlayout_validation', 'publish_to: none',
      'environment:', "  sdk: '>=3.0.0 <4.0.0'",
      'dependencies:', '  flutter:', '    sdk: flutter', '',
    ].join('\n'));
    for (const { name, document } of inputs) {
      const output = compileASTWithFallback(document, 'flutter');
      const check = precheckFlutter(join(project, 'lib', name), output.files);
      if (!check.ok) throw new Error(name + ' - ' + check.detail);
    }
    console.log('Generated Flutter projects for', inputs.length, 'fixtures and templates');
    return;
  }

  rmSync(WORKDIR, { recursive: true, force: true });
  mkdirSync(WORKDIR, { recursive: true });

  const results: ValidationResult[] = [];
  for (const target of VALIDATED_TARGETS) {
    const dir = join(WORKDIR, target);
    const batch: CompiledFile[] = [];
    const pending: ValidationResult[] = [];
    for (const { name: fixture, document } of inputs) {
      const result = { fixture, target, ok: false, detail: '' };
      results.push(result);
      try {
        const { files, entryFile } = compileASTWithFallback(document, target);
        if (!files.some(f => f.path === entryFile && f.content.trim())) {
          throw new Error('Missing or empty entry file ' + entryFile);
        }
        if (new Set(files.map(f => f.path)).size !== files.length) {
          throw new Error('Duplicate generated file path');
        }
        if (target === 'flutter' || target === 'html-css') {
          const check = target === 'flutter' ? precheckFlutter : validateHtmlCss;
          Object.assign(result, check(join(dir, fixture), files));
        } else {
          batch.push(...files.map(file => ({ ...file, path: join(fixture, file.path) })));
          pending.push(result);
        }
      } catch (err) {
        result.detail = (err as Error).message;
      }
    }
    if (pending.length) {
      const check = validateBatch(dir, target, batch);
      if (!check.ok) console.error(check.detail);
      for (const result of pending) {
        result.ok = check.ok;
        result.detail = check.ok ? check.detail : 'Target typecheck failed. See diagnostics above.';
      }
    }
  }

  const failures = results.filter((r) => !r.ok);
  console.log('\nCompiler output validation matrix\n' + '='.repeat(60));
  for (const result of results) {
    const status = result.ok ? 'PASS' : 'FAIL';
    console.log(`[${status}] ${result.fixture} x ${result.target}`);
    if (result.ok && result.target === 'flutter') console.log('       ' + result.detail);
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