import { sha1 } from '@noble/hashes/legacy.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import type { LayoutASTNode } from '@/types/ast';

export function toPascalCase(input: string): string {
  const cleaned = input.replace(/[^a-zA-Z0-9]+/g, ' ').trim();
  if (!cleaned) return 'Node';
  return cleaned
    .split(' ')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

export function toKebabCase(input: string): string {
  const cleaned = input.replace(/[^a-zA-Z0-9]+/g, '-').trim();
  if (!cleaned) return 'node';
  return (
    cleaned
      .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
      .replace(/-+/g, '-')
      .toLowerCase()
      .replace(/^-|-$/g, '') || 'node'
  );
}

/**
 * Short, deterministic disambiguator derived from the node's own id — never from
 * traversal order or a running counter. Two "Card" nodes anywhere in the tree always
 * get the same suffix on every compile, regardless of what else changed elsewhere.
 */
export function stableSuffix(id: string): string {
  // Keep historical filenames identical in Node and the browser. This is a label only.
  return bytesToHex(sha1(utf8ToBytes(id))).slice(0, 6);
}

export interface NamedNode {
  baseName: string;      // PascalCase, no suffix — e.g. "HeaderCard". For display/logging only.
  componentName: string; // PascalCase + suffix — e.g. "HeaderCardA1B2C3". Collision-safe, stable.
  fileSlug: string;      // kebab-case + suffix — e.g. "header-card-a1b2c3".
}

/**
 * Deterministic per-node naming. Same node.id + node.name always produces the same
 * componentName/fileSlug, independent of sibling order or which node happens to
 * traverse first — the property the old counter-based allocator lacked.
 */
export function nameForNode(node: Pick<LayoutASTNode, 'id' | 'name'>): NamedNode {
  const base = toPascalCase(node.name);
  const suffix = stableSuffix(node.id);
  return {
    baseName: base,
    componentName: `${base}${suffix.charAt(0).toUpperCase()}${suffix.slice(1)}`,
    fileSlug: `${toKebabCase(node.name)}-${suffix}`,
  };
}

/**
 * Parent-index chain from root to a node — useful for Phase 9.2's source map and for
 * debugging, but deliberately NOT used as a naming input: paths shift whenever a
 * sibling is inserted or removed anywhere in the tree, which is the exact instability
 * this module exists to eliminate from generated names.
 */
export function buildNodePath(root: LayoutASTNode, targetId: string): number[] | null {
  const trail: number[] = [];
  function walk(node: LayoutASTNode): boolean {
    if (node.id === targetId) return true;
    const children = node.children ?? [];
    for (let i = 0; i < children.length; i++) {
      trail.push(i);
      if (walk(children[i])) return true;
      trail.pop();
    }
    return false;
  }
  return walk(root) ? trail : null;
}

/**
 * Per-compile-pass allocator. Memoizes by node.id so repeated lookups for the same
 * node within one compile are free, but — unlike the old allocator — never consults
 * "how many nodes with this base name have I already seen", so cross-compile stability
 * holds even as unrelated parts of the tree change.
 */
export function createNameAllocator(): (node: Pick<LayoutASTNode, 'id' | 'name'>) => string {
  const assigned = new Map<string, string>();
  return (node) => {
    const existing = assigned.get(node.id);
    if (existing) return existing;
    const { componentName } = nameForNode(node);
    assigned.set(node.id, componentName);
    return componentName;
  };
}