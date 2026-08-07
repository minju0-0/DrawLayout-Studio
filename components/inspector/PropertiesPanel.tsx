'use client';
import React, { useEffect, useState } from 'react';
import {
  Boxes,
  Columns3,
  Component,
  Grid3x3,
  Image as ImageIcon,
  LayoutPanelTop,
  MousePointer2,
  MousePointerClick,
  PenLine,
  Plus,
  TextCursorInput,
  Trash2,
  Type,
} from 'lucide-react';
import { useCanvasStore, selectSelectedNode } from '@/store/useCanvasStore';
import type {
  ASTNodeType,
  CrossAlignment,
  DisplayMode,
  FlexDirection,
  LayoutProps,
  MainAlignment,
  SizeValue,
  SpacingValue,
  StylePropValue,
} from '@/types/ast';
export interface PropertiesPanelProps {
  className?: string;
}
const TYPE_ICONS: Record<
  ASTNodeType,
  React.ComponentType<{ size?: number; className?: string }>
> = {
  container: Boxes,
  grid: Grid3x3,
  flex: Columns3,
  text: Type,
  button: MousePointerClick,
  image: ImageIcon,
  input: TextCursorInput,
  card: LayoutPanelTop,
  freehand: PenLine,
  'component-instance': Component,
};
const selectClass =
  'w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 outline-none transition-colors focus:border-sky-400';
const numberClass =
  'w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 outline-none transition-colors focus:border-sky-400';
const inputClass =
  'w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 outline-none transition-colors focus:border-sky-400';
const textAreaClass =
  'w-full resize-none rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 outline-none transition-colors focus:border-sky-400';
