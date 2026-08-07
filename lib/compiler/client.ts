import type { FrameworkTarget, LayoutASTDocument } from '@/types/ast';
import type { SSEEvent, SSEEventMap, SSEEventName } from './events';
import { isSSEEventName } from './events';

export interface CompileRequestBody {
  document: LayoutASTDocument;
  target?: FrameworkTarget;
}

export interface CompileStreamHandlers {
  onStatus?: (data: SSEEventMap['status']) => void;
  onToken?: (data: SSEEventMap['token']) => void;
  onWarning?: (data: SSEEventMap['warning']) => void;
  onDone?: (data: SSEEventMap['done']) => void;
  onError?: (data: SSEEventMap['error']) => void;
}

export class CompileRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'CompileRequestError';
  }
}

function parseSSEFrame(raw: string): SSEEvent | null {
  let eventName: string | null = null;
  const dataLines: string[] = [];

  for (const line of raw.split('\n')) {
    if (line.startsWith('event:')) {
      eventName = line.slice('event:'.length).trim();
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice('data:'.length).trim());
    }
  }

  if (!eventName || dataLines.length === 0 || !isSSEEventName(eventName)) {
    return null;
  }

  try {
    const data = JSON.parse(dataLines.join('\n')) as SSEEventMap[SSEEventName];
    return { event: eventName, data } as SSEEvent;
  } catch {
    return null;
  }
}

async function* parseSSEStream(
  body: ReadableStream<Uint8Array>,
  signal?: AbortSignal
): AsyncGenerator<SSEEvent, void, unknown> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      if (signal?.aborted) return;

      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      let boundary = buffer.indexOf('\n\n');
      while (boundary !== -1) {
        const rawFrame = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);

        const parsed = parseSSEFrame(rawFrame);
        if (parsed) yield parsed;

        boundary = buffer.indexOf('\n\n');
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export async function compileLayout(
  body: CompileRequestBody,
  handlers: CompileStreamHandlers,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetch('/api/compile', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok) {
    let details: unknown;
    try {
      details = await res.json();
    } catch {
      details = undefined;
    }
    const message =
      details !== undefined &&
      typeof details === 'object' &&
      details !== null &&
      'error' in details &&
      typeof (details as { error: unknown }).error === 'string'
        ? (details as { error: string }).error
        : `Compile request failed with status ${res.status}.`;
    throw new CompileRequestError(message, res.status, details);
  }

  if (!res.body) {
    throw new CompileRequestError('Compile response had no readable body.', res.status);
  }

  for await (const evt of parseSSEStream(res.body, signal)) {
    switch (evt.event) {
      case 'status':
        handlers.onStatus?.(evt.data);
        break;
      case 'token':
        handlers.onToken?.(evt.data);
        break;
      case 'warning':
        handlers.onWarning?.(evt.data);
        break;
      case 'done':
        handlers.onDone?.(evt.data);
        break;
      case 'error':
        handlers.onError?.(evt.data);
        break;
    }
  }
}