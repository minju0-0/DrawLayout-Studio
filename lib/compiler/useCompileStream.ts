'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { FrameworkTarget, LayoutASTDocument } from '@/types/ast';
import type { SSEEventMap } from './events';
import { compileLayout, CompileRequestError } from './client';

export interface UseCompileStreamState {
  isCompiling: boolean;
  statusMessage: string | null;
  warnings: string[];
  streamedText: string;
  result: SSEEventMap['done'] | null;
  previousResult: SSEEventMap['done'] | null;
  errorMessage: string | null;
}
const INITIAL_STATE: UseCompileStreamState = {
  isCompiling: false,
  statusMessage: null,
  warnings: [],
  streamedText: '',
  result: null,
  previousResult: null,
  errorMessage: null,
};

export interface UseCompileStreamReturn extends UseCompileStreamState {
  compile: (document: LayoutASTDocument, target?: FrameworkTarget) => Promise<void>;
  cancel: () => void;
}

export function useCompileStream(): UseCompileStreamReturn {
  const [state, setState] = useState<UseCompileStreamState>(INITIAL_STATE);
  const abortRef = useRef<AbortController | null>(null);

  const compile = useCallback(
    async (document: LayoutASTDocument, target?: FrameworkTarget) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setState((prev) => ({
        ...INITIAL_STATE,
        previousResult: prev.result ?? prev.previousResult,
        isCompiling: true,
      }));

      try {
        await compileLayout(
          { document, target },
          {
            onStatus: (data) =>
              setState((prev) => ({ ...prev, statusMessage: data.message })),
            onToken: (data) =>
              setState((prev) => ({ ...prev, streamedText: prev.streamedText + data.text })),
            onWarning: (data) =>
              setState((prev) => ({ ...prev, warnings: [...prev.warnings, data.message] })),
            onDone: (data) =>
              setState((prev) => ({
                ...prev,
                result: data,
                isCompiling: false,
                statusMessage: null,
              })),
            onError: (data) =>
              setState((prev) => ({ ...prev, errorMessage: data.message, isCompiling: false })),
          },
          controller.signal
        );
      } catch (err) {
        if (controller.signal.aborted) return;
        const message =
          err instanceof CompileRequestError ? err.message : (err as Error).message;
        setState((prev) => ({ ...prev, errorMessage: message, isCompiling: false }));
      } finally {
        if (abortRef.current === controller) {
          setState((prev) => (prev.isCompiling ? { ...prev, isCompiling: false } : prev));
        }
      }
    },
    []
  );

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    setState((prev) => ({ ...prev, isCompiling: false }));
  }, []);

  useEffect(() => () => abortRef.current?.abort(), []);

  return { ...state, compile, cancel };
}