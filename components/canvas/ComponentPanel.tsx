'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Blocks, GripVertical, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  useCanvasStore,
  selectComponentDefinitions,
  selectSelectedNode,
} from '@/store/useCanvasStore';
import type { ComponentDefinitionPatch } from '@/store/useCanvasStore';
import type { ASTNodeType, ComponentDefinition, ExposedProp, ExposedPropType } from '@/types/ast';
import { getNodeTypeColor } from '@/lib/design/tokens';
import { COMPONENT_DRAG_MIME_TYPE } from '@/lib/canvas/dnd';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

const CONTAINER_TYPES: ASTNodeType[] = ['container', 'flex', 'grid', 'card'];
const EXPOSED_PROP_TYPES: ExposedPropType[] = ['text', 'color', 'boolean', 'number'];

function countInstances(node: { type: ASTNodeType; instanceOf?: string; children?: unknown[] }, componentId: string): number {
  let count = node.type === 'component-instance' && node.instanceOf === componentId ? 1 : 0;
  (node.children as typeof node[] | undefined)?.forEach((child) => {
    count += countInstances(child, componentId);
  });
  return count;
}

function defaultValueForType(type: ExposedPropType): unknown {
  switch (type) {
    case 'text':
      return '';
    case 'color':
      return '#38bdf8';
    case 'boolean':
      return false;
    case 'number':
      return 0;
  }
}

