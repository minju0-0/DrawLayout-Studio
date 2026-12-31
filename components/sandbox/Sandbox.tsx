'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Boxes, Download, FileJson, MousePointer2, PenLine, Plus, Redo2, RotateCcw, Undo2 } from 'lucide-react';
import { useCanvasStore } from '@/store/useCanvasStore';
import { FRAMEWORK_ORDER, FRAMEWORK_LABELS } from '@/lib/framework-targets';
import { STARTER_TEMPLATES } from '@/lib/templates/starterTemplates';
import { compileASTWithFallback } from '@/lib/compiler/fallback';
import { downloadCompiledProjectZip } from '@/lib/exporter/zip';
import { CodePane, CopyButton } from '@/components/inspector/CodeInspector';
import { CompileDiffView } from '@/components/inspector/CompileDiffView';
import { PreviewIframe } from '@/components/inspector/PreviewIframe';
import { openTemplate, saveDraft, type Session } from './session';
import type { FrameworkTarget, LayoutASTDocument, LayoutASTNode } from '@/types/ast';
import styles from './Sandbox.module.css';

const VectorCanvas = dynamic(() => import('@/components/canvas/VectorCanvas'), {
  ssr: false,
  loading: () => <p className="flex h-full items-center justify-center text-sm text-[#a6b6c9]">Loading canvas…</p>,
});

function Canvas() {
  const area = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) =>
      setSize({ width: Math.floor(contentRect.width), height: Math.floor(contentRect.height) })
    );
    observer.observe(area.current!);
    return () => observer.disconnect();
  }, []);
  return <div ref={area} className="h-full">{size.width > 0 && <VectorCanvas {...size} />}</div>;
}

function flatten(node: LayoutASTNode): LayoutASTNode[] {
  return [node, ...(node.children ?? []).flatMap(flatten)];
}

function compile(doc: LayoutASTDocument, target: FrameworkTarget) {
  return { ...compileASTWithFallback(doc, target), source: 'fallback' as const };
}

function exportDocument(doc: LayoutASTDocument) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'drawlayout.ast.json';
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Sandbox({ cloudEnabled }: { cloudEnabled: boolean }) {
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => { setSession(openTemplate()); }, []);
  if (!session) return <main className={styles.shell} aria-busy="true"><p className="p-6">Opening sandbox…</p></main>;
  return <Workbench key={session.baseline.root.id} session={session} cloudEnabled={cloudEnabled}
    open={(id, reset) => setSession(openTemplate(id, reset))} />;
}

