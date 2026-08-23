import { useCallback, useEffect, useMemo, useState } from 'react';
import { Blocks, GripVertical, Pencil, Plus, Sparkles, Trash2, Unlink, X } from 'lucide-react';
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

const CONTAINER_TYPES: ASTNodeType[] = ['container', 'flex', 'grid', 'card', 'frame'];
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
      return '#388BFD';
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
        className="w-24 rounded border border-border-default bg-surface px-1.5 py-1 font-mono text-xs text-text-primary outline-none focus:border-accent-structure"
      />
      <select
        value={prop.type}
        onChange={(e) => {
          const type = e.target.value as ExposedPropType;
          onChange({ type, defaultValue: defaultValueForType(type) });
        }}
        className="rounded border border-border-default bg-surface px-1.5 py-1 font-mono text-xs text-text-primary outline-none focus:border-accent-structure"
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
          value={typeof prop.defaultValue === 'string' ? prop.defaultValue : '#388BFD'}
          onChange={(e) => onChange({ defaultValue: e.target.value })}
          className="h-6 w-9 rounded border border-border-default bg-transparent cursor-pointer"
        />
      ) : (
        <input
          type={prop.type === 'number' ? 'number' : 'text'}
          value={String(prop.defaultValue ?? '')}
          onChange={(e) =>
            onChange({ defaultValue: prop.type === 'number' ? Number(e.target.value) : e.target.value })
          }
          placeholder="default"
          className="w-20 rounded border border-border-default bg-surface px-1.5 py-1 font-mono text-xs text-text-primary outline-none focus:border-accent-structure"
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
  const extractAsComponent = useCanvasStore((state) => state.extractAsComponent);
  const addComponentInstance = useCanvasStore((state) => state.addComponentInstance);
  const updateComponentDefinition = useCanvasStore((state) => state.updateComponentDefinition);
  const deleteComponentDefinition = useCanvasStore((state) => state.deleteComponentDefinition);
  const detachComponentInstance = useCanvasStore((state) => state.detachComponentInstance);
  const overrideInstanceProp = useCanvasStore((state) => state.overrideInstanceProp);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [componentNameInput, setComponentNameInput] = useState('');

  const isExtractable = useMemo(() => {
    return Boolean(
      selectedNode &&
        selectedNode.id !== document.root.id &&
        selectedNode.type !== 'component-instance' &&
        selectedNode.type !== 'freehand'
    );
  }, [selectedNode, document.root.id]);

  useEffect(() => {
    if (selectedNode) {
      setComponentNameInput(selectedNode.name || 'Component');
    }
  }, [selectedNode]);

  const handleExtract = useCallback(() => {
    if (!selectedNode || !isExtractable) return;
    const name = componentNameInput.trim() || selectedNode.name;
    extractAsComponent(selectedNode.id, name);
  }, [selectedNode, isExtractable, componentNameInput, extractAsComponent]);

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
    <div className={cn('flex flex-col h-full bg-surface', className)}>
      <div className="flex shrink-0 items-center justify-between border-b border-border-default px-3 py-2 text-xs font-medium text-text-muted">
        <div className="flex items-center gap-1.5">
          <Blocks size={13} className="text-accent-structure" />
          <span className="font-semibold text-text-primary">Components</span>
        </div>
        <span className="rounded bg-surface-raised px-1.5 py-0.5 text-[10px] text-text-muted border border-border-default tabular-nums">
          {components.length}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-2.5">
        {/* Extract as Component Section */}
        {isExtractable ? (
          <div className="rounded border border-accent-structure/40 bg-accent-structure-muted p-2 flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-accent-structure">
              <Sparkles size={12} />
              <span>Create Component</span>
            </div>
            <p className="text-[11px] text-text-secondary leading-tight">
              Convert &quot;{selectedNode?.name}&quot; into a reusable component symbol.
            </p>
            <div className="flex gap-1.5 pt-0.5">
              <input
                type="text"
                value={componentNameInput}
                onChange={(e) => setComponentNameInput(e.target.value)}
                placeholder="Symbol name..."
                className="flex-1 min-w-0 rounded border border-border-default bg-surface px-2 py-1 font-mono text-xs text-text-primary outline-none focus:border-accent-structure"
              />
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={handleExtract}
                className="h-7 text-xs px-2.5 shrink-0 font-medium"
              >
                Extract
              </Button>
            </div>
          </div>
        ) : (
          <div className="rounded border border-border-default bg-surface-raised p-2 text-[10px] font-mono leading-relaxed text-text-muted">
            Select any container, card, or flex node to extract it as a reusable symbol.
          </div>
        )}

        {/* Selected Component Instance Inspector & Detach */}
        {activeInstance && activeDefinition && (
          <div className="rounded border border-accent-structure/30 bg-surface-raised p-2 flex flex-col gap-2">
            <div className="flex items-center justify-between border-b border-border-default pb-1">
              <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-accent-structure">
                <Blocks size={12} />
                <span>{activeDefinition.name} (Instance)</span>
              </div>
              <button
                type="button"
                onClick={() => detachComponentInstance(activeInstance.id)}
                className="flex items-center gap-1 rounded border border-border-default bg-surface px-1.5 py-0.5 font-mono text-[10px] text-text-muted hover:border-accent-generative hover:text-accent-generative transition"
                title="Detach instance into independent editable nodes"
              >
                <Unlink size={11} />
                <span>Detach</span>
              </button>
            </div>

            {activeDefinition.exposedProps.length > 0 ? (
              <div className="flex flex-col gap-1.5">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                  PROP_OVERRIDES
                </span>
                {activeDefinition.exposedProps.map((prop) => {
                  const overrideValue = activeInstance.propOverrides?.[prop.key];
                  const value = overrideValue ?? prop.defaultValue;
                  return (
                    <div key={prop.key} className="flex items-center gap-1.5">
                      <span className="w-16 shrink-0 truncate font-mono text-[11px] text-text-muted">{prop.key}</span>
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
                          value={typeof value === 'string' ? value : '#388BFD'}
                          onChange={(e) => overrideInstanceProp(activeInstance.id, prop.key, e.target.value)}
                          className="h-6 w-9 rounded border border-border-default bg-transparent cursor-pointer"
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
                          className="flex-1 rounded border border-border-default bg-surface px-1.5 py-1 font-mono text-xs text-text-primary outline-none focus:border-accent-structure"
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
            ) : (
              <p className="font-mono text-[10px] text-text-muted">
                No customizable props defined. Click Edit in the symbols list to add props.
              </p>
            )}
          </div>
        )}

        {/* Reusable Component Symbols List */}
        <div className="flex flex-col gap-1">
          <span className="px-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            SYMBOLS_INDEX ({components.length})
          </span>

          {components.length === 0 ? (
            <p className="px-2 py-4 text-center font-mono text-xs text-text-muted/60">
              No reusable symbols created yet.
            </p>
          ) : (
            <div className="flex flex-col gap-1">
              {components.map((def) => {
                const instanceCount = countInstances(document.root, def.id);
                return (
                  <div
                    key={def.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, def.id)}
                    className="group flex cursor-grab items-center gap-2 rounded border border-border-default bg-surface p-1.5 text-xs text-text-primary transition hover:border-accent-structure hover:bg-surface-raised"
                  >
                    <GripVertical size={13} className="shrink-0 text-text-disabled" />
                    <span
                      className="h-2 w-2 shrink-0 rounded-xs"
                      style={{ backgroundColor: getNodeTypeColor('component-instance') }}
                      aria-hidden
                    />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-mono text-[11px] font-medium">{def.name}</span>
                      <span className="font-mono text-[9px] text-text-muted">
                        {instanceCount} inst · {def.exposedProps.length} props
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            onClick={() => handlePlace(def.id)}
                            aria-label={`Insert ${def.name}`}
                            className="rounded p-1 text-text-muted transition hover:bg-surface-modal hover:text-accent-structure"
                          >
                            <Plus size={13} />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent>Place instance on canvas</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            onClick={() => setEditingId(def.id)}
                            aria-label={`Edit ${def.name}`}
                            className="rounded p-1 text-text-muted transition hover:bg-surface-modal hover:text-text-primary"
                          >
                            <Pencil size={12} />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent>Edit name & exposed props</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            onClick={() => deleteComponentDefinition(def.id)}
                            aria-label={`Delete ${def.name}`}
                            className="rounded p-1 text-text-muted transition hover:bg-danger-muted hover:text-danger"
                          >
                            <Trash2 size={12} />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent>Delete component definition</TooltipContent>
                      </Tooltip>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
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