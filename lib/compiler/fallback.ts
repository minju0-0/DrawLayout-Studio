import type { FrameworkTarget, LayoutASTDocument } from '@/types/ast';
import type { CompilerLLMOutput } from './prompts';
import { generateHTMLCSS } from './targets/htmlCss';
import { generateReactCSSModules } from './targets/reactCssModules';
import { generateReactTailwind } from './targets/reactTailwind';
import { generateVueSFC } from './targets/vueSfc';
import { generateFlutter } from './targets/flutter';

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