function Workbench({ session, open, cloudEnabled }: {
  session: Session;
  open: (id: string, reset?: boolean) => void;
  cloudEnabled: boolean;
}) {
  const doc = useCanvasStore(s => s.document);
  const selected = useCanvasStore(s => s.selectedNodeId);
  const canUndo = useCanvasStore(s => s.history.past.length > 0);
  const canRedo = useCanvasStore(s => s.history.future.length > 0);
  const tool = useCanvasStore(s => s.activeTool);
  const store = useCanvasStore.getState();
  const [status, setStatus] = useState(session.status);
  const [canvas, setCanvas] = useState(session.id === 'blank');
  const [diff, setDiff] = useState(false);
  const [path, setPath] = useState('');
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const target = doc.metadata.targetFramework;
  const nodes = useMemo(() => flatten(doc.root), [doc.root]);
  const layer = nodes.find(n => n.id === selected) ?? nodes.find(n => n.name === 'Hero Headline')
    ?? nodes.find(n => n.type === 'text') ?? doc.root;
  const result = useMemo(() => compile(doc, target), [doc, target]);
  const preview = useMemo(() => target === 'html-css' ? result : compile(doc, 'html-css'), [target, result, doc]);
  const original = useMemo(() => compile(session.baseline, target), [session.baseline, target]);
  const entry = result.files.find(f => f.path === result.entryFile)!;
  const active = result.files.find(f => f.path === path) ??
    result.files.find(f => f.nodeLineRanges?.some(r => r.nodeId === layer.id)) ?? entry;

  useEffect(() => { setStatus(saveDraft(session, doc)); }, [session, doc]);

  function select(id: string | null) {
    store.selectNode(id);
    setPath('');
  }

  function addText() {
    const id = store.addNode(doc.root.id, {
      name: 'Text', type: 'text', textContent: 'New text',
      layoutProps: { display: 'block', height: 36, width: 'full' },
      styleProps: { color: session.id === 'blank' ? '#234e91' : '#e9eff7', fontSize: 18 },
    });
    select(id);
  }

  async function download() {
    setError('');
    setExporting(true);
    try {
      await downloadCompiledProjectZip(result, doc.metadata.title + '-' + target);
    } catch {
      setError('ZIP export failed. Try again or save the AST.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <main className={styles.shell}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand}><Boxes size={21} /> DrawLayout</Link>
        <h1>Sandbox</h1>
        <span role="status" className={styles.status}>{status}</span>
        <div className={styles.actions}>
          {cloudEnabled && <Link href="/login" prefetch={false}>Sign in for cloud projects</Link>}
          <button onClick={() => exportDocument(doc)}><FileJson size={16} /> AST JSON</button>
          <button className={styles.primary} disabled={exporting} onClick={download}>
            <Download size={16} /> {exporting ? 'Packing…' : 'Download ZIP'}
          </button>
        </div>
      </header>
      {error && <p role="alert">{error}</p>}
      <div className={styles.panes}>
        <section className={styles.design} aria-label="Layout editor">
          <div className={styles.bar}>
            <select aria-label="Starter template" value={session.id} onChange={e => open(e.target.value)}>
              {STARTER_TEMPLATES.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <button aria-label="Undo" disabled={!canUndo} onClick={store.undo}><Undo2 size={16} /></button>
            <button aria-label="Redo" disabled={!canRedo} onClick={store.redo}><Redo2 size={16} /></button>
            <button onClick={() => {
              if (window.confirm('Replace this local draft with the original template?')) open(session.id, true);
            }}><RotateCcw size={14} /> Reset</button>
          </div>
          <div className={styles.bar}>
            <button aria-pressed={!canvas} onClick={() => setCanvas(false)}>HTML preview</button>
            <button aria-pressed={canvas} onClick={() => setCanvas(true)}>Canvas</button>
            {canvas && <>
              <button aria-label="Select" aria-pressed={tool === 'select'} onClick={() => store.setActiveTool('select')}><MousePointer2 size={15} /></button>
              <button aria-label="Draw" aria-pressed={tool === 'pen'} onClick={() => store.setActiveTool('pen')}><PenLine size={15} /></button>
            </>}
            <button onClick={addText}><Plus size={15} /> Text</button>
          </div>
          <div className={styles.stage}>
            {canvas ? <Canvas /> : (
              <PreviewIframe result={preview} target="html-css" isCompiling={false} errorMessage={null}
                highlightedNodeId={selected} onNodeHighlightChange={select} />
            )}
          </div>
          <div className={styles.fields}>
            <label>Layer
              <select value={layer.id} onChange={e => select(e.target.value)}>
                {nodes.map((n, i) => <option key={n.id} value={n.id}>{i + 1} · {n.name}</option>)}
              </select>
            </label>
            {['button', 'text', 'input'].includes(layer.type) ? (
              <label>{layer.type === 'input' ? 'Placeholder' : 'Text content'}
                <input value={layer.type === 'input' ? String(layer.styleProps?.placeholder ?? '') : layer.textContent ?? ''}
                  maxLength={10000} onChange={e => layer.type === 'input'
                    ? store.updateNodeStyle(layer.id, { placeholder: e.target.value })
                    : store.updateNodeContent(layer.id, e.target.value)} />
              </label>
            ) : layer.children ? (
              <label>Gap · {layer.layoutProps.gap ?? 0}px
                <input type="range" min={0} max={96} value={layer.layoutProps.gap ?? 0}
                  onChange={e => store.updateNodeProps(layer.id, { gap: Number(e.target.value) })} />
              </label>
            ) : <button onClick={() => store.removeNode(layer.id)}>Remove layer</button>}
          </div>
        </section>
        <section aria-label="Compiler output" className={styles.output}>
          <div className={styles.bar}>
            <select aria-label="Export target" value={target} onChange={e => {
              store.setTargetFramework(e.target.value as FrameworkTarget);
              setPath('');
            }}>
              {FRAMEWORK_ORDER.map(t => <option key={t} value={t}>{FRAMEWORK_LABELS[t]}</option>)}
            </select>
            <button aria-pressed={!diff} onClick={() => setDiff(false)}>Code</button>
            <button aria-pressed={diff} onClick={() => setDiff(true)}>Diff</button>
          </div>
          {diff ? (
            <div className="min-h-0 flex-1"><CompileDiffView previous={original} current={result} /></div>
          ) : <>
            <div className={`${styles.bar} ${styles.fileBar}`}>
              <select aria-label="Generated file" value={active.path} onChange={e => setPath(e.target.value)}>
                {result.files.map(f => <option key={f.path} value={f.path}>{f.path}</option>)}
              </select>
              <div className="shrink-0"><CopyButton content={active.content} /></div>
            </div>
            <div className={styles.code}>
              <CodePane content={active.content} path={active.path} />
            </div>
            <details open className={styles.inspector}>
              <summary>Layer AST · {layer.name}</summary>
              <pre>{JSON.stringify(layer, null, 2)}</pre>
            </details>
          </>}
          <footer className={styles.caption}>{nodes.length} layers · {result.files.length} files · Compiled locally</footer>
        </section>
      </div>
    </main>
  );
}
