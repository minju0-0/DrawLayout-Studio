// components/canvas/UnifiedCreationPill.tsx
"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Plus,
  Pen,
  MousePointer2,
  Sparkles,
  Upload,
  ChevronUp,
} from "lucide-react";
import { useCanvasStore } from "@/store/useCanvasStore";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { NODE_PRESETS } from "@/components/canvas/NodeToolbar";
import type { ASTNodeType } from "@/types/ast";
import { cn } from "@/lib/utils";

export interface UnifiedCreationPillProps {
  className?: string;
  onOpenDirectivePopover?: () => void;
  onTriggerFileUpload?: () => void;
}

export function UnifiedCreationPill({
  className,
  onOpenDirectivePopover,
  onTriggerFileUpload,
}: UnifiedCreationPillProps): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const activeTool = useCanvasStore((state) => state.activeTool);
  const setActiveTool = useCanvasStore((state) => state.setActiveTool);
  const pendingInsertType = useCanvasStore((state) => state.pendingInsertType);
  const setPendingInsertType = useCanvasStore((state) => state.setPendingInsertType);
  const addFrame = useCanvasStore((state) => state.addFrame);
  const selectedNodeId = useCanvasStore((state) => state.selectedNodeId);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      window.document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      window.document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const handleSelectPreset = (type: ASTNodeType) => {
    if (type === "frame") {
      addFrame("custom");
    } else {
      setPendingInsertType(type);
      setActiveTool("select");
    }
    setIsOpen(false);
  };

  const handleTogglePen = () => {
    setActiveTool(activeTool === "pen" ? "select" : "pen");
    setIsOpen(false);
  };

  return (
    <div ref={menuRef} className={cn("relative flex flex-col items-center", className)}>
      {isOpen && (
        <div className="absolute bottom-10 z-50 flex flex-col gap-2 rounded border border-border-default bg-surface-modal p-2 shadow-2xl backdrop-blur-lg animate-in fade-in-0 zoom-in-95 duration-120 min-w-[280px]">
          <div className="flex items-center justify-between px-1 pb-1.5 border-b border-border-default text-xs font-semibold text-text-muted">
            <span className="text-text-primary">Insert Elements</span>
            <span className="text-[10px] text-text-muted">Components</span>
          </div>

          <div className="grid grid-cols-2 gap-1">
            {NODE_PRESETS.map((preset) => {
              const Icon = preset.icon;
              const isPending = pendingInsertType === preset.type;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.type)}
                  className={cn(
                    "flex items-center gap-1.5 rounded p-1.5 font-mono text-[11px] font-medium transition text-left active:translate-y-[0.5px]",
                    isPending
                      ? "border border-accent-structure bg-accent-structure-muted text-accent-structure font-semibold"
                      : "border border-border-default bg-surface-raised text-text-secondary hover:border-border-strong hover:bg-surface hover:text-text-primary"
                  )}
                >
                  <Icon size={13} className="shrink-0 text-accent-structure" />
                  <span className="truncate">{preset.label}</span>
                </button>
              );
            })}
          </div>

          <div className="h-px bg-border-default/60 my-0.5" />

          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={handleTogglePen}
              className={cn(
                "flex items-center justify-between rounded px-2 py-1 font-mono text-[11px] font-medium transition",
                activeTool === "pen"
                  ? "border border-accent-structure bg-accent-structure-muted text-accent-structure font-semibold"
                  : "bg-surface-raised text-text-secondary hover:bg-surface hover:text-text-primary"
              )}
            >
              <div className="flex items-center gap-1.5">
                <Pen size={12} className="text-accent-structure" />
                <span>Freehand Pen Sketch</span>
              </div>
              <span className="rounded border border-border-default bg-surface px-1 py-0.5 text-[9px] font-mono text-text-muted">P</span>
            </button>

            {onOpenDirectivePopover && selectedNodeId && (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onOpenDirectivePopover();
                }}
                className="flex items-center justify-between rounded bg-accent-generative-muted px-2 py-1 font-mono text-[11px] font-medium text-accent-generative transition hover:brightness-110"
              >
                <div className="flex items-center gap-1.5">
                  <Sparkles size={12} />
                  <span>Attach Prompt Directive</span>
                </div>
                <span className="rounded bg-surface px-1 py-0.5 text-[9px] font-mono text-accent-generative border border-accent-generative/30">Selected</span>
              </button>
            )}

            {onTriggerFileUpload && (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onTriggerFileUpload();
                }}
                className="flex items-center justify-between rounded bg-surface-raised px-2 py-1 font-mono text-[11px] font-medium text-text-secondary transition hover:bg-surface hover:text-text-primary"
              >
                <div className="flex items-center gap-1.5">
                  <Upload size={12} />
                  <span>Import Image / Wireframe</span>
                </div>
                <span className="font-mono text-[9px] text-text-disabled">Upload</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Floating Precision Tool Dock */}
      <div className="flex items-center rounded border border-border-default bg-surface-modal/95 p-0.5 shadow-2xl backdrop-blur-md">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={() => {
                setActiveTool("select");
                setPendingInsertType(null);
              }}
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded transition focus-visible:outline-none focus-visible:ring-1.5 focus-visible:ring-accent-structure",
                activeTool === "select" && !pendingInsertType
                  ? "bg-accent-structure text-white dark:text-[#0B0F14] font-semibold shadow-sm"
                  : "text-text-secondary hover:bg-surface-raised hover:text-text-primary"
              )}
              aria-label="Select tool (V)"
            >
              <MousePointer2 size={13} />
            </button>
          </TooltipTrigger>
          <TooltipContent>Select (V)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={() => {
                setActiveTool(activeTool === "pen" ? "select" : "pen");
                setPendingInsertType(null);
              }}
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded transition focus-visible:outline-none focus-visible:ring-1.5 focus-visible:ring-accent-structure",
                activeTool === "pen"
                  ? "bg-accent-structure text-white dark:text-[#0B0F14] font-semibold shadow-sm"
                  : "text-text-secondary hover:bg-surface-raised hover:text-text-primary"
              )}
              aria-label="Freehand Pen (P)"
            >
              <Pen size={13} />
            </button>
          </TooltipTrigger>
          <TooltipContent>Freehand Pen (P)</TooltipContent>
        </Tooltip>

        <div className="mx-1 h-3.5 w-px bg-border-default" aria-hidden />

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className={cn(
            "flex items-center gap-1.5 rounded px-2.5 py-1 font-mono text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-1.5 focus-visible:ring-accent-structure active:translate-y-[0.5px]",
            isOpen || pendingInsertType
              ? "bg-accent-structure text-white dark:text-[#0B0F14] shadow-sm"
              : "bg-surface-raised text-text-primary hover:bg-surface hover:text-accent-structure"
          )}
        >
          <Plus size={12} className={cn("transition-transform duration-120", isOpen && "rotate-45")} />
          <span>{pendingInsertType ? `Placing ${pendingInsertType}` : "INSERT"}</span>
          <ChevronUp size={10} className={cn("text-text-muted transition-transform", isOpen && "rotate-180")} />
        </button>

        {selectedNodeId && onOpenDirectivePopover && (
          <>
            <div className="mx-1 h-3.5 w-px bg-border-default" aria-hidden />
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={onOpenDirectivePopover}
                  className="flex h-7 w-7 items-center justify-center rounded bg-accent-generative-muted text-accent-generative transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-1.5 focus-visible:ring-accent-generative"
                  aria-label="Edit Prompt Directive for selected node"
                >
                  <Sparkles size={13} />
                </button>
              </TooltipTrigger>
              <TooltipContent>Prompt Directive (Selected)</TooltipContent>
            </Tooltip>
          </>
        )}
      </div>
    </div>
  );
}

export default UnifiedCreationPill;