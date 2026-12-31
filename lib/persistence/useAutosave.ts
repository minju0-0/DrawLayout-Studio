'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { LayoutASTDocument } from '@/types/ast';

export type AutosaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export interface UseAutosaveOptions {
  layoutId: string | null;
  document: LayoutASTDocument;
  /**
   * Whether autosave is allowed to run at all. Callers should keep this
   * false until they are certain `document` reflects real, intentionally
   * loaded content for `layoutId` — e.g. while hydration from a saved
   * document is still in flight or has failed. Enabling this prematurely
   * risks persisting an unrelated (e.g. default/blank) document over the
   * real saved content.
   */
  enabled?: boolean;
  debounceMs?: number;
}

export interface UseAutosaveResult {
  status: AutosaveStatus;
  error: string | null;
  lastSavedAt: string | null;
  saveNow: () => Promise<void>;
}

const DEFAULT_DEBOUNCE_MS = 1_500;

async function persistDocument(
  layoutId: string,
  document: LayoutASTDocument
): Promise<{ success: true } | { success: false; error: string; notFound?: boolean }> {
  try {
    const response = await fetch(`/api/layouts/${layoutId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ document }),
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      return {
        success: false,
        error: body?.error ?? `Save failed with status ${response.status}.`,
        notFound: response.status === 404,
      };
    }
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Network error while saving.',
    };
  }
}

export function useAutosave({
  layoutId,
  document,
  enabled = true,
  debounceMs = DEFAULT_DEBOUNCE_MS,
}: UseAutosaveOptions): UseAutosaveResult {
  const [status, setStatus] = useState<AutosaveStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedUpdatedAtRef = useRef<string | null>(null);
  // Tracks which layoutId savedUpdatedAtRef's baseline belongs to, so that a
  // freshly (re)hydrated document is never mistaken for "dirty" just because
  // no save has happened yet in this hook instance.
  const baselineLayoutIdRef = useRef<string | null>(null);
  const inFlightRef = useRef<Promise<void> | null>(null);
  const queuedRef = useRef(false);
  const documentRef = useRef(document);
  useEffect(() => {
    documentRef.current = document;
  }, [document]);

  // A single save cycle. If a save is already running, mark that another
  // cycle is queued once the current one finishes, and return the *current*
  // in-flight promise so callers can chain off it if desired.
  const trigger = useCallback(function saveCycle(): Promise<void> {
    if (!enabled || !layoutId) return Promise.resolve();

    if (inFlightRef.current) {
      queuedRef.current = true;
      return inFlightRef.current;
    }

    if (savedUpdatedAtRef.current === documentRef.current.metadata.updatedAt) {
      return Promise.resolve();
    }

    const task = (async () => {
      setStatus('saving');
      setError(null);
      const docToSave = documentRef.current;
      const result = await persistDocument(layoutId, docToSave);
      if (result.success) {
        savedUpdatedAtRef.current = docToSave.metadata.updatedAt;
        setStatus('saved');
        setLastSavedAt(new Date().toISOString());
      } else {
        setStatus('error');
        setError(result.error);
        if (result.notFound) {
          queuedRef.current = false;
        }
      }
      inFlightRef.current = null;
      if (queuedRef.current) {
        queuedRef.current = false;
        await saveCycle();
      }
    })();

    inFlightRef.current = task;
    return task;
  }, [enabled, layoutId]);

  const saveNow = useCallback(async (): Promise<void> => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    // Keep awaiting as long as a save cycle is running/queued so callers
    // (e.g. a Cmd/Ctrl+S shortcut) get a promise that resolves only once the
    // latest document is actually persisted, not just the first in-flight one.
    await trigger();
    while (inFlightRef.current) {
      await inFlightRef.current;
    }
  }, [trigger]);

  useEffect(() => {
    if (!enabled || !layoutId) return undefined;

    if (baselineLayoutIdRef.current !== layoutId) {
      // First time autosave is live for this layoutId — treat the current
      // document as already-saved so we don't immediately re-PATCH content
      // that was just loaded verbatim from the database.
      baselineLayoutIdRef.current = layoutId;
      savedUpdatedAtRef.current = document.metadata.updatedAt;
      return undefined;
    }

    if (savedUpdatedAtRef.current === document.metadata.updatedAt) return undefined;

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      void trigger();
    }, debounceMs);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [document.metadata.updatedAt, enabled, layoutId, debounceMs, trigger]);

  // Reset all local save state if the caller switches to a different
  // layoutId (or disables autosave) without this hook instance unmounting.
  useEffect(() => {
    if (baselineLayoutIdRef.current !== null && baselineLayoutIdRef.current !== layoutId) {
      baselineLayoutIdRef.current = null;
      savedUpdatedAtRef.current = null;
      queuedRef.current = false;
      setStatus('idle');
      setError(null);
      setLastSavedAt(null);
    }
  }, [layoutId]);

  useEffect(() => {
    if (!enabled || !layoutId) return undefined;
    const handleBeforeUnload = (): void => {
      if (savedUpdatedAtRef.current !== documentRef.current.metadata.updatedAt) {
        void fetch(`/api/layouts/${layoutId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ document: documentRef.current }),
          keepalive: true,
        });
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [enabled, layoutId]);

  return { status, error, lastSavedAt, saveNow };
}