// components/inspector/PropertiesPanel.tsx
'use client';

import React, { useState, useEffect } from 'react';
import {
  Square,
  Columns3,
  Rows3,
  Grid3x3,
  Type,
  MousePointerClick,
  Image as ImageIcon,
  TextCursorInput,
  LayoutPanelTop,
  MousePointer2,
  Plus,
  Trash2,
  Frame,
  Upload,
  X,
  Blocks,
  Sparkles,
  Unlink,
  Info,
  Sliders,
  Palette,
  Smartphone,
  Tag,
} from 'lucide-react';
import { useCanvasStore, selectSelectedNode } from '@/store/useCanvasStore';
import { cn } from '@/lib/utils';
import type {
  ASTNodeType,
  Breakpoint,
  CrossAlignment,
  DesignTokenCategory,
  DisplayMode,
  FlexDirection,
  LayoutProps,
  MainAlignment,
  SizeValue,
} from '@/types/ast';
import { DESIGN_TOKEN_CATEGORIES } from '@/types/ast';

export interface PropertiesPanelProps {
  className?: string;
  onClose?: () => void;
}

type InspectorTab = 'design' | 'tokens' | 'responsive' | 'components';

const TYPE_ICONS: Record<
  ASTNodeType,
  React.ComponentType<{ size?: number; className?: string }>
> = {
  container: Square,
  flex: Columns3,
  grid: Grid3x3,
  card: LayoutPanelTop,
  text: Type,
  button: MousePointerClick,
  input: TextCursorInput,
  image: ImageIcon,
  freehand: Square,
  'component-instance': Blocks,
  frame: Frame,
  section: Square,
  group: Square,
  rectangle: Square,
  ellipse: Square,
  line: Square,
};

function FieldLabel({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-text-muted">
      {children}
    </label>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <section className="flex flex-col gap-2 border-b border-border-default p-2.5">
      <h3 className="font-mono text-[10px] font-semibold uppercase tracking-wider text-text-muted">
        {title}
      </h3>
      {children}
    </section>
  );
}

const inputClass =
  'w-full rounded border border-border-default bg-surface-raised px-2 py-1 font-mono text-xs text-text-primary outline-none transition focus:border-accent-structure focus:ring-1 focus:ring-accent-structure placeholder:text-text-muted';
const numberClass =
  'w-full rounded border border-border-default bg-surface-raised px-2 py-1 font-mono text-xs text-text-primary outline-none transition focus:border-accent-structure focus:ring-1 focus:ring-accent-structure tabular-nums';
const selectClass =
  'w-full rounded border border-border-default bg-surface-raised px-2 py-1 font-mono text-xs text-text-primary outline-none transition focus:border-accent-structure focus:ring-1 focus:ring-accent-structure';

function DraftTextField({
  value,
  placeholder,
  multiline = false,
  onCommit,
  fieldKey,
}: {
  value: string;
  placeholder?: string;
  multiline?: boolean;
  onCommit: (next: string) => void;
  fieldKey: string;
}): React.JSX.Element {
  const [draft, setDraft] = useState(value);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (!isEditing) setDraft(value);
  }, [value, isEditing, fieldKey]);

  const commit = (): void => {
    setIsEditing(false);
    onCommit(draft);
  };

  if (multiline) {
    return (
      <textarea
        value={draft}
        rows={3}
        placeholder={placeholder}
        onChange={(e) => {
          setIsEditing(true);
          setDraft(e.target.value);
        }}
        onBlur={commit}
        className={inputClass}
      />
    );
  }

  return (
    <input
      type="text"
      value={draft}
      placeholder={placeholder}
      onChange={(e) => {
        setIsEditing(true);
        setDraft(e.target.value);
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') {
          setDraft(value);
          setIsEditing(false);
        }
      }}
      className={inputClass}
    />
  );
}

