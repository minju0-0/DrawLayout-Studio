import { PayloadTooLarge, readBoundedJson } from '@/lib/validations/request';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import type { CompilerLLMOutput } from '@/lib/compiler/prompts';
import {
  buildCompilationPromptParts,
  parseCompilerLLMOutput,
} from '@/lib/compiler/prompts';
import { compileASTWithFallback } from '@/lib/compiler/fallback';
import { computeASTHash, getCachedCompilation, setCachedCompilation } from '@/lib/compiler/cache';
import { parseLayoutASTDocument, frameworkTargetSchema } from '@/lib/validations/ast';
import type { FrameworkTarget, LayoutASTDocument } from '@/types/ast';
import type { CompileSource, SSEEventMap } from '@/lib/compiler/events';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const GEMINI_MODEL = process.env.GEMINI_MODEL ?? 'gemini-2.5-flash';
const GEMINI_MAX_OUTPUT_TOKENS = 32_768;
const GEMINI_TEMPERATURE = 0.15;

const compileRequestSchema = z.object({
  document: z.unknown(),
  target: frameworkTargetSchema.optional(),
});

function encodeSSE<K extends keyof SSEEventMap>(event: K, data: SSEEventMap[K]): Uint8Array {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  return new TextEncoder().encode(payload);
}

class SSEWriter {
  private closed = false;

  constructor(private readonly controller: ReadableStreamDefaultController<Uint8Array>) {}

  send<K extends keyof SSEEventMap>(event: K, data: SSEEventMap[K]): void {
    if (this.closed) return;
    try {
      this.controller.enqueue(encodeSSE(event, data));
    } catch {
      this.closed = true;
    }
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    try {
      this.controller.close();
    } catch {
      // Controller may already be closed by runtime or client disconnect
    }
  }
}
function sendCompiledResult(
  writer: SSEWriter,
  hash: string,
  source: Exclude<CompileSource, 'cache'>,
  output: CompilerLLMOutput
): void {
  setCachedCompilation(hash, output, source);
  writer.send('done', { source, entryFile: output.entryFile, files: output.files });
}
function runDeterministicFallback(
  writer: SSEWriter,
  hash: string,
  ast: LayoutASTDocument,
  target: FrameworkTarget,
  warningMessage: string
): void {
  writer.send('warning', { message: warningMessage });
  writer.send('status', { stage: 'falling_back', message: 'Running deterministic AST-to-code transpiler.' });
  try {
    const output = compileASTWithFallback(ast, target);
    sendCompiledResult(writer, hash, 'fallback', output);
  } catch (err) {
    writer.send('error', {
      message: `Deterministic fallback compiler failed: ${(err as Error).message}`,
    });
  } finally {
    writer.close();
  }
}
async function runLLMCompilation(
  writer: SSEWriter,
  hash: string,
  ast: LayoutASTDocument,
  target: FrameworkTarget,
  signal: AbortSignal
): Promise<void> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    runDeterministicFallback(
      writer,
      hash,
      ast,
      target,
      'GEMINI_API_KEY is not configured on the server; using the deterministic fallback compiler.'
    );
    return;
  }
  writer.send('status', { stage: 'requesting_llm', message: `Requesting ${target} synthesis from Gemini.` });
  let fullText = '';
  try {
    const { systemInstruction, userMessage } = buildCompilationPromptParts(target, ast);
    const ai = new GoogleGenAI({ apiKey });
    const stream = await ai.models.generateContentStream({
      model: GEMINI_MODEL,
      contents: [{ role: 'user', parts: [{ text: userMessage }] }],
      config: {
        systemInstruction,
        abortSignal: signal,
        responseMimeType: 'application/json',
        temperature: GEMINI_TEMPERATURE,
        maxOutputTokens: GEMINI_MAX_OUTPUT_TOKENS,
      },
    });
    for await (const chunk of stream) {
      if (signal.aborted) {
        writer.close();
        return;
      }
      const text = chunk.text ?? '';
      if (text.length > 0) {
        fullText += text;
        writer.send('token', { text });
      }
    }
  } catch (err) {
    if (signal.aborted) {
      writer.close();
      return;
    }
    runDeterministicFallback(
      writer,
      hash,
      ast,
      target,
      'Gemini is unavailable. Using the deterministic compiler.'
    );
    return;
  }
  writer.send('status', { stage: 'parsing', message: 'Parsing Gemini output into compiled files.' });
  try {
    const output = parseCompilerLLMOutput(fullText);
    sendCompiledResult(writer, hash, 'llm', output);
    writer.close();
  } catch (err) {
    if (signal.aborted) {
      writer.close();
      return;
    }
    runDeterministicFallback(
      writer,
      hash,
      ast,
      target,
      'Gemini output was invalid. Using the deterministic compiler.'
    );
  }
}

// One warm process only. This is a burst guard, not a distributed billing quota.
let nextSweep = 0;
const userRateLimitMap = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 30;

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  if (now >= nextSweep) {
    for (const [id, calls] of userRateLimitMap) {
      if (now - calls[calls.length - 1] >= RATE_LIMIT_WINDOW_MS) userRateLimitMap.delete(id);
    }
    nextSweep = now + RATE_LIMIT_WINDOW_MS;
  }
  const timestamps = userRateLimitMap.get(userId) ?? [];
  const recent = timestamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    return false;
  }
  recent.push(now);
  userRateLimitMap.set(userId, recent);
  return true;
}

export async function POST(req: NextRequest): Promise<Response> {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!checkRateLimit(userId)) {
    return NextResponse.json(
      { error: 'Rate limit exceeded. Maximum 30 compilations per minute. Please try again shortly.' },
      { status: 429 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await readBoundedJson(req);
  } catch (error) {
    if (error instanceof PayloadTooLarge) {
      return NextResponse.json({ error: 'Compilation requests are limited to 1 MiB.' }, { status: 413 });
    }
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }
  const parsedRequest = compileRequestSchema.safeParse(rawBody);
  if (!parsedRequest.success) {
    return NextResponse.json(
      { error: 'Invalid request shape.', issues: parsedRequest.error.issues },
      { status: 400 }
    );
  }
  const astResult = parseLayoutASTDocument(parsedRequest.data.document);
  if (!astResult.success) {
    const details = 'issues' in astResult ? astResult.issues : astResult.structuralIssues;
    return NextResponse.json({ error: astResult.error, details }, { status: 422 });
  }
  const ast = astResult.data;
  const target: FrameworkTarget = parsedRequest.data.target ?? ast.metadata.targetFramework;
  const hash = [userId, process.env.GEMINI_API_KEY ? GEMINI_MODEL : 'local', computeASTHash(ast, target)].join(':');
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const writer = new SSEWriter(controller);
      const cached = getCachedCompilation(hash);
      if (cached) {
        writer.send('status', {
          stage: 'cache_hit',
          message: 'This exact AST + target was already compiled — serving the cached result.',
        });
        writer.send('done', {
          source: 'cache',
          entryFile: cached.output.entryFile,
          files: cached.output.files,
        });
        writer.close();
        return;
      }
      void runLLMCompilation(writer, hash, ast, target, req.signal).catch((err) => {
        writer.send('error', { message: `Unhandled compiler error: ${(err as Error).message}` });
        writer.close();
      });
    },
    cancel() {
    },
  });
  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
export async function GET(): Promise<Response> {
  return NextResponse.json(
    { error: 'Method not allowed. Use POST with { document, target? }.' },
    { status: 405 }
  );
}