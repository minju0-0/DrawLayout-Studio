import { layoutBudgetError, MAX_AST_DEPTH } from './budget';
import { z } from 'zod';
import type {
  ASTNodeType,
  FrameworkTarget,
  DesignTokenCategory,
  Breakpoint,
  LayoutASTNode,
  LayoutASTDocument,
  ComponentDefinition,
} from '@/types/ast';
import {
  AST_NODE_TYPES,
  FRAMEWORK_TARGETS,
  DESIGN_TOKEN_CATEGORIES,
  BREAKPOINTS,
  LEAF_NODE_TYPES,
  OVERLAY_NODE_TYPES,
} from '@/types/ast';
export const frameworkTargetSchema: z.ZodType<FrameworkTarget> = z.enum(
  FRAMEWORK_TARGETS as [FrameworkTarget, ...FrameworkTarget[]]
);
export const astNodeTypeSchema: z.ZodType<ASTNodeType> = z.enum(
  AST_NODE_TYPES as [ASTNodeType, ...ASTNodeType[]]
);
export const designTokenCategorySchema: z.ZodType<DesignTokenCategory> = z.enum(
  DESIGN_TOKEN_CATEGORIES as [DesignTokenCategory, ...DesignTokenCategory[]]
);
export const breakpointSchema: z.ZodType<Breakpoint> = z.enum(
  BREAKPOINTS as [Breakpoint, ...Breakpoint[]]
);
export const displayModeSchema = z.enum(['flex', 'grid', 'block']);
export const flexDirectionSchema = z.enum(['row', 'column']);
export const mainAlignmentSchema = z.enum([
  'start',
  'center',
  'end',
  'between',
  'around',
]);
export const crossAlignmentSchema = z.enum(['start', 'center', 'end', 'stretch']);
export const sizeValueSchema = z.union([
  z.literal('auto'),
  z.literal('full'),
  z.number().finite(),
]);
export const spacingPairSchema = z
  .tuple([z.number().finite(), z.number().finite()])
  .describe('[top/bottom, left/right]');
export const spacingQuadSchema = z
  .tuple([
    z.number().finite(),
    z.number().finite(),
    z.number().finite(),
    z.number().finite(),
  ])
  .describe('[top, right, bottom, left]');
export const spacingValueSchema = z.union([
  z.number().finite(),
  spacingPairSchema,
  spacingQuadSchema,
]);
export const layoutPropsSchema = z
  .object({
    display: displayModeSchema,
    direction: flexDirectionSchema.optional(),
    alignment: mainAlignmentSchema.optional(),
    crossAlignment: crossAlignmentSchema.optional(),
    gap: z.number().finite().nonnegative().optional(),
    padding: spacingValueSchema.optional(),
    margin: spacingValueSchema.optional(),
    width: sizeValueSchema.optional(),
    height: sizeValueSchema.optional(),
    gridCols: z.number().int().positive().max(64).optional(),
  })
  .strict()
  .superRefine((props, ctx) => {
    if (props.display === 'grid' && props.gridCols === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "gridCols is required when display is 'grid'.",
        path: ['gridCols'],
      });
    }
    if (props.display === 'flex' && props.direction === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "direction is recommended when display is 'flex'.",
        path: ['direction'],
        fatal: false,
      });
    }
    if (props.display !== 'grid' && props.gridCols !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "gridCols is only valid when display is 'grid'.",
        path: ['gridCols'],
      });
    }
  });
export const layoutPropsPatchSchema = z
  .object({
    display: displayModeSchema.optional(),
    direction: flexDirectionSchema.optional(),
    alignment: mainAlignmentSchema.optional(),
    crossAlignment: crossAlignmentSchema.optional(),
    gap: z.number().finite().nonnegative().optional(),
    padding: spacingValueSchema.optional(),
    margin: spacingValueSchema.optional(),
    width: sizeValueSchema.optional(),
    height: sizeValueSchema.optional(),
    gridCols: z.number().int().positive().max(64).optional(),
  })
  .strict();
export const responsiveOverridesSchema = z
  .partialRecord(breakpointSchema, layoutPropsPatchSchema)
  .optional();