function FieldLabel({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <label className="px-0.5 text-[11px] font-medium uppercase tracking-wide text-slate-400">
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
    <div className="flex flex-col gap-2 border-b border-slate-200 p-3 last:border-b-0">
      <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {title}
      </span>
      {children}
    </div>
  );
}
interface EnumOption<T extends string> {
  value: T;
  label: string;
}
function EnumField<T extends string>({
  label,
  value,
  options,
  onChange,
  allowUnset = true,
}: {
  label: string;
  value: T | undefined;
  options: EnumOption<T>[];
  onChange: (next: T | undefined) => void;
  allowUnset?: boolean;
}): React.JSX.Element {
  const UNSET = '__unset__';
  return (
    <div className="flex flex-col gap-1">
      <FieldLabel>{label}</FieldLabel>
      <select
        value={value ?? UNSET}
        onChange={(e) => {
          const raw = e.target.value;
          onChange(raw === UNSET ? undefined : (raw as T));
        }}
        className={selectClass}
      >
        {allowUnset && <option value={UNSET}>Unset</option>}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
function SizeValueField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: SizeValue | undefined;
  onChange: (next: SizeValue | undefined) => void;
}): React.JSX.Element {
  const mode: 'unset' | 'auto' | 'full' | 'custom' =
    value === undefined
      ? 'unset'
      : value === 'auto'
        ? 'auto'
        : value === 'full'
          ? 'full'
          : 'custom';
  const numeric = typeof value === 'number' ? value : 0;
  return (
    <div className="flex flex-col gap-1">
      <FieldLabel>{label}</FieldLabel>
      <div className="flex gap-1">
        <select
          value={mode}
          onChange={(e) => {
            const next = e.target.value;
            if (next === 'unset') onChange(undefined);
            else if (next === 'auto') onChange('auto');
            else if (next === 'full') onChange('full');
            else onChange(numeric || 0);
          }}
          className={selectClass}
        >
          <option value="unset">Unset</option>
          <option value="auto">Auto</option>
          <option value="full">Full</option>
          <option value="custom">Fixed (px)</option>
        </select>
        {mode === 'custom' && (
          <input
            type="number"
            min={0}
            value={numeric}
            onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
            className={`${numberClass} w-16 shrink-0`}
          />
        )}
      </div>
    </div>
  );
}
type SpacingMode = 'unset' | 'uniform' | 'pair' | 'quad';
function spacingMode(value: SpacingValue | undefined): SpacingMode {
  if (value === undefined) return 'unset';
  if (Array.isArray(value)) return value.length === 4 ? 'quad' : 'pair';
  return 'uniform';
}
function SpacingField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: SpacingValue | undefined;
  onChange: (next: SpacingValue | undefined) => void;
}): React.JSX.Element {
  const mode = spacingMode(value);
  const uniform = mode === 'uniform' ? (value as number) : 0;
  const pair = mode === 'pair' ? (value as [number, number]) : [0, 0];
  const quad =
    mode === 'quad' ? (value as [number, number, number, number]) : [0, 0, 0, 0];
  return (
    <div className="flex flex-col gap-1">
      <FieldLabel>{label}</FieldLabel>
      <select
        value={mode}
        onChange={(e) => {
          const next = e.target.value as SpacingMode;
          if (next === 'unset') onChange(undefined);
          else if (next === 'uniform') onChange(0);
          else if (next === 'pair') onChange([0, 0]);
          else onChange([0, 0, 0, 0]);
        }}
        className={selectClass}
      >
        <option value="unset">Unset</option>
        <option value="uniform">Uniform</option>
        <option value="pair">Vertical / Horizontal</option>
        <option value="quad">Top / Right / Bottom / Left</option>
      </select>
      {mode === 'uniform' && (
        <input
          type="number"
          value={uniform}
          onChange={(e) => onChange(Number(e.target.value) || 0)}
          className={numberClass}
        />
      )}
      {mode === 'pair' && (
        <div className="grid grid-cols-2 gap-1">
          <input
            type="number"
            value={pair[0]}
            placeholder="V"
            onChange={(e) => onChange([Number(e.target.value) || 0, pair[1]])}
            className={numberClass}
          />
          <input
            type="number"
            value={pair[1]}
            placeholder="H"
            onChange={(e) => onChange([pair[0], Number(e.target.value) || 0])}
            className={numberClass}
          />
        </div>
      )}
      {mode === 'quad' && (
        <div className="grid grid-cols-4 gap-1">
          {(['T', 'R', 'B', 'L'] as const).map((tag, idx) => (
            <input
              key={tag}
              type="number"
              value={quad[idx]}
              placeholder={tag}
              onChange={(e) => {
                const next = [...quad] as [number, number, number, number];
                next[idx] = Number(e.target.value) || 0;
                onChange(next);
              }}
              className={numberClass}
            />
          ))}
        </div>
      )}
    </div>
  );
}
function DraftTextField({
  fieldKey,
  value,
  placeholder,
  multiline = false,
  onCommit,
}: {
  fieldKey: string;
  value: string;
  placeholder?: string;
  multiline?: boolean;
  onCommit: (next: string) => void;
}): React.JSX.Element {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [fieldKey, value]);
  const commit = (): void => {
    if (draft !== value) onCommit(draft);
  };
  if (multiline) {
    return (
      <textarea
        value={draft}
        placeholder={placeholder}
        rows={3}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        className={textAreaClass}
      />
    );
  }
  return (
    <input
      type="text"
      value={draft}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
      className={inputClass}
    />
  );
}
function inferValueKind(value: StylePropValue): 'string' | 'number' | 'boolean' {
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') return 'number';
  return 'string';
}
function coerceValue(raw: string, kind: 'string' | 'number' | 'boolean'): StylePropValue {
  if (kind === 'boolean') return raw === 'true';
  if (kind === 'number') {
    const n = Number(raw);
    return Number.isFinite(n) ? n : 0;
  }
  return raw;
}
function StylePropRow({
  entryKey,
  value,
  onRename,
  onValueChange,
  onRemove,
}: {
  entryKey: string;
  value: StylePropValue;
  onRename: (oldKey: string, newKey: string, value: StylePropValue) => void;
  onValueChange: (key: string, value: StylePropValue) => void;
  onRemove: (key: string) => void;
}): React.JSX.Element {
  const [keyDraft, setKeyDraft] = useState(entryKey);
  const [kind, setKind] = useState<'string' | 'number' | 'boolean'>(
    inferValueKind(value)
  );
  const [valueDraft, setValueDraft] = useState(String(value));
  useEffect(() => {
    setKeyDraft(entryKey);
    setKind(inferValueKind(value));
    setValueDraft(String(value));
  }, [entryKey, value]);
  const commitKey = (): void => {
    const trimmed = keyDraft.trim();
    if (!trimmed || trimmed === entryKey) {
      setKeyDraft(entryKey);
      return;
    }
    onRename(entryKey, trimmed, coerceValue(valueDraft, kind));
  };
  const commitValue = (nextKind: 'string' | 'number' | 'boolean', raw: string): void => {
    onValueChange(entryKey, coerceValue(raw, nextKind));
  };
  return (
    <div className="flex items-center gap-1">
      <input
        value={keyDraft}
        placeholder="property"
        onChange={(e) => setKeyDraft(e.target.value)}
        onBlur={commitKey}
        className={`${inputClass} w-24 shrink-0`}
      />
      <select
        value={kind}
        onChange={(e) => {
          const nextKind = e.target.value as 'string' | 'number' | 'boolean';
          setKind(nextKind);
          commitValue(nextKind, valueDraft);
        }}
        className={`${selectClass} w-16 shrink-0`}
      >
        <option value="string">Str</option>
        <option value="number">Num</option>
        <option value="boolean">Bool</option>
      </select>
      {kind === 'boolean' ? (
        <select
          value={valueDraft === 'true' ? 'true' : 'false'}
          onChange={(e) => {
            setValueDraft(e.target.value);
            commitValue('boolean', e.target.value);
          }}
          className={`${selectClass} flex-1`}
        >
          <option value="true">true</option>
          <option value="false">false</option>
        </select>
      ) : (
        <input
          type={kind === 'number' ? 'number' : 'text'}
          value={valueDraft}
          onChange={(e) => setValueDraft(e.target.value)}
          onBlur={() => commitValue(kind, valueDraft)}
          className={`${inputClass} flex-1`}
        />
      )}
      <button
        type="button"
        onClick={() => onRemove(entryKey)}
        aria-label={`Remove ${entryKey}`}
        title={`Remove ${entryKey}`}
        className="shrink-0 rounded-md p-1 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500"
      >
        <Trash2 size={13} />
      </button>
    </div>
  );
}
function StylePropsEditor({
  nodeId,
  styleProps,
}: {
  nodeId: string;
  styleProps: Record<string, StylePropValue> | undefined;
}): React.JSX.Element {
  const updateNodeStyle = useCanvasStore((state) => state.updateNodeStyle);
  const removeNodeStyle = useCanvasStore((state) => state.removeNodeStyle);
  const entries = Object.entries(styleProps ?? {});
  const handleAdd = (): void => {
    const existing = new Set(entries.map(([k]) => k));
    let candidate = 'property';
    let suffix = 1;
    while (existing.has(candidate)) {
      candidate = `property${suffix}`;
      suffix += 1;
    }
    updateNodeStyle(nodeId, { [candidate]: '' });
  };
  const handleRename = (oldKey: string, newKey: string, value: StylePropValue): void => {
    if (styleProps && newKey in styleProps) return;
    removeNodeStyle(nodeId, oldKey);
    updateNodeStyle(nodeId, { [newKey]: value });
  };
  const handleValueChange = (key: string, value: StylePropValue): void => {
    updateNodeStyle(nodeId, { [key]: value });
  };
  return (
    <div className="flex flex-col gap-1.5">
      {entries.length === 0 && (
        <p className="text-[11px] text-slate-400">No custom style overrides yet.</p>
      )}
      {entries.map(([key, value]) => (
        <StylePropRow
          key={key}
          entryKey={key}
          value={value}
          onRename={handleRename}
          onValueChange={handleValueChange}
          onRemove={(k) => removeNodeStyle(nodeId, k)}
        />
      ))}
      <button
        type="button"
        onClick={handleAdd}
        className="mt-1 inline-flex items-center justify-center gap-1.5 rounded-md border border-dashed border-slate-300 py-1.5 text-xs text-slate-500 transition-colors hover:border-sky-400 hover:text-sky-600"
      >
        <Plus size={13} />
        Add Style Override
      </button>
    </div>
  );
}
export function PropertiesPanel({ className }: PropertiesPanelProps): React.JSX.Element {
  const selectedNode = useCanvasStore(selectSelectedNode);
  const updateNodeProps = useCanvasStore((state) => state.updateNodeProps);
  const updateNodeContent = useCanvasStore((state) => state.updateNodeContent);
  const updateNodeName = useCanvasStore((state) => state.updateNodeName);
  const updateNodePromptDirective = useCanvasStore(
    (state) => state.updateNodePromptDirective
  );
  if (!selectedNode) {
    return (
      <aside
        className={`flex h-full flex-col items-center justify-center gap-2 border-l border-slate-200 bg-white p-6 text-center ${className ?? ''}`}
      >
        <MousePointer2 size={20} className="text-slate-300" />
        <p className="text-xs text-slate-400">
          Select a node on the canvas to edit its properties.
        </p>
      </aside>
    );
  }
  const { layoutProps } = selectedNode;
  const Icon = TYPE_ICONS[selectedNode.type];
  const patchLayout = (patch: Partial<LayoutProps>): void =>
    updateNodeProps(selectedNode.id, patch);
  return (
    <aside
      className={`flex h-full flex-col overflow-y-auto border-l border-slate-200 bg-white ${className ?? ''}`}
    >
      <div className="flex items-center gap-2 border-b border-slate-200 p-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-sky-50 text-sky-500">
          <Icon size={16} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <DraftTextField
            fieldKey={`${selectedNode.id}-name`}
            value={selectedNode.name}
            placeholder="Node name"
            onCommit={(next) => updateNodeName(selectedNode.id, next)}
          />
          <span className="px-0.5 text-[10px] uppercase tracking-wide text-slate-400">
            {selectedNode.type} · {selectedNode.id.slice(0, 8)}
          </span>
        </div>
      </div>
      <Section title="Content">
        {selectedNode.type !== 'image' && (
          <div className="flex flex-col gap-1">
            <FieldLabel>
              {selectedNode.type === 'text' || selectedNode.type === 'button'
                ? 'Text Content'
                : 'Text Content (optional)'}
            </FieldLabel>
            <DraftTextField
              fieldKey={`${selectedNode.id}-text`}
              value={selectedNode.textContent ?? ''}
              placeholder={selectedNode.type === 'button' ? 'Click me' : 'Enter text…'}
              multiline={selectedNode.type === 'text'}
              onCommit={(next) => updateNodeContent(selectedNode.id, next)}
            />
          </div>
        )}
        <div className="flex flex-col gap-1">
          <FieldLabel>Prompt Directive</FieldLabel>
          <DraftTextField
            fieldKey={`${selectedNode.id}-prompt`}
            value={selectedNode.promptDirective ?? ''}
            placeholder="e.g. Make this header sticky with a frosted glass effect"
            multiline
            onCommit={(next) => updateNodePromptDirective(selectedNode.id, next)}
          />
        </div>
      </Section>
      <Section title="Layout">
        <EnumField<DisplayMode>
          label="Display"
          value={layoutProps.display}
          allowUnset={false}
          options={[
            { value: 'flex', label: 'Flex' },
            { value: 'grid', label: 'Grid' },
            { value: 'block', label: 'Block' },
          ]}
          onChange={(next) => {
            if (!next) return;
            const patch: Partial<LayoutProps> = { display: next };
            if (next === 'grid') {
              patch.gridCols = layoutProps.gridCols ?? 2;
              patch.direction = undefined;
            } else {
              patch.gridCols = undefined;
              if (next === 'block') {
                patch.direction = undefined;
                patch.alignment = undefined;
                patch.crossAlignment = undefined;
              }
            }
            patchLayout(patch);
          }}
        />
        {layoutProps.display === 'flex' && (
          <EnumField<FlexDirection>
            label="Direction"
            value={layoutProps.direction}
            options={[
              { value: 'row', label: 'Row' },
              { value: 'column', label: 'Column' },
            ]}
            onChange={(next) => patchLayout({ direction: next })}
          />
        )}
        {layoutProps.display === 'grid' && (
          <div className="flex flex-col gap-1">
            <FieldLabel>Grid Columns</FieldLabel>
            <input
              type="number"
              min={1}
              max={64}
              value={layoutProps.gridCols ?? 2}
              onChange={(e) => {
                const n = Math.min(64, Math.max(1, Number(e.target.value) || 1));
                patchLayout({ gridCols: n });
              }}
              className={numberClass}
            />
          </div>
        )}
        {layoutProps.display !== 'block' && (
          <>
            <EnumField<MainAlignment>
              label="Main Alignment"
              value={layoutProps.alignment}
              options={[
                { value: 'start', label: 'Start' },
                { value: 'center', label: 'Center' },
                { value: 'end', label: 'End' },
                { value: 'between', label: 'Space Between' },
                { value: 'around', label: 'Space Around' },
              ]}
              onChange={(next) => patchLayout({ alignment: next })}
            />
            <EnumField<CrossAlignment>
              label="Cross Alignment"
              value={layoutProps.crossAlignment}
              options={[
                { value: 'start', label: 'Start' },
                { value: 'center', label: 'Center' },
                { value: 'end', label: 'End' },
                { value: 'stretch', label: 'Stretch' },
              ]}
              onChange={(next) => patchLayout({ crossAlignment: next })}
            />
          </>
        )}
        <div className="flex flex-col gap-1">
          <FieldLabel>Gap (px)</FieldLabel>
          <input
            type="number"
            min={0}
            value={layoutProps.gap ?? 0}
            onChange={(e) => patchLayout({ gap: Math.max(0, Number(e.target.value) || 0) })}
            className={numberClass}
          />
        </div>
      </Section>
      <Section title="Sizing">
        <div className="grid grid-cols-2 gap-2">
          <SizeValueField
            label="Width"
            value={layoutProps.width}
            onChange={(next) => patchLayout({ width: next })}
          />
          <SizeValueField
            label="Height"
            value={layoutProps.height}
            onChange={(next) => patchLayout({ height: next })}
          />
        </div>
      </Section>
      <Section title="Spacing">
        <SpacingField
          label="Padding"
          value={layoutProps.padding}
          onChange={(next) => patchLayout({ padding: next })}
        />
        <SpacingField
          label="Margin"
          value={layoutProps.margin}
          onChange={(next) => patchLayout({ margin: next })}
        />
      </Section>
      <Section title="Style Overrides">
        <StylePropsEditor nodeId={selectedNode.id} styleProps={selectedNode.styleProps} />
      </Section>
    </aside>
  );
}
export default PropertiesPanel;