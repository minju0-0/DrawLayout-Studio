import { STARTER_TEMPLATES } from '@/lib/templates/starterTemplates';
import { parseLayoutASTDocumentOrThrow } from '@/lib/validations/ast';
import { useCanvasStore } from '@/store/useCanvasStore';
import type { LayoutASTDocument } from '@/types/ast';

const LAST = 'drawlayout:sandbox:v1';
export type Session = {
  id: string;
  baseline: LayoutASTDocument;
  status: string;
};

export function openTemplate(id?: string, reset = false): Session {
  let warning = '';
  try {
    id ??= localStorage.getItem(LAST) ?? undefined;
  } catch {
    warning = 'Storage unavailable. Export before leaving.';
  }
  const template = STARTER_TEMPLATES.find(t => t.id === id) ?? STARTER_TEMPLATES[1];
  let baseline = template.createDocument();
  let document = baseline;
  if (!reset && !warning) {
    try {
      const raw = localStorage.getItem(LAST + ':' + template.id);
      if (raw) {
        const draft = JSON.parse(raw);
        const saved = parseLayoutASTDocumentOrThrow(draft.document);
        baseline = parseLayoutASTDocumentOrThrow(draft.baseline);
        document = saved;
      }
    } catch {
      warning = 'Unreadable draft. Reset to enable saving.';
    }
  }
  const store = useCanvasStore.getState();
  store.loadDocument(document);
  store.resetView();
  store.setPan({ x: 20, y: 28 });
  store.setActiveTool('select');
  store.setPendingInsertType(null);
  return { id: template.id, baseline, status: warning };
}

export function saveDraft(session: Session, document: LayoutASTDocument) {
  if (session.status) return session.status;
  try {
    localStorage.setItem(LAST + ':' + session.id, JSON.stringify({ baseline: session.baseline, document }));
    localStorage.setItem(LAST, session.id);
    return 'Saved in this browser';
  } catch {
    return 'Could not save. Export before leaving.';
  }
}