export const designTokenSchema = z
  .object({
    id: z.string().min(1),
    category: designTokenCategorySchema,
    key: z
      .string()
      .min(1)
      .regex(
        /^[a-zA-Z][a-zA-Z0-9-_]*$/,
        'Token key must be a valid identifier-like string.'
      ),
    value: z.string().min(1),
  })
  .strict();
export const designTokensSchema = z
  .array(designTokenSchema)
  .superRefine((tokens, ctx) => {
    const seen = new Set<string>();
    tokens.forEach((token, index) => {
      const compositeKey = `${token.category}:${token.key}`;
      if (seen.has(compositeKey)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate design token "${token.key}" in category "${token.category}".`,
          path: [index, 'key'],
        });
      }
      seen.add(compositeKey);
    });
  });
export const stylePropsSchema = z.record(
  z.string().min(1),
  z.union([z.string(), z.number(), z.boolean()])
);
export const freehandToolSchema = z.enum(['pen', 'highlighter', 'eraser']);
export const freehandStrokeSchema = z
  .object({
    points: z
      .array(z.number().finite())
      .min(4)
      .superRefine((points, ctx) => {
        if (points.length % 2 !== 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'points must be a flattened [x, y, x, y, ...] list (even length).',
          });
        }
      }),
    color: z
      .string()
      .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/, 'color must be a hex string.'),
    strokeWidth: z.number().finite().positive(),
    opacity: z.number().min(0).max(1).optional(),
    tool: freehandToolSchema,
  })
  .strict();
export const resolvedPositionSchema = z
  .object({
    x: z.number().finite(),
    y: z.number().finite(),
    width: z.number().finite().nonnegative(),
    height: z.number().finite().nonnegative(),
  })
  .strict();
export const exposedPropTypeSchema = z.enum(['text', 'color', 'boolean', 'number']);
export const exposedPropSchema = z
  .object({
    key: z.string().min(1),
    type: exposedPropTypeSchema,
    defaultValue: z.unknown(),
  })
  .strict();
export const horizontalConstraintSchema = z.enum(['left', 'right', 'left-right', 'center', 'scale']);
export const verticalConstraintSchema = z.enum(['top', 'bottom', 'top-bottom', 'center', 'scale']);
export const layoutConstraintsSchema = z
  .object({
    horizontal: horizontalConstraintSchema.optional(),
    vertical: verticalConstraintSchema.optional(),
  })
  .strict();
export const sizingModeSchema = z.enum(['fixed', 'hug', 'fill']);

export type LayoutASTNodeInput = z.infer<typeof layoutASTNodeSchema>;
export const layoutASTNodeSchema: z.ZodType<LayoutASTNode> = z.lazy(() =>
  z
    .object({
      id: z.string().min(1),
      type: astNodeTypeSchema,
      name: z.string().min(1).max(128),
      layoutProps: layoutPropsSchema,
      responsive: responsiveOverridesSchema,
      styleProps: stylePropsSchema.optional(),
      textContent: z.string().max(10_000).optional(),
      promptDirective: z.string().min(1).max(2_000).optional(),
      children: z.array(layoutASTNodeSchema).optional(),
      x: z.number().finite().optional(),
      y: z.number().finite().optional(),
      width: z.number().finite().nonnegative().optional(),
      height: z.number().finite().nonnegative().optional(),
      rotation: z.number().finite().optional(),
      autoLayout: z.boolean().optional(),
      clipContent: z.boolean().optional(),
      locked: z.boolean().optional(),
      hidden: z.boolean().optional(),
      constraints: layoutConstraintsSchema.optional(),
      sizingHorizontal: sizingModeSchema.optional(),
      sizingVertical: sizingModeSchema.optional(),
      position: resolvedPositionSchema.optional(),
      isOverlay: z.boolean().optional(),
      strokeData: z.array(freehandStrokeSchema).optional(),
      instanceOf: z.string().min(1).optional(),
      propOverrides: z.record(z.string(), z.unknown()).optional(),
    })
    .strict()
    .superRefine((node, ctx) => {
      const isLeaf = (LEAF_NODE_TYPES as ASTNodeType[]).includes(node.type);
      if (isLeaf && node.children && node.children.length > 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Node type "${node.type}" is a leaf node and cannot contain children.`,
          path: ['children'],
        });
      }
      if (node.type === 'text' && !node.textContent) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Text nodes must define non-empty textContent.',
          path: ['textContent'],
        });
      }
      if (node.type === 'button' && !node.textContent) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Button nodes should define textContent as their label.',
          path: ['textContent'],
          fatal: false,
        });
      }
      if (node.type === 'image' && node.textContent) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            'Image nodes do not use textContent; use styleProps (e.g. "src", "alt") instead.',
          path: ['textContent'],
          fatal: false,
        });
      }
      if (node.type === 'freehand') {
        if (!node.strokeData || node.strokeData.length === 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Freehand nodes must define non-empty strokeData.',
            path: ['strokeData'],
          });
        }
        if (node.isOverlay !== true) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Freehand nodes must set isOverlay: true — they never join the flex flow.",
            path: ['isOverlay'],
          });
        }
        if (node.promptDirective) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message:
              'Freehand nodes do not carry promptDirective in v1 (Section 6, rule 3).',
            path: ['promptDirective'],
          });
        }
        if (node.children && node.children.length > 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Freehand nodes are overlays and cannot contain children.',
            path: ['children'],
          });
        }
        if (!node.position) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message:
              'Freehand nodes must carry an explicit position (derived from stroke extents).',
            path: ['position'],
          });
        }
      } else if (node.strokeData) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'strokeData is only valid on freehand nodes.',
          path: ['strokeData'],
        });
      }
      if (node.type !== 'freehand' && (OVERLAY_NODE_TYPES as ASTNodeType[]).includes(node.type) === false && node.isOverlay === true) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `isOverlay: true is only valid on freehand nodes, not "${node.type}".`,
          path: ['isOverlay'],
        });
      }
      if (node.type === 'component-instance') {
        if (!node.instanceOf) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'component-instance nodes must set instanceOf to a ComponentDefinition id.',
            path: ['instanceOf'],
          });
        }
        if (node.children && node.children.length > 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message:
              'component-instance nodes resolve their subtree from the referenced ComponentDefinition and cannot carry inline children.',
            path: ['children'],
          });
        }
      } else if (node.instanceOf || node.propOverrides) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'instanceOf/propOverrides are only valid on component-instance nodes.',
          path: ['instanceOf'],
        });
      }
    })
);
export const componentDefinitionSchema: z.ZodType<ComponentDefinition> = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1).max(128),
    root: layoutASTNodeSchema,
    exposedProps: z.array(exposedPropSchema),
  })
  .strict()
  .superRefine((def, ctx) => {
    const seen = new Set<string>();
    def.exposedProps.forEach((prop, index) => {
      if (seen.has(prop.key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate exposedProp key "${prop.key}".`,
          path: ['exposedProps', index, 'key'],
        });
      }
      seen.add(prop.key);
    });
  });
export function findComponentCycles(
  components: ComponentDefinition[]
): ASTStructuralValidationIssue[] {
  const byId = new Map(components.map((c) => [c.id, c]));
  const issues: ASTStructuralValidationIssue[] = [];
  function collectInstanceRefs(node: LayoutASTNode, refs: string[]): void {
    if (node.type === 'component-instance' && node.instanceOf) {
      refs.push(node.instanceOf);
    }
    node.children?.forEach((child) => collectInstanceRefs(child, refs));
  }
  function walk(defId: string, path: string[]): void {
    if (path.includes(defId)) {
      issues.push({
        path: `components[${defId}]`,
        message: `Cyclic component reference detected: ${[...path, defId].join(' -> ')}.`,
      });
      return;
    }
    const def = byId.get(defId);
    if (!def) return;
    const refs: string[] = [];
    collectInstanceRefs(def.root, refs);
    refs.forEach((refId) => walk(refId, [...path, defId]));
  }
  components.forEach((def) => walk(def.id, []));
  return issues;
}
export interface ASTStructuralValidationIssue {
  path: string;
  message: string;
}
export interface ASTStructuralValidationResult {
  valid: boolean;
  issues: ASTStructuralValidationIssue[];
}
export function validateASTStructure(
  root: LayoutASTNode,
  components: ComponentDefinition[] = []
): ASTStructuralValidationResult {
  const issues: ASTStructuralValidationIssue[] = [];
  // seenIds is shared across the live document tree AND every component template
  // walked below: node ids must be globally unique across the whole document,
  // not just within whichever tree they happen to live in.
  const seenIds = new Set<string>();
  const componentIds = new Set(components.map((c) => c.id));
  function walk(node: LayoutASTNode, path: string, depth: number): void {
    if (depth > MAX_AST_DEPTH) {
      issues.push({
        path,
        message: `Maximum AST nesting depth (${MAX_AST_DEPTH}) exceeded.`,
      });
      return;
    }
    if (seenIds.has(node.id)) {
      issues.push({
        path,
        message: `Duplicate node id "${node.id}" found in AST.`,
      });
    } else {
      seenIds.add(node.id);
    }
    if (node.type === 'component-instance' && node.instanceOf && !componentIds.has(node.instanceOf)) {
      issues.push({
        path,
        message: `component-instance references unknown component id "${node.instanceOf}".`,
      });
    }
    node.children?.forEach((child, index) => {
      walk(child, `${path}.children[${index}]`, depth + 1);
    });
  }
  walk(root, 'root', 0);
  // Flag D fix (Section 12.2 gap, DRAWLAYOUT_PROGRESS.md): a ComponentDefinition's
  // internal template subtree was never checked for depth/duplicate-id violations —
  // only the live document tree was walked. Walk each definition's root too.
  components.forEach((component) => {
    walk(component.root, `components[${component.id}].root`, 0);
  });
  issues.push(...findComponentCycles(components));
  return { valid: issues.length === 0, issues };
}
export const layoutASTMetadataSchema = z
  .object({
    title: z.string().min(1).max(256),
    description: z.string().max(2_000).optional(),
    targetFramework: frameworkTargetSchema,
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
  })
  .strict();
export const layoutASTDocumentSchema = z
  .object({
    version: z.literal('1.0.0'),
    metadata: layoutASTMetadataSchema,
    tokens: designTokensSchema,
    components: z.array(componentDefinitionSchema),
    root: layoutASTNodeSchema,
  })
  .strict()
  .superRefine((doc, ctx) => {
    if (doc.metadata.updatedAt < doc.metadata.createdAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'metadata.updatedAt cannot precede metadata.createdAt.',
        path: ['metadata', 'updatedAt'],
      });
    }
    const seenComponentIds = new Set<string>();
    doc.components.forEach((component, index) => {
      if (seenComponentIds.has(component.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate component id "${component.id}".`,
          path: ['components', index, 'id'],
        });
      }
      seenComponentIds.add(component.id);
    });
  });
