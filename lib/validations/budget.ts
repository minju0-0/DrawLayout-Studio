export const MAX_AST_DEPTH = 64;
export const MAX_AST_NODES = 2_000;
const MAX_EXPANDED_NODES = 10_000;

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

// Bound work before the recursive schema or component traversal is invoked.
// Follow references as well as children so a small DAG cannot expand without limit.
export function layoutBudgetError(doc: unknown): string | undefined {
  if (!record(doc)) return;
  const definitions = new Map<string, unknown>();
  const roots = [doc.root];
  if (Array.isArray(doc.components)) {
    if (doc.components.length >= MAX_AST_NODES) return 'Too many component definitions.';
    for (const definition of doc.components) {
      if (!record(definition)) continue;
      roots.push(definition.root);
      if (typeof definition.id === 'string') definitions.set(definition.id, definition.root);
    }
  }
  let count = 0;
  let expanded = 0;
  const pending = roots.map(node => ({ node, depth: 0, linked: false }));
  while (pending.length) {
    const { node, depth, linked } = pending.pop()!;
    if (depth > MAX_AST_DEPTH) return 'Maximum AST nesting depth exceeded.';
    if (!linked && ++count > MAX_AST_NODES) return 'Maximum AST node count exceeded.';
    if (++expanded > MAX_EXPANDED_NODES) return 'Maximum expanded node count exceeded.';
    if (!record(node)) continue;
    if (Array.isArray(node.children)) {
      if (node.children.length > MAX_AST_NODES) return 'Maximum AST node count exceeded.';
      if (pending.length + node.children.length > MAX_EXPANDED_NODES) return 'Maximum expanded node count exceeded.';
      for (const child of node.children) pending.push({ node: child, depth: depth + 1, linked });
    }
    if (typeof node.instanceOf === 'string' && definitions.has(node.instanceOf)) {
      pending.push({ node: definitions.get(node.instanceOf), depth: depth + 1, linked: true });
    }
  }
}
