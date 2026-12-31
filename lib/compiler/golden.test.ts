import { describe, it, expect } from 'vitest';
import { FRAMEWORK_TARGETS } from '@/types/ast';
import { compileASTWithFallback } from './fallback';
import { COMPILER_FIXTURES } from './fixtures';

describe.each(COMPILER_FIXTURES)('$name', ({ document }) => {
  it.each(FRAMEWORK_TARGETS)('matches the complete %s export', (target) => {
    const output = compileASTWithFallback(document, target);
    expect(output.files.some((file) => file.path === output.entryFile)).toBe(true);
    expect(output).toMatchSnapshot();
  });
});
