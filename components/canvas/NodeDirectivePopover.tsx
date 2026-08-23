// components/canvas/NodeDirectivePopover.tsx
"use client";

import React, { useState, useEffect, useRef } from "react";
import { Sparkles, X, Check, Trash2, Info } from "lucide-react";
import { useCanvasStore } from "@/store/useCanvasStore";
import { Button } from "@/components/ui/button";
import type { LayoutASTNode, ResolvedPosition } from "@/types/ast";
import { cn } from "@/lib/utils";

export interface NodeDirectivePopoverProps {
  node: LayoutASTNode;
  box: ResolvedPosition;
  zoom: number;
  pan: { x: number; y: number };
  onClose: () => void;
  className?: string;
}

export function NodeDirectivePopover({
  node,
  box,
  zoom,
  pan,
  onClose,
  className,
}: NodeDirectivePopoverProps): React.JSX.Element {
  const updateNodePromptDirective = useCanvasStore((state) => state.updateNodePromptDirective);
  const [draft, setDraft] = useState(node.promptDirective || "");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraft(node.promptDirective || "");
  }, [node.id, node.promptDirective]);

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  // Close when clicking outside
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    window.document.addEventListener("mousedown", handlePointerDown);
    return () => window.document.removeEventListener("mousedown", handlePointerDown);
  }, [onClose]);

  const handleSave = () => {
    updateNodePromptDirective(node.id, draft.trim() || undefined);
    onClose();
  };

  const handleClear = () => {
    setDraft("");
    updateNodePromptDirective(node.id, undefined);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      handleSave();
    }
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  // Compute screen coordinates anchored below the node box
  const screenX = Math.max(16, box.x * zoom + pan.x);
  const screenY = Math.max(16, (box.y + box.height) * zoom + pan.y + 12);

  return (
    <div
      ref={containerRef}
      style={{
        position: "absolute",
        left: `${screenX}px`,
        top: `${screenY}px`,
      }}
      className={cn(
        "z-50 w-80 rounded border border-accent-generative/40 bg-surface-modal p-2.5 shadow-2xl backdrop-blur-xl animate-in fade-in-0 zoom-in-95 duration-120",
        className
      )}
    >
      {/* Popover Header */}
      <div className="flex items-center justify-between pb-1.5 border-b border-border-default">
        <div className="flex items-center gap-1.5">
          <span className="flex h-5 w-5 items-center justify-center rounded bg-accent-generative-muted text-accent-generative">
            <Sparkles size={11} />
          </span>
          <span className="text-xs font-semibold text-accent-generative">Node Directive</span>
          <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-medium text-text-muted border border-border-default">
            {node.name}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-text-muted hover:bg-surface-raised hover:text-text-primary transition"
          aria-label="Close directive popover"
        >
          <X size={12} />
        </button>
      </div>

      {/* Textarea Input */}
      <div className="py-2 flex flex-col gap-1.5">
        <textarea
          ref={textareaRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={3}
          maxLength={2000}
          placeholder="e.g. Add responsive card layout with subtle hover lift and custom badge..."
          className="w-full rounded border border-border-default bg-surface p-2 font-mono text-xs text-text-primary outline-none transition focus:border-accent-generative focus:ring-1 focus:ring-accent-generative placeholder:text-text-muted resize-none"
        />

        {/* Precedence Notice */}
        <div className="flex items-start gap-1.5 rounded bg-accent-generative-muted p-1.5 font-mono text-[10px] text-text-secondary leading-tight">
          <Info size={11} className="shrink-0 text-accent-generative mt-0.5" />
          <span>
            <strong className="text-text-primary font-medium">PRECEDENCE: </strong>
            Directives shape style, animation, and behavior. Spatial placement & size always come from the canvas.
          </span>
        </div>
      </div>

      {/* Popover Footer Actions */}
      <div className="flex items-center justify-between pt-1 border-t border-border-default">
        {node.promptDirective ? (
          <button
            type="button"
            onClick={handleClear}
            className="flex items-center gap-1 font-mono text-[10px] text-danger hover:text-danger/80 transition"
          >
            <Trash2 size={11} />
            <span>Clear</span>
          </button>
        ) : (
          <span className="font-mono text-[9px] text-text-muted tabular-nums">{draft.length}/2000</span>
        )}

        <div className="flex items-center gap-1.5 ml-auto">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="generative"
            size="sm"
            onClick={handleSave}
            className="gap-1 font-mono text-[11px]"
          >
            <Check size={11} />
            <span>APPLY</span>
          </Button>
        </div>
      </div>
    </div>
  );
}

export default NodeDirectivePopover;