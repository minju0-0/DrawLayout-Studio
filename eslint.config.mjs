import { defineConfig, globalIgnores } from 'eslint/config';
import next from 'eslint-config-next/core-web-vitals';

export default defineConfig([
  ...next,
  // The editor synchronizes drafts with external canvas selections and async output.
  // Keep rules-of-hooks and exhaustive-deps, without the compiler's effect heuristic.
  {
    files: ['components/**/*.tsx', 'lib/layout/useResolvedLayout.ts', 'lib/theme/useTheme.tsx', 'lib/persistence/useAutosave.ts'],
    rules: { 'react-hooks/set-state-in-effect': 'off' },
  },
  globalIgnores(['.compiler-validation/**', 'coverage/**', 'playwright-report/**', 'test-results/**']),
]);
