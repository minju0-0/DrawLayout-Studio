import { createHash } from 'crypto';
import type { FrameworkTarget, LayoutASTDocument } from '@/types/ast';
import type { CompilerLLMOutput } from './prompts';
import type { CompileSource } from './events';

const MAX_CACHE_ENTRIES = 200;
const CACHE_TTL_MS = 1000 * 60 * 60; // 1 hour — generous enough for iterative editing sessions

export interface CacheEntry {
  output: CompilerLLMOutput;
  source: Exclude<CompileSource, 'cache'>;
  cachedAt: number;
}

// Process-lifetime singleton. Section 7's "no premature infra" stance applies here too —
// swap for Redis/Upstash only if the app ever runs multi-instance and cross-instance hits matter.
const compileCache = new Map<string, CacheEntry>();

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/**
 * Hashes only the parts of the document that can affect compiled output.
 * Deliberately excludes `metadata.{title,description,createdAt,updatedAt}` — those
 * mutate on every autosave without changing structure, tokens, or components, and
 * including them would make every recompile a guaranteed cache miss.
 */
export function computeASTHash(ast: LayoutASTDocument, target: FrameworkTarget): string {
  const hashableAst = {
    tokens: ast.tokens,
    components: ast.components,
    root: ast.root,
  };
  const payload = `${target}::${stableStringify(hashableAst)}`;
  return createHash('sha256').update(payload).digest('hex');
}

function isExpired(entry: CacheEntry): boolean {
  return Date.now() - entry.cachedAt > CACHE_TTL_MS;
}

function evictIfOverCapacity(): void {
  if (compileCache.size <= MAX_CACHE_ENTRIES) return;
  const oldestKey = compileCache.keys().next().value;
  if (oldestKey !== undefined) compileCache.delete(oldestKey);
}

export function getCachedCompilation(hash: string): CacheEntry | undefined {
  const entry = compileCache.get(hash);
  if (!entry) return undefined;
  if (isExpired(entry)) {
    compileCache.delete(hash);
    return undefined;
  }
  // Re-insert to refresh recency — Map iteration order is insertion order, so this
  // gives cheap LRU-ish eviction behavior in evictIfOverCapacity() without extra bookkeeping.
  compileCache.delete(hash);
  compileCache.set(hash, entry);
  return entry;
}

export function setCachedCompilation(
  hash: string,
  output: CompilerLLMOutput,
  source: Exclude<CompileSource, 'cache'>
): void {
  compileCache.set(hash, { output, source, cachedAt: Date.now() });
  evictIfOverCapacity();
}

export function clearCompileCache(): void {
  compileCache.clear();
}

export function compileCacheSize(): number {
  return compileCache.size;
}