export type ASTParseResult =
  | { success: true; data: LayoutASTDocument }
  | { success: false; error: string; issues: z.ZodIssue[] }
  | {
      success: false;
      error: string;
      structuralIssues: ASTStructuralValidationIssue[];
    };
// Only normalize the lossless v1 case. Never infer an unknown version or silently
// drop component references. Structural validation still checks every instance.
function normalizeDocument(input: unknown): unknown {
  if (input && typeof input === 'object' && 'version' in input &&
      input.version === '1.0.0' && !('components' in input)) {
    return { ...input, components: [] };
  }
  return input;
}

export function parseLayoutASTDocument(input: unknown): ASTParseResult {
  const error = layoutBudgetError(input);
  if (error) return { success: false, error, structuralIssues: [{ path: 'root', message: error }] };
  const result = layoutASTDocumentSchema.safeParse(normalizeDocument(input));
  if (!result.success) {
    return {
      success: false,
      error: 'AST document failed schema validation.',
      issues: result.error.issues,
    };
  }
  const structural = validateASTStructure(result.data.root, result.data.components);
  if (!structural.valid) {
    return {
      success: false,
      error: 'AST document failed structural validation.',
      structuralIssues: structural.issues,
    };
  }
  return { success: true, data: result.data };
}
export function parseLayoutASTDocumentOrThrow(
  input: unknown
): LayoutASTDocument {
  const result = parseLayoutASTDocument(input);
  if (!result.success) {
    const detail =
      'issues' in result
        ? result.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
        : result.structuralIssues
            .map((i) => `${i.path}: ${i.message}`)
            .join('; ');
    throw new Error(`${result.error} ${detail}`);
  }
  return result.data;
}
export function parseLayoutASTNode(input: unknown) {
  return layoutASTNodeSchema.safeParse(input);
}