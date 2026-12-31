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

// Per warm instance. Cold starts reset entries and separate instances never share hits.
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

// Titles appear in HTML and descriptions reach the model. Exclude only timestamps.
export function computeASTHash(ast: LayoutASTDocument, target: FrameworkTarget): string {
  const hashableAst = {
    version: ast.version,
    title: ast.metadata.title,
    description: ast.metadata.description,
    framework: ast.metadata.targetFramework,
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