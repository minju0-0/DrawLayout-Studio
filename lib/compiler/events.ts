import type { CompiledFile } from './prompts';
export type CompileSource = 'llm' | 'fallback' | 'cache';
export interface SSEEventMap {
  status: { stage: 'requesting_llm' | 'parsing' | 'falling_back' | 'cache_hit'; message: string };
  token: { text: string };
  warning: { message: string };
  done: { source: CompileSource; entryFile: string; files: CompiledFile[] };
  error: { message: string };
}
export type SSEEventName = keyof SSEEventMap;
export type SSEEvent =
  | { event: 'status'; data: SSEEventMap['status'] }
  | { event: 'token'; data: SSEEventMap['token'] }
  | { event: 'warning'; data: SSEEventMap['warning'] }
  | { event: 'done'; data: SSEEventMap['done'] }
  | { event: 'error'; data: SSEEventMap['error'] };
const SSE_EVENT_NAMES: readonly SSEEventName[] = ['status', 'token', 'warning', 'done', 'error'];
export function isSSEEventName(value: string): value is SSEEventName {
  return (SSE_EVENT_NAMES as string[]).includes(value);
}