import type { ComponentDefinition, ExposedProp, LayoutASTNode } from '@/types/ast';

/**
 * Resolves a single exposed prop's effective value: the instance's override
 * if one is present, otherwise the definition's declared default.
 */
export function resolvedExposedPropValue(
  prop: ExposedProp,
  overrides: Record<string, unknown> | undefined
): unknown {
  if (overrides && Object.prototype.hasOwnProperty.call(overrides, prop.key)) {
    return overrides[prop.key];
  }
  return prop.defaultValue;
}

/**
 * Resolves every exposed prop on a definition to its effective value, as a
 * flat `{ key: value }` map. Useful for UI (Phase 12's PropertiesPanel
 * instance editor) that wants "what is this prop showing right now" without
 * re-deriving override-vs-default logic itself.
 */
export function resolvedExposedPropValues(
  definition: ComponentDefinition,
  overrides: Record<string, unknown> | undefined
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const prop of definition.exposedProps) {
    out[prop.key] = resolvedExposedPropValue(prop, overrides);
  }
  return out;
}

/**
 * v1 convention for how an ExposedProp attaches to rendered output (this was
 * an open design gap in DRAWLAYOUT_PROGRESS.md — the schema defines
 * `exposedProps`/`propOverrides` but never states which AST field each prop
 * type maps to). Resolved here, once, for every consumer:
 *
 *   - type 'text'                   -> overrides the definition ROOT's `textContent`
 *   - type 'color' | 'boolean' | 'number' -> overrides `styleProps[key]` on the definition ROOT
 *
 * Only the definition's root node is prop-aware. Deeper descendants in the
 * template subtree render exactly as authored — the root is the component's
 * public surface. This keeps the mental model simple (and matches the level
 * at which `extractAsComponent` captures the original node's own
 * `layoutProps` onto the instance in `store/useCanvasStore.ts`).
 */
export function applyExposedPropsToRoot(
  root: LayoutASTNode,
  definition: ComponentDefinition,
  overrides: Record<string, unknown> | undefined
): LayoutASTNode {
  if (definition.exposedProps.length === 0) return root;
  let styleProps = root.styleProps;
  let textContent = root.textContent;
  let changed = false;
  for (const prop of definition.exposedProps) {
    const value = resolvedExposedPropValue(prop, overrides);
    if (value === undefined) continue;
    if (prop.type === 'text') {
      textContent = String(value);
    } else {
      styleProps = { ...(styleProps ?? {}), [prop.key]: value as string | number | boolean };
    }
    changed = true;
  }
  if (!changed) return root;
  return { ...root, styleProps, textContent };
}

/**
 * Returns the fully-resolved render tree for a component-instance node — the
 * referenced definition's root subtree with propOverrides applied per the
 * convention above — or `null` if the instance references an unknown/missing
 * definition. Callers should treat `null` as fail-soft (render a visible
 * placeholder) rather than throwing, since a dangling `instanceOf` shouldn't
 * take down rendering of the rest of the document.
 */
export function resolveComponentInstance(
  instanceNode: LayoutASTNode,
  components: ComponentDefinition[]
): LayoutASTNode | null {
  if (instanceNode.type !== 'component-instance' || !instanceNode.instanceOf) return null;
  const definition = components.find((c) => c.id === instanceNode.instanceOf);
  if (!definition) return null;
  return applyExposedPropsToRoot(definition.root, definition, instanceNode.propOverrides);
}

export function findComponentDefinition(
  components: ComponentDefinition[],
  componentId: string
): ComponentDefinition | null {
  return components.find((c) => c.id === componentId) ?? null;
}

/**
 * Collects the ids of every `component-instance` node under `node` whose
 * `instanceOf` matches `componentId`. Shared by the store's
 * `deleteComponentDefinition` deletion-policy check (Flag E) and by tests.
 */
export function collectComponentInstanceIds(
  node: LayoutASTNode,
  componentId: string,
  results: string[] = []
): string[] {
  if (node.type === 'component-instance' && node.instanceOf === componentId) {
    results.push(node.id);
  }
  node.children?.forEach((child) => collectComponentInstanceIds(child, componentId, results));
  return results;
}

/**
 * Finds every instance referencing `componentId`, across BOTH the live
 * document tree and every other ComponentDefinition's own template subtree
 * (a definition can legitimately instance another definition — deleting a
 * definition still referenced from inside another one would silently corrupt
 * that other definition, so both scopes must be checked).
 */
export function findComponentInstanceReferences(
  root: LayoutASTNode,
  components: ComponentDefinition[],
  componentId: string
): string[] {
  const results: string[] = [];
  collectComponentInstanceIds(root, componentId, results);
  for (const def of components) {
    if (def.id === componentId) continue;
    collectComponentInstanceIds(def.root, componentId, results);
  }
  return results;
}