interface ExposedPropRowProps {
  prop: ExposedProp;
  onChange: (patch: Partial<ExposedProp>) => void;
  onRemove: () => void;
}
function ExposedPropRow({ prop, onChange, onRemove }: ExposedPropRowProps): React.JSX.Element {
  return (
    <div className="flex items-center gap-1.5">
      <input
        value={prop.key}
        onChange={(e) => onChange({ key: e.target.value })}
        placeholder="propKey"
        className="w-24 rounded-md border border-border-default bg-white/5 px-1.5 py-1 text-xs text-text-primary outline-none focus:border-accent-primary"
      />
      <select
        value={prop.type}
        onChange={(e) => {
          const type = e.target.value as ExposedPropType;
          onChange({ type, defaultValue: defaultValueForType(type) });
        }}
        className="rounded-md border border-border-default bg-white/5 px-1.5 py-1 text-xs text-text-primary outline-none focus:border-accent-primary"
      >
        {EXPOSED_PROP_TYPES.map((type) => (
          <option key={type} value={type} className="bg-surface-raised">
            {type}
          </option>
        ))}
      </select>
      {prop.type === 'boolean' ? (
        <input
          type="checkbox"
          checked={Boolean(prop.defaultValue)}
          onChange={(e) => onChange({ defaultValue: e.target.checked })}
          className="h-3.5 w-3.5"
        />
      ) : prop.type === 'color' ? (
        <input
          type="color"
          value={typeof prop.defaultValue === 'string' ? prop.defaultValue : '#38bdf8'}
          onChange={(e) => onChange({ defaultValue: e.target.value })}
          className="h-6 w-9 rounded border border-border-default bg-transparent"
        />
      ) : (
        <input
          type={prop.type === 'number' ? 'number' : 'text'}
          value={String(prop.defaultValue ?? '')}
          onChange={(e) =>
            onChange({ defaultValue: prop.type === 'number' ? Number(e.target.value) : e.target.value })
          }
          placeholder="default"
          className="w-20 rounded-md border border-border-default bg-white/5 px-1.5 py-1 text-xs text-text-primary outline-none focus:border-accent-primary"
        />
      )}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${prop.key || 'prop'}`}
        className="ml-auto shrink-0 text-text-disabled hover:text-danger"
      >
        <Trash2 size={12} />
      </button>
    </div>
  );
}

interface EditComponentDialogProps {
  definition: ComponentDefinition | null;
  onOpenChange: (open: boolean) => void;
  onSave: (patch: ComponentDefinitionPatch) => void;
}
function EditComponentDialog({ definition, onOpenChange, onSave }: EditComponentDialogProps): React.JSX.Element {
  const [name, setName] = useState('');
  const [props, setProps] = useState<ExposedProp[]>([]);
  useEffect(() => {
    if (definition) {
      setName(definition.name);
      setProps(definition.exposedProps.map((p) => ({ ...p })));
    }
  }, [definition]);
  const handleAddProp = useCallback(() => {
    setProps((prev) => [...prev, { key: `prop${prev.length + 1}`, type: 'text', defaultValue: '' }]);
  }, []);
  const handlePropChange = useCallback((index: number, patch: Partial<ExposedProp>) => {
    setProps((prev) => prev.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  }, []);
  const handlePropRemove = useCallback((index: number) => {
    setProps((prev) => prev.filter((_, i) => i !== index));
  }, []);
  const handleSave = useCallback(() => {
    const trimmed = name.trim();
    const cleanedProps = props.filter((p) => p.key.trim().length > 0);
    onSave({
      name: trimmed.length > 0 ? trimmed : undefined,
      exposedProps: cleanedProps,
    });
  }, [name, props, onSave]);
  return (
    <Dialog open={definition !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit component</DialogTitle>
          <DialogDescription>
            Renaming and prop changes apply to every instance of this component.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="component-name" className="text-[11px] font-medium text-text-muted">
              Name
            </label>
            <input
              id="component-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-md border border-border-default bg-white/5 px-2 py-1 text-sm text-text-primary outline-none focus:border-accent-primary"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-text-muted">Exposed props</span>
              <button
                type="button"
                onClick={handleAddProp}
                className="flex items-center gap-1 text-[11px] text-accent-primary hover:text-accent-primary-hover"
              >
                <Plus size={11} />
                Add prop
              </button>
            </div>
            {props.length === 0 ? (
              <p className="text-[11px] text-text-disabled">
                No exposed props yet. Add one so instances can override text, color, or other values.
              </p>
            ) : (
              <div className="flex flex-col gap-1.5">
                {props.map((prop, index) => (
                  <ExposedPropRow
                    key={index}
                    prop={prop}
                    onChange={(patch) => handlePropChange(index, patch)}
                    onRemove={() => handlePropRemove(index)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button type="button" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" variant="primary" size="sm" onClick={handleSave}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export interface ComponentPanelProps {
  className?: string;
}
export function ComponentPanel({ className }: ComponentPanelProps): React.JSX.Element {
  const document = useCanvasStore((state) => state.document);
  const components = useCanvasStore(selectComponentDefinitions);
  const selectedNode = useCanvasStore(selectSelectedNode);
  const addComponentInstance = useCanvasStore((state) => state.addComponentInstance);
  const updateComponentDefinition = useCanvasStore((state) => state.updateComponentDefinition);
  const overrideInstanceProp = useCanvasStore((state) => state.overrideInstanceProp);
  const [editingId, setEditingId] = useState<string | null>(null);
  const insertionTargetId = useMemo(() => {
    if (selectedNode && CONTAINER_TYPES.includes(selectedNode.type)) return selectedNode.id;
    return document.root.id;
  }, [selectedNode, document.root.id]);
  const handlePlace = useCallback(
    (componentId: string) => {
      addComponentInstance(insertionTargetId, componentId);
    },
    [addComponentInstance, insertionTargetId]
  );
  const handleDragStart = useCallback((e: React.DragEvent, componentId: string) => {
    e.dataTransfer.setData(COMPONENT_DRAG_MIME_TYPE, componentId);
    e.dataTransfer.effectAllowed = 'copy';
  }, []);
  const editingDefinition = useMemo(
    () => components.find((c) => c.id === editingId) ?? null,
    [components, editingId]
  );
  const activeInstance =
    selectedNode?.type === 'component-instance' && selectedNode.instanceOf ? selectedNode : null;
  const activeDefinition = useMemo(
    () => (activeInstance ? components.find((c) => c.id === activeInstance.instanceOf) ?? null : null),
    [activeInstance, components]
  );
  return (
    <div className={cn('flex flex-col', className)}>
      <div className="flex shrink-0 items-center gap-1.5 border-b border-border-default px-2 py-1.5 text-[11px] font-medium uppercase tracking-wide text-text-muted">
        <Blocks size={12} />
        Components
      </div>
      <div className="flex-1 overflow-y-auto p-1">
        {components.length === 0 ? (
          <p className="px-2 py-3 text-[11px] leading-relaxed text-text-disabled">
            Select a node and use &quot;Extract as Component&quot; to create your first reusable component.
          </p>
        ) : (
          <div className="flex flex-col gap-0.5">
            {components.map((def) => {
              const instanceCount = countInstances(document.root, def.id);
              return (
                <div
                  key={def.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, def.id)}
                  className="group flex cursor-grab items-center gap-1.5 rounded-md px-1.5 py-1 text-xs text-text-secondary hover:bg-white/5"
                >
                  <GripVertical size={11} className="shrink-0 text-text-disabled" />
                  <span
                    className="h-2 w-2 shrink-0 rounded-sm"
                    style={{ backgroundColor: getNodeTypeColor('component-instance') }}
                    aria-hidden
                  />
                  <span className="flex-1 truncate">{def.name}</span>
                  <span className="shrink-0 text-[10px] text-text-disabled">
                    {instanceCount}× · {def.exposedProps.length} prop{def.exposedProps.length === 1 ? '' : 's'}
                  </span>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => handlePlace(def.id)}
                        aria-label={`Place ${def.name}`}
                        className="shrink-0 text-text-disabled opacity-0 transition-opacity hover:text-accent-primary group-hover:opacity-100"
                      >
                        <Plus size={12} />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>
                      Place instance in {insertionTargetId === document.root.id ? 'Root' : selectedNode?.name}
                      {' — or drag onto the canvas'}
                    </TooltipContent>
                  </Tooltip>
                  <button
                    type="button"
                    onClick={() => setEditingId(def.id)}
                    aria-label={`Edit ${def.name}`}
                    className="shrink-0 text-text-disabled opacity-0 transition-opacity hover:text-text-primary group-hover:opacity-100"
                  >
                    <Pencil size={11} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
        {activeInstance && activeDefinition && activeDefinition.exposedProps.length > 0 && (
          <div className="mt-2 border-t border-border-default pt-2">
            <p className="px-1.5 pb-1 text-[10px] font-medium uppercase tracking-wide text-text-disabled">
              {activeDefinition.name} instance
            </p>
            <div className="flex flex-col gap-1 px-1.5">
              {activeDefinition.exposedProps.map((prop) => {
                const overrideValue = activeInstance.propOverrides?.[prop.key];
                const value = overrideValue ?? prop.defaultValue;
                return (
                  <div key={prop.key} className="flex items-center gap-1.5">
                    <span className="w-16 shrink-0 truncate text-[11px] text-text-muted">{prop.key}</span>
                    {prop.type === 'boolean' ? (
                      <input
                        type="checkbox"
                        checked={Boolean(value)}
                        onChange={(e) => overrideInstanceProp(activeInstance.id, prop.key, e.target.checked)}
                        className="h-3.5 w-3.5"
                      />
                    ) : prop.type === 'color' ? (
                      <input
                        type="color"
                        value={typeof value === 'string' ? value : '#38bdf8'}
                        onChange={(e) => overrideInstanceProp(activeInstance.id, prop.key, e.target.value)}
                        className="h-6 w-10 rounded border border-border-default bg-transparent"
                      />
                    ) : (
                      <input
                        type={prop.type === 'number' ? 'number' : 'text'}
                        value={String(value ?? '')}
                        onChange={(e) =>
                          overrideInstanceProp(
                            activeInstance.id,
                            prop.key,
                            prop.type === 'number' ? Number(e.target.value) : e.target.value
                          )
                        }
                        className="flex-1 rounded-md border border-border-default bg-white/5 px-1.5 py-1 text-xs text-text-primary outline-none focus:border-accent-primary"
                      />
                    )}
                    {overrideValue !== undefined && (
                      <button
                        type="button"
                        onClick={() => overrideInstanceProp(activeInstance.id, prop.key, undefined)}
                        aria-label={`Reset ${prop.key} to default`}
                        className="shrink-0 text-text-disabled hover:text-text-primary"
                      >
                        <X size={11} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      <EditComponentDialog
        definition={editingDefinition}
        onOpenChange={(open) => {
          if (!open) setEditingId(null);
        }}
        onSave={(patch) => {
          if (editingId) updateComponentDefinition(editingId, patch);
          setEditingId(null);
        }}
      />
    </div>
  );
}
export default ComponentPanel;