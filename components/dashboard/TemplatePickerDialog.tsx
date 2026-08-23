// components/dashboard/TemplatePickerDialog.tsx
'use client';

import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { STARTER_TEMPLATES, type StarterTemplate } from '@/lib/templates/starterTemplates';
import { Button } from '@/components/ui/button';
import { Sparkles, ArrowRight } from 'lucide-react';

export interface TemplatePickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectTemplate: (template: StarterTemplate) => void;
  isCreating?: boolean;
}

export function TemplatePickerDialog({
  open,
  onOpenChange,
  onSelectTemplate,
  isCreating = false,
}: TemplatePickerDialogProps): React.JSX.Element {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-surface border border-border-default text-text-primary p-5 shadow-2xl rounded">
        <DialogHeader>
          <div className="flex items-center gap-1.5 text-accent-structure mb-0.5">
            <Sparkles size={14} />
            <span className="text-xs font-semibold text-accent-structure">Starter Templates</span>
          </div>
          <DialogTitle className="text-lg font-bold tracking-tight text-text-primary">
            Start a new layout
          </DialogTitle>
          <DialogDescription className="text-xs text-text-muted">
            Choose a starter template or begin with an empty canvas.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3">
          {STARTER_TEMPLATES.map((tmpl) => (
            <button
              key={tmpl.id}
              type="button"
              disabled={isCreating}
              onClick={() => onSelectTemplate(tmpl)}
              className="group flex flex-col items-start rounded border border-border-default bg-surface-raised p-3.5 text-left transition hover:border-accent-structure hover:bg-surface-modal focus-visible:outline-none focus-visible:ring-1.5 focus-visible:ring-accent-structure disabled:opacity-50 active:translate-y-[0.5px]"
            >
              <div className="flex w-full items-center justify-between mb-1.5">
                <span className="text-xl">{tmpl.thumbnailIcon}</span>
                <span className="rounded border border-border-default bg-surface px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wider text-text-muted group-hover:text-accent-structure group-hover:border-accent-structure/40 transition-colors">
                  {tmpl.category}
                </span>
              </div>
              <span className="text-xs font-semibold text-text-primary group-hover:text-accent-structure transition-colors">
                {tmpl.name}
              </span>
              <p className="mt-1 text-[11px] text-text-muted line-clamp-2 leading-tight">
                {tmpl.description}
              </p>
              <div className="mt-3 flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-accent-structure opacity-0 group-hover:opacity-100 transition-opacity">
                <span>Select Template</span>
                <ArrowRight size={11} />
              </div>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default TemplatePickerDialog;