export function PropertiesPanel({ className, onClose }: PropertiesPanelProps): React.JSX.Element {
  const selectedNode = useCanvasStore(selectSelectedNode);
  const document = useCanvasStore((state) => state.document);
  const rootId = document.root.id;
  const updateNodeProps = useCanvasStore((state) => state.updateNodeProps);
  const updateNodeStyle = useCanvasStore((state) => state.updateNodeStyle);
  const updateNodeName = useCanvasStore((state) => state.updateNodeName);
  const updateNodeTransform = useCanvasStore((state) => state.updateNodeTransform);
  const updateNodePromptDirective = useCanvasStore((state) => state.updateNodePromptDirective);
  const extractAsComponent = useCanvasStore((state) => state.extractAsComponent);
  const detachComponentInstance = useCanvasStore((state) => state.detachComponentInstance);
  const overrideInstanceProp = useCanvasStore((state) => state.overrideInstanceProp);
  const addComponentInstance = useCanvasStore((state) => state.addComponentInstance);
  const activeBreakpoint = useCanvasStore((state) => state.activeBreakpoint);
  const setActiveBreakpoint = useCanvasStore((state) => state.setActiveBreakpoint);
  const setResponsiveOverride = useCanvasStore((state) => state.setResponsiveOverride);
  const clearResponsiveOverride = useCanvasStore((state) => state.clearResponsiveOverride);
  const addDesignToken = useCanvasStore((state) => state.addDesignToken);
  const removeDesignToken = useCanvasStore((state) => state.removeDesignToken);

  const [activeTab, setActiveTab] = useState<InspectorTab>('design');
  const [newTokenCategory, setNewTokenCategory] = useState<DesignTokenCategory>('color');
  const [newTokenKey, setNewTokenKey] = useState('');
  const [newTokenValue, setNewTokenValue] = useState('#388BFD');

  if (!selectedNode) {
    return (
      <aside
        className={`flex h-full flex-col overflow-y-auto border-l border-border-default bg-surface ${className ?? ''}`}
      >
        <div className="flex items-center justify-between border-b border-border-default p-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent-structure-muted text-accent-structure">
              <LayoutPanelTop size={15} />
            </span>
            <span className="text-xs font-semibold tracking-wide text-text-primary uppercase">
              Document Overview
            </span>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close properties panel"
              className="rounded p-1 text-text-muted transition hover:bg-surface-raised hover:text-text-primary"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="p-3 flex flex-col gap-3">
          <div className="rounded-lg border border-border-default bg-surface-raised p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-text-muted">Document Title</span>
              <span className="font-semibold text-text-primary">{document.metadata.title}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-text-muted">Target Framework</span>
              <span className="font-mono text-[11px] uppercase tracking-wider text-accent-generative font-semibold">
                {document.metadata.targetFramework}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-text-muted">Active Breakpoint</span>
              <span className="font-mono text-[11px] text-accent-structure font-semibold">
                {activeBreakpoint ?? 'Base (All)'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-text-muted">Design Tokens</span>
              <span className="font-mono text-[11px] text-text-primary">{document.tokens.length} defined</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-text-muted">Component Symbols</span>
              <span className="font-mono text-[11px] text-text-primary">{document.components.length} defined</span>
            </div>
          </div>

          <Section title="Document Tokens">
            {document.tokens.length === 0 ? (
              <p className="text-xs text-text-muted">No design tokens defined yet.</p>
            ) : (
              <div className="flex flex-col gap-1.5">
                {document.tokens.map((token) => (
                  <div key={token.id} className="flex items-center justify-between rounded border border-border-default bg-surface-modal px-2 py-1 text-xs">
                    <span className="font-mono text-text-primary font-medium">{token.key}</span>
                    <span className="font-mono text-[11px] text-text-secondary">{token.value}</span>
                  </div>
                ))}
              </div>
            )}
          </Section>

          <div className="rounded-lg border border-dashed border-border-default p-3 text-[11px] text-text-muted text-center">
            <MousePointer2 size={16} className="mx-auto mb-1.5 text-accent-structure" />
            Click any element on canvas or press <kbd className="rounded bg-surface-raised px-1 py-0.5 font-mono text-[10px] text-text-primary">V</kbd> to inspect its properties.
          </div>
        </div>
      </aside>
    );
  }

  const { layoutProps, styleProps } = selectedNode;
  const Icon = TYPE_ICONS[selectedNode.type] ?? Square;

  const isExtractable =
    selectedNode.id !== rootId &&
    selectedNode.type !== 'component-instance' &&
    selectedNode.type !== 'freehand';

  const patchLayout = (patch: Partial<LayoutProps>): void =>
    updateNodeProps(selectedNode.id, patch);

  const patchStyle = (patch: Record<string, string | number | boolean>): void =>
    updateNodeStyle(selectedNode.id, patch);

  const posX = selectedNode.x ?? 0;
  const posY = selectedNode.y ?? 0;
  const widthVal =
    selectedNode.width ?? (typeof layoutProps.width === 'number' ? layoutProps.width : 120);
  const heightVal =
    selectedNode.height ?? (typeof layoutProps.height === 'number' ? layoutProps.height : 40);

  const handleImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateNodeStyle(selectedNode.id, { src: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateToken = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTokenKey.trim()) return;
    addDesignToken({
      category: newTokenCategory,
      key: newTokenKey.trim().startsWith('--') ? newTokenKey.trim() : `--${newTokenKey.trim()}`,
      value: newTokenValue.trim(),
    });
    setNewTokenKey('');
  };

  const currentOverride = activeBreakpoint ? selectedNode.responsive?.[activeBreakpoint] : undefined;

  return (
    <aside
      className={`flex h-full flex-col overflow-y-auto border-l border-border-default bg-surface ${className ?? ''}`}
    >
      <div className="flex items-center justify-between border-b border-border-default p-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-structure-muted text-accent-structure">
            <Icon size={16} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <DraftTextField
              fieldKey={`${selectedNode.id}-name`}
              value={selectedNode.name}
              placeholder="Node name"
              onCommit={(next) => updateNodeName(selectedNode.id, next)}
            />
            <span className="px-0.5 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
              {selectedNode.type}
            </span>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close properties panel"
            title="Close properties"
            className="ml-2 shrink-0 rounded p-1 text-text-muted transition hover:bg-surface-raised hover:text-text-primary"
          >
            <X size={14} />
          </button>
        )}
      </div>

      <div className="flex items-center border-b border-border-default bg-surface px-1.5 py-1 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab('design')}
          className={cn(
            'flex flex-1 items-center justify-center gap-1 rounded py-1 font-mono text-[10px] uppercase tracking-wider transition',
            activeTab === 'design'
              ? 'bg-accent-structure-muted text-accent-structure font-semibold'
              : 'text-text-muted hover:bg-surface-raised hover:text-text-primary'
          )}
        >
          <Sliders size={12} />
          <span>Design</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('tokens')}
          className={cn(
            'flex flex-1 items-center justify-center gap-1 rounded py-1 font-mono text-[10px] uppercase tracking-wider transition',
            activeTab === 'tokens'
              ? 'bg-accent-structure-muted text-accent-structure font-semibold'
              : 'text-text-muted hover:bg-surface-raised hover:text-text-primary'
          )}
        >
          <Palette size={12} />
          <span>Tokens</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('responsive')}
          className={cn(
            'flex flex-1 items-center justify-center gap-1 rounded py-1 font-mono text-[10px] uppercase tracking-wider transition relative',
            activeTab === 'responsive'
              ? 'bg-accent-structure-muted text-accent-structure font-semibold'
              : 'text-text-muted hover:bg-surface-raised hover:text-text-primary'
          )}
        >
          <Smartphone size={12} />
          <span>Resp</span>
          {activeBreakpoint && currentOverride && (
            <span className="h-1.5 w-1.5 rounded-full bg-accent-generative absolute top-1 right-1" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('components')}
          className={cn(
            'flex flex-1 items-center justify-center gap-1 rounded py-1 font-mono text-[10px] uppercase tracking-wider transition',
            activeTab === 'components'
              ? 'bg-accent-structure-muted text-accent-structure font-semibold'
              : 'text-text-muted hover:bg-surface-raised hover:text-text-primary'
          )}
        >
          <Blocks size={12} />
          <span>Symbols</span>
        </button>
      </div>

      {activeTab === 'design' && (
        <div className="flex flex-col">
          {isExtractable && (
            <div className="border-b border-border-default bg-accent-structure-muted/30 p-2">
              <button
                type="button"
                onClick={() => extractAsComponent(selectedNode.id, selectedNode.name)}
                className="flex w-full items-center justify-center gap-1.5 rounded-md border border-accent-structure/30 bg-accent-structure-muted py-1.5 text-xs font-semibold text-accent-structure transition hover:border-accent-structure hover:bg-accent-structure/25"
                title="Convert this element into a reusable component symbol"
              >
                <Sparkles size={13} />
                <span>Extract as Component</span>
              </button>
            </div>
          )}

          {selectedNode.type === 'frame' && (
            <Section title="Page Size Presets">
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { label: 'Desktop', w: 1440, h: 900, icon: '🖥️' },
                  { label: 'Laptop', w: 1280, h: 800, icon: '💻' },
                  { label: 'Tablet', w: 768, h: 1024, icon: '📱' },
                  { label: 'Mobile', w: 390, h: 844, icon: '📱' },
                  { label: '1080p FHD', w: 1920, h: 1080, icon: '🖥️' },
                  { label: 'A4 Page', w: 816, h: 1056, icon: '📄' },
                ].map((p) => {
                  const isActive = widthVal === p.w && heightVal === p.h;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        updateNodeTransform(selectedNode.id, { width: p.w, height: p.h });
                        patchLayout({ width: p.w, height: p.h });
                      }}
                      className={cn(
                        'flex flex-col items-start rounded-md border p-1.5 text-left transition',
                        isActive
                          ? 'border-accent-structure bg-accent-structure-muted text-accent-structure font-semibold'
                          : 'border-border-default bg-surface-raised text-text-secondary hover:border-border-strong hover:text-text-primary'
                      )}
                    >
                      <div className="flex w-full items-center justify-between text-[11px]">
                        <span>{p.label}</span>
                        <span className="text-[9px] text-text-muted">{p.icon}</span>
                      </div>
                      <span className="text-[9px] text-text-muted font-mono">
                        {p.w} × {p.h}
                      </span>
                    </button>
                  );
                })}
              </div>
            </Section>
          )}

          <Section title="Dimensions & Position">
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <FieldLabel>X</FieldLabel>
                <input
                  type="number"
                  value={posX}
                  onChange={(e) => updateNodeTransform(selectedNode.id, { x: Number(e.target.value) })}
                  className={numberClass}
                />
              </div>
              <div className="flex flex-col gap-1">
                <FieldLabel>Y</FieldLabel>
                <input
                  type="number"
                  value={posY}
                  onChange={(e) => updateNodeTransform(selectedNode.id, { y: Number(e.target.value) })}
                  className={numberClass}
                />
              </div>
              <div className="flex flex-col gap-1">
                <FieldLabel>Width (px)</FieldLabel>
                <input
                  type="number"
                  min={10}
                  value={widthVal}
                  onChange={(e) => {
                    const w = Math.max(10, Number(e.target.value));
                    updateNodeTransform(selectedNode.id, { width: w });
                    patchLayout({ width: w });
                  }}
                  className={numberClass}
                />
              </div>
              <div className="flex flex-col gap-1">
                <FieldLabel>Height (px)</FieldLabel>
                <input
                  type="number"
                  min={10}
                  value={heightVal}
                  onChange={(e) => {
                    const h = Math.max(10, Number(e.target.value));
                    updateNodeTransform(selectedNode.id, { height: h });
                    patchLayout({ height: h });
                  }}
                  className={numberClass}
                />
              </div>
            </div>
          </Section>

          {selectedNode.type === 'freehand' && (
            <Section title="Ink Stroke">
              <div className="flex flex-col gap-2">
                <div className="flex flex-col gap-1">
                  <FieldLabel>Stroke Color</FieldLabel>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={String(styleProps?.stroke ?? '#388BFD')}
                      onChange={(e) => patchStyle({ stroke: e.target.value })}
                      className="h-7 w-10 cursor-pointer rounded border border-border-default bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={String(styleProps?.stroke ?? '#388BFD')}
                      onChange={(e) => patchStyle({ stroke: e.target.value })}
                      className={`${inputClass} flex-1`}
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <FieldLabel>Stroke Width (px)</FieldLabel>
                  <input
                    type="number"
                    min={1}
                    max={32}
                    value={Number(styleProps?.strokeWidth ?? 3)}
                    onChange={(e) => patchStyle({ strokeWidth: Math.max(1, Number(e.target.value)) })}
                    className={numberClass}
                  />
                </div>
              </div>
            </Section>
          )}

          {(selectedNode.type === 'text' || selectedNode.type === 'button' || selectedNode.type === 'input') && (
            <Section title="Text & Typography">
              <div className="flex flex-col gap-2">
                <div className="flex flex-col gap-1">
                  <FieldLabel>Content Text</FieldLabel>
                  <DraftTextField
                    fieldKey={`${selectedNode.id}-text`}
                    value={String(styleProps?.text ?? (selectedNode.type === 'button' ? 'Button' : selectedNode.type === 'input' ? 'Placeholder' : 'Heading Text'))}
                    placeholder="Enter text..."
                    onCommit={(next) => patchStyle({ text: next })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1">
                    <FieldLabel>Font Size (px)</FieldLabel>
                    <input
                      type="number"
                      min={8}
                      max={96}
                      value={Number(styleProps?.fontSize ?? 14)}
                      onChange={(e) => patchStyle({ fontSize: Math.max(8, Number(e.target.value)) })}
                      className={numberClass}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <FieldLabel>Font Weight</FieldLabel>
                    <select
                      value={String(styleProps?.fontWeight ?? 'normal')}
                      onChange={(e) => patchStyle({ fontWeight: e.target.value })}
                      className={selectClass}
                    >
                      <option value="normal">Normal (400)</option>
                      <option value="500">Medium (500)</option>
                      <option value="600">Semibold (600)</option>
                      <option value="bold">Bold (700)</option>
                    </select>
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <FieldLabel>Text Color</FieldLabel>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={String(styleProps?.color ?? '#E8EAED')}
                      onChange={(e) => patchStyle({ color: e.target.value })}
                      className="h-7 w-10 cursor-pointer rounded border border-border-default bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={String(styleProps?.color ?? '#E8EAED')}
                      onChange={(e) => patchStyle({ color: e.target.value })}
                      className={`${inputClass} flex-1`}
                    />
                  </div>
                </div>
              </div>
            </Section>
          )}

          {selectedNode.type === 'image' && (
            <Section title="Image Source">
              <div className="flex flex-col gap-2">
                <div className="flex flex-col gap-1">
                  <FieldLabel>Image URL</FieldLabel>
                  <DraftTextField
                    fieldKey={`${selectedNode.id}-src`}
                    value={String(styleProps?.src ?? '')}
                    placeholder="https://images.unsplash.com/..."
                    onCommit={(next) => patchStyle({ src: next })}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <label className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border-default bg-surface-raised py-1.5 text-xs text-text-secondary hover:border-accent-structure hover:text-text-primary transition">
                    <Upload size={13} />
                    <span>Upload Local File</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageFileUpload}
                    />
                  </label>
                </div>
              </div>
            </Section>
          )}

          {selectedNode.type !== 'freehand' && (
            <Section title="Layout Flow">
              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <FieldLabel>Display Mode</FieldLabel>
                  <select
                    value={layoutProps.display ?? 'flex'}
                    onChange={(e) => patchLayout({ display: e.target.value as DisplayMode })}
                    className={selectClass}
                  >
                    <option value="flex">Flex</option>
                    <option value="grid">Grid</option>
                    <option value="block">Block</option>
                  </select>
                </div>

                {layoutProps.display === 'flex' && (
                  <div className="flex flex-col gap-1">
                    <FieldLabel>Direction</FieldLabel>
                    <select
                      value={layoutProps.direction ?? 'column'}
                      onChange={(e) =>
                        patchLayout({ direction: e.target.value as FlexDirection })
                      }
                      className={selectClass}
                    >
                      <option value="row">Row (Horizontal)</option>
                      <option value="column">Column (Vertical)</option>
                    </select>
                  </div>
                )}

                {layoutProps.display === 'grid' && (
                  <div className="flex flex-col gap-1">
                    <FieldLabel>Grid Columns</FieldLabel>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={layoutProps.gridCols ?? 2}
                      onChange={(e) => patchLayout({ gridCols: Math.max(1, Number(e.target.value)) })}
                      className={numberClass}
                    />
                  </div>
                )}
              </div>

              {layoutProps.display !== 'block' && (
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1">
                    <FieldLabel>Main Align</FieldLabel>
                    <select
                      value={layoutProps.alignment ?? 'start'}
                      onChange={(e) => patchLayout({ alignment: e.target.value as MainAlignment })}
                      className={selectClass}
                    >
                      <option value="start">Start</option>
                      <option value="center">Center</option>
                      <option value="end">End</option>
                      <option value="between">Space Between</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <FieldLabel>Cross Align</FieldLabel>
                    <select
                      value={layoutProps.crossAlignment ?? 'start'}
                      onChange={(e) =>
                        patchLayout({ crossAlignment: e.target.value as CrossAlignment })
                      }
                      className={selectClass}
                    >
                      <option value="start">Start</option>
                      <option value="center">Center</option>
                      <option value="end">End</option>
                      <option value="stretch">Stretch</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <FieldLabel>Gap (px)</FieldLabel>
                  <input
                    type="number"
                    min={0}
                    value={layoutProps.gap ?? 0}
                    onChange={(e) => patchLayout({ gap: Math.max(0, Number(e.target.value)) })}
                    className={numberClass}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <FieldLabel>Padding (px)</FieldLabel>
                  <input
                    type="number"
                    min={0}
                    value={
                      typeof layoutProps.padding === 'number'
                        ? layoutProps.padding
                        : Array.isArray(layoutProps.padding)
                          ? layoutProps.padding[0]
                          : 0
                    }
                    onChange={(e) => patchLayout({ padding: Math.max(0, Number(e.target.value)) })}
                    className={numberClass}
                  />
                </div>
              </div>
            </Section>
          )}

          <Section title="Appearance">
            <div className="flex flex-col gap-1">
              <FieldLabel>Background Color</FieldLabel>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={String(
                    styleProps?.backgroundColor ??
                      (selectedNode.type === 'card' || selectedNode.type === 'frame'
                        ? '#151920'
                        : '#1D2229')
                  )}
                  onChange={(e) => patchStyle({ backgroundColor: e.target.value })}
                  className="h-7 w-10 cursor-pointer rounded border border-border-default bg-transparent p-0"
                />
                <input
                  type="text"
                  value={String(styleProps?.backgroundColor ?? '')}
                  placeholder="transparent / #151920"
                  onChange={(e) => patchStyle({ backgroundColor: e.target.value })}
                  className={`${inputClass} flex-1`}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <FieldLabel>Border Color</FieldLabel>
                <input
                  type="text"
                  placeholder="#57667D"
                  value={String(styleProps?.borderColor ?? '')}
                  onChange={(e) => patchStyle({ borderColor: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div className="flex flex-col gap-1">
                <FieldLabel>Border Radius (px)</FieldLabel>
                <input
                  type="number"
                  min={0}
                  value={Number(styleProps?.borderRadius ?? 0)}
                  onChange={(e) => patchStyle({ borderRadius: Number(e.target.value) })}
                  className={numberClass}
                />
              </div>
            </div>

            {selectedNode.type === 'card' && (
              <div className="flex flex-col gap-1">
                <FieldLabel>Shadow Preset</FieldLabel>
                <select
                  value={String(styleProps?.boxShadow ?? 'sm')}
                  onChange={(e) => patchStyle({ boxShadow: e.target.value })}
                  className={selectClass}
                >
                  <option value="none">None</option>
                  <option value="0 1px 3px 0 rgb(0 0 0 / 0.3)">Subtle</option>
                  <option value="0 4px 6px -1px rgb(0 0 0 / 0.4)">Medium</option>
                  <option value="0 10px 15px -3px rgb(0 0 0 / 0.5)">Elevated</option>
                </select>
              </div>
            )}
          </Section>

          {selectedNode.type !== 'freehand' && (
            <section className="flex flex-col gap-2.5 border-b border-border-default bg-accent-generative-muted/15 p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent-generative">
                  <Sparkles size={13} />
                  <span>Prompt Directive</span>
                </div>
                {selectedNode.promptDirective && (
                  <button
                    type="button"
                    onClick={() => updateNodePromptDirective(selectedNode.id, undefined)}
                    className="text-[10px] text-danger hover:underline font-medium"
                  >
                    Clear
                  </button>
                )}
              </div>
              <DraftTextField
                fieldKey={`${selectedNode.id}-promptDirective`}
                value={selectedNode.promptDirective ?? ''}
                multiline
                placeholder="Natural-language directive (e.g. frosted glass, sticky header, hover lift)..."
                onCommit={(next) => updateNodePromptDirective(selectedNode.id, next.trim() || undefined)}
              />
              <div className="flex items-start gap-1.5 text-[10px] text-text-secondary leading-tight">
                <Info size={11} className="shrink-0 text-accent-generative mt-0.5" />
                <span>
                  <strong className="text-text-primary font-medium">Precedence: </strong>
                  Directives shape style, animation, and tokens. Spatial geometry is governed by the canvas.
                </span>
              </div>
            </section>
          )}
        </div>
      )}

      {activeTab === 'tokens' && (
        <div className="flex flex-col p-3 gap-3">
          <div>
            <h4 className="text-xs font-semibold text-text-primary mb-1">Apply Token to Selection</h4>
            <p className="text-[11px] text-text-muted">
              Click a token value to apply it directly to {selectedNode.name}.
            </p>
          </div>

          {document.tokens.length === 0 ? (
            <div className="rounded border border-dashed border-border-default p-3 text-center text-xs text-text-muted">
              No design tokens in this document. Create your first token below.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {document.tokens.map((token) => (
                <div
                  key={token.id}
                  className="flex flex-col rounded-lg border border-border-default bg-surface-raised p-2.5 gap-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {token.category === 'color' && (
                        <span
                          className="h-3.5 w-3.5 rounded border border-border-default shrink-0"
                          style={{ backgroundColor: token.value }}
                        />
                      )}
                      <span className="font-mono font-medium text-text-primary truncate">{token.key}</span>
                      <span className="text-[10px] text-text-muted uppercase">({token.category})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeDesignToken(token.id)}
                      className="text-text-disabled hover:text-danger p-0.5"
                      title="Delete token"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-xs bg-surface-modal rounded px-2 py-1">
                    <span className="font-mono text-text-secondary text-[11px]">{token.value}</span>
                    <div className="flex items-center gap-1">
                      {token.category === 'color' && (
                        <>
                          <button
                            type="button"
                            onClick={() => patchStyle({ backgroundColor: token.value })}
                            className="rounded bg-accent-structure-muted px-1.5 py-0.5 text-[10px] font-medium text-accent-structure hover:bg-accent-structure hover:text-[#09151D] transition"
                          >
                            Fill
                          </button>
                          <button
                            type="button"
                            onClick={() => patchStyle({ color: token.value })}
                            className="rounded bg-accent-structure-muted px-1.5 py-0.5 text-[10px] font-medium text-accent-structure hover:bg-accent-structure hover:text-[#09151D] transition"
                          >
                            Text
                          </button>
                        </>
                      )}
                      {token.category === 'spacing' && (
                        <>
                          <button
                            type="button"
                            onClick={() => patchLayout({ gap: Number(token.value.replace(/px/, '')) || 0 })}
                            className="rounded bg-accent-structure-muted px-1.5 py-0.5 text-[10px] font-medium text-accent-structure hover:bg-accent-structure hover:text-[#09151D] transition"
                          >
                            Gap
                          </button>
                          <button
                            type="button"
                            onClick={() => patchLayout({ padding: Number(token.value.replace(/px/, '')) || 0 })}
                            className="rounded bg-accent-structure-muted px-1.5 py-0.5 text-[10px] font-medium text-accent-structure hover:bg-accent-structure hover:text-[#09151D] transition"
                          >
                            Pad
                          </button>
                        </>
                      )}
                      {token.category === 'border' && (
                        <button
                          type="button"
                          onClick={() => patchStyle({ borderRadius: Number(token.value.replace(/px/, '')) || 0 })}
                          className="rounded bg-accent-structure-muted px-1.5 py-0.5 text-[10px] font-medium text-accent-structure hover:bg-accent-structure hover:text-[#09151D] transition"
                        >
                          Radius
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleCreateToken} className="mt-2 flex flex-col gap-2 rounded-lg border border-border-default bg-surface p-2.5">
            <span className="text-xs font-semibold text-text-primary">Create New Token</span>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={newTokenCategory}
                onChange={(e) => setNewTokenCategory(e.target.value as DesignTokenCategory)}
                className={selectClass}
              >
                {DESIGN_TOKEN_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="--color-brand"
                value={newTokenKey}
                onChange={(e) => setNewTokenKey(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                placeholder="#388BFD or 16px"
                value={newTokenValue}
                onChange={(e) => setNewTokenValue(e.target.value)}
                className={inputClass}
              />
              <button
                type="submit"
                className="flex items-center gap-1 rounded bg-accent-structure px-2.5 py-1 font-mono text-xs font-semibold text-white dark:text-[#0B0F14] transition hover:brightness-110 shrink-0 active:translate-y-[0.5px]"
              >
                <Plus size={12} />
                <span>ADD</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {activeTab === 'responsive' && (
        <div className="flex flex-col p-3 gap-3">
          <div>
            <h4 className="text-xs font-semibold text-text-primary mb-1">Responsive Breakpoints</h4>
            <p className="text-[11px] text-text-muted">
              Define screen-specific overrides for width, height, layout direction, and spacing.
            </p>
          </div>

          <div className="grid grid-cols-5 gap-1 rounded-md border border-border-default bg-surface-raised p-1 text-xs">
            {(['base', 'sm', 'md', 'lg', 'xl'] as const).map((bp) => {
              const id = bp === 'base' ? null : (bp as Breakpoint);
              const isActive = activeBreakpoint === id;
              const hasOverride = id ? Boolean(selectedNode.responsive?.[id]) : false;
              return (
                <button
                  key={bp}
                  type="button"
                  onClick={() => setActiveBreakpoint(id)}
                  className={cn(
                    'flex flex-col items-center justify-center rounded py-1 text-[11px] font-medium transition relative',
                    isActive
                      ? 'bg-accent-structure text-[#09151D] font-semibold shadow-sm'
                      : 'text-text-muted hover:bg-surface hover:text-text-primary'
                  )}
                >
                  <span>{bp}</span>
                  {hasOverride && (
                    <span className="h-1 w-1 rounded-full bg-accent-generative mt-0.5" />
                  )}
                </button>
              );
            })}
          </div>

          {activeBreakpoint ? (
            <div className="flex flex-col gap-2.5">
              {/* Persistent Override Banner */}
              <div className="flex items-center justify-between rounded-lg border border-accent-generative/40 bg-accent-generative-muted/20 p-2.5 text-xs">
                <div className="flex items-center gap-1.5 font-medium text-accent-generative">
                  <Smartphone size={13} />
                  <span>Editing <strong>{activeBreakpoint}</strong> override</span>
                </div>
                {currentOverride && (
                  <button
                    type="button"
                    onClick={() => clearResponsiveOverride(selectedNode.id, activeBreakpoint)}
                    className="text-[10px] text-danger hover:underline font-medium"
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* Override Controls */}
              <div className="flex flex-col gap-2 rounded-lg border border-border-default bg-surface-raised p-3">
                <span className="text-xs font-semibold text-text-primary">
                  {activeBreakpoint.toUpperCase()} Layout Properties
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1">
                    <FieldLabel>Width (px / %)</FieldLabel>
                    <input
                      type="text"
                      placeholder="100% or 320"
                      value={String(currentOverride?.width ?? '')}
                      onChange={(e) => {
                        const val = e.target.value.trim();
                        const num = Number(val);
                        const widthVal: SizeValue | undefined =
                          val === 'auto' || val === 'full' || val.endsWith('%')
                            ? (val as SizeValue)
                            : !isNaN(num) && val !== ''
                              ? num
                              : undefined;
                        setResponsiveOverride(selectedNode.id, activeBreakpoint, {
                          width: widthVal,
                        });
                      }}
                      className={inputClass}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <FieldLabel>Direction</FieldLabel>
                    <select
                      value={currentOverride?.direction ?? ''}
                      onChange={(e) =>
                        setResponsiveOverride(selectedNode.id, activeBreakpoint, {
                          direction: (e.target.value as FlexDirection) || undefined,
                        })
                      }
                      className={selectClass}
                    >
                      <option value="">(Inherit)</option>
                      <option value="row">Row</option>
                      <option value="column">Column</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1">
                    <FieldLabel>Gap (px)</FieldLabel>
                    <input
                      type="number"
                      placeholder="Inherit"
                      value={currentOverride?.gap ?? ''}
                      onChange={(e) =>
                        setResponsiveOverride(selectedNode.id, activeBreakpoint, {
                          gap: e.target.value ? Number(e.target.value) : undefined,
                        })
                      }
                      className={numberClass}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <FieldLabel>Padding (px)</FieldLabel>
                    <input
                      type="number"
                      placeholder="Inherit"
                      value={
                        typeof currentOverride?.padding === 'number'
                          ? currentOverride.padding
                          : ''
                      }
                      onChange={(e) =>
                        setResponsiveOverride(selectedNode.id, activeBreakpoint, {
                          padding: e.target.value ? Number(e.target.value) : undefined,
                        })
                      }
                      className={numberClass}
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-border-default p-4 text-center text-xs text-text-muted">
              Select <strong>sm</strong>, <strong>md</strong>, <strong>lg</strong>, or <strong>xl</strong> above to define responsive overrides for this component.
            </div>
          )}
        </div>
      )}

      {/* --- TAB 4: COMPONENTS & SYMBOLS --- */}
      {activeTab === 'components' && (
        <div className="flex flex-col p-3 gap-3">
          {/* Symbol Instance Controls */}
          {selectedNode.type === 'component-instance' && (
            <div className="flex flex-col gap-2 rounded-lg border border-accent-structure/40 bg-accent-structure-muted/20 p-3">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-accent-structure">
                  <Blocks size={14} />
                  <span>Component Instance</span>
                </div>
                <button
                  type="button"
                  onClick={() => detachComponentInstance(selectedNode.id)}
                  className="flex items-center gap-1 rounded border border-border-default bg-surface px-2 py-0.5 text-[11px] text-text-secondary hover:border-danger hover:text-danger transition"
                >
                  <Unlink size={11} />
                  <span>Detach</span>
                </button>
              </div>

              {/* Exposed Prop Overrides */}
              <div className="flex flex-col gap-2 mt-1">
                <span className="text-[11px] font-medium uppercase tracking-wider text-text-secondary">
                  Exposed Prop Overrides
                </span>
                {selectedNode.propOverrides && Object.keys(selectedNode.propOverrides).length > 0 ? (
                  Object.entries(selectedNode.propOverrides).map(([key, val]) => (
                    <div key={key} className="flex flex-col gap-1">
                      <FieldLabel>{key}</FieldLabel>
                      <input
                        type="text"
                        value={String(val ?? '')}
                        onChange={(e) => overrideInstanceProp(selectedNode.id, key, e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-text-muted">No prop overrides active on this instance.</p>
                )}
              </div>
            </div>
          )}

          {/* Extract as Component */}
          {isExtractable && (
            <div className="rounded-lg border border-border-default bg-surface-raised p-3 flex flex-col gap-2">
              <span className="text-xs font-semibold text-text-primary">Create Reusable Symbol</span>
              <p className="text-[11px] text-text-muted">
                Extract this element and its children into a master component definition.
              </p>
              <button
                type="button"
                onClick={() => extractAsComponent(selectedNode.id, selectedNode.name)}
                className="flex items-center justify-center gap-1.5 rounded-md bg-accent-structure px-3 py-1.5 text-xs font-semibold text-[#09151D] transition hover:brightness-110"
              >
                <Sparkles size={13} />
                <span>Extract as Component</span>
              </button>
            </div>
          )}

          {/* Master Component List */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-text-primary">Document Symbols</span>
            {document.components.length === 0 ? (
              <div className="rounded border border-dashed border-border-default p-3 text-center text-xs text-text-muted">
                No component definitions in this document yet.
              </div>
            ) : (
              document.components.map((comp) => (
                <div
                  key={comp.id}
                  className="flex items-center justify-between rounded-lg border border-border-default bg-surface-raised p-2.5 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Blocks size={14} className="text-accent-structure shrink-0" />
                    <span className="font-semibold text-text-primary truncate">{comp.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => addComponentInstance(document.root.id, comp.id)}
                    className="rounded bg-accent-structure-muted px-2 py-0.5 text-[11px] font-medium text-accent-structure hover:bg-accent-structure hover:text-[#09151D] transition"
                  >
                    Insert Instance
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </aside>
  );
}

export default PropertiesPanel;