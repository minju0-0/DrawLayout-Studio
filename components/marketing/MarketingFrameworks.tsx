import React from 'react';
import { FRAMEWORK_ORDER, FRAMEWORK_LABELS_COMPACT } from '@/lib/framework-targets';

export function MarketingFrameworks() {
  return (
    <section id="targets" className="w-full bg-canvas border-b border-border-default py-12 md:py-16 scroll-mt-16">
      <div className="max-w-[1400px] mx-auto px-6 sm:px-8 lg:px-12 flex flex-col md:flex-row items-center justify-between gap-8">
        
        <div className="font-mono text-[10px] uppercase tracking-widest text-text-muted flex-shrink-0">
          Supported Targets
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 lg:gap-6">
          {FRAMEWORK_ORDER.map((frameworkKey) => (
            <div 
              key={frameworkKey}
              className="px-3 py-1.5 border border-border-strong rounded-full bg-surface text-text-secondary text-xs font-mono tracking-wide"
            >
              {FRAMEWORK_LABELS_COMPACT[frameworkKey]}
            </div>
          ))}
        </div>

      </div>
    </section>
  );
}
