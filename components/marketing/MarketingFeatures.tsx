import React from 'react';

export function MarketingFeatures() {
  return (
    <section id="capabilities" className="w-full bg-canvas border-b border-border-default py-12 md:py-16 scroll-mt-16">
      <div className="max-w-[1400px] mx-auto px-6 sm:px-8 lg:px-12 flex flex-col gap-8 md:gap-10">
        
        {/* Header */}
        <div className="flex flex-col gap-4 max-w-[600px]">
          <span className="font-mono text-[10px] uppercase tracking-widest text-text-muted">
            Capabilities
          </span>
          <h2 className="text-3xl tracking-tight text-text-primary font-medium">
            Engineered for precision.
          </h2>
        </div>

        {/* Asymmetrical Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          
          {/* Module 1: Large (spans 8) */}
          <div className="md:col-span-8 border border-border-strong bg-surface rounded-xs p-8 flex flex-col gap-6">
            <div className="font-mono text-[10px] uppercase tracking-widest text-text-muted border-b border-border-default pb-4">
              01 // Deterministic Output
            </div>
            <div className="flex flex-col gap-4 max-w-[540px]">
              <h3 className="text-xl text-text-primary font-medium">One-to-one compilation.</h3>
              <p className="text-sm text-text-secondary leading-relaxed">
                What you draw is mathematically mapped to its exact structural counterpart in DOM or Native views. No fuzzy translations, no absolute positioning hacks. Flexbox and Grid rules are generated precisely as specified.
              </p>
            </div>

            {/* Real Before / After structural compilation demonstration */}
            <div className="mt-4 border border-border-default bg-canvas rounded-xs p-4 flex flex-col md:flex-row items-stretch gap-4">
              
              {/* Left: Wireframe Box */}
              <div className="flex-1 border border-dashed border-border-strong bg-surface p-3.5 rounded-xs flex flex-col justify-between min-h-[140px] relative">
                <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
                  <span className="font-mono text-[8px] uppercase tracking-wider text-text-muted">
                    CARD · 280×140
                  </span>
                  <div className="w-2 h-2 rounded-full bg-border-strong" />
                </div>
                <div className="flex flex-col gap-2 my-auto">
                  <div className="w-3/4 h-3 bg-text-primary/20 rounded-xs" />
                  <div className="w-full h-1.5 bg-text-muted/30 rounded-full" />
                  <div className="w-2/3 h-1.5 bg-text-muted/30 rounded-full" />
                </div>
                <div className="flex justify-between items-center pt-2">
                  <div className="w-16 h-4 bg-text-primary/10 border border-border-strong rounded-xs flex items-center justify-center font-mono text-[7px] text-text-muted">
                    ACTION
                  </div>
                  <span className="font-mono text-[8px] text-text-muted">flex-col</span>
                </div>
              </div>

              {/* Middle: Connector */}
              <div className="flex md:flex-col items-center justify-center gap-1 font-mono text-[9px] text-text-muted px-1 select-none">
                <span className="hidden md:inline">→</span>
                <span className="md:hidden">↓</span>
                <span className="text-[8px] tracking-wider uppercase">1:1</span>
              </div>

              {/* Right: Exact JSX / DOM Output */}
              <div className="flex-1 bg-[#0D1117] border border-[#30363D] p-3.5 rounded-xs font-mono text-[9.5px] leading-relaxed text-[#C9D1D9] flex flex-col justify-center overflow-x-auto">
                <div><span className="text-[#FF7B72]">&lt;div</span> <span className="text-[#79C0FF]">className</span>=<span className="text-[#A5D6FF]">&quot;flex flex-col justify-between p-3.5 w-[280px] h-[140px] border border-dashed rounded&quot;</span><span className="text-[#FF7B72]">&gt;</span></div>
                <div className="pl-3"><span className="text-[#FF7B72]">&lt;h4</span> <span className="text-[#79C0FF]">className</span>=<span className="text-[#A5D6FF]">&quot;font-semibold text-sm&quot;</span><span className="text-[#FF7B72]">&gt;</span>Card Title<span className="text-[#FF7B72]">&lt;/h4&gt;</span></div>
                <div className="pl-3"><span className="text-[#FF7B72]">&lt;p</span> <span className="text-[#79C0FF]">className</span>=<span className="text-[#A5D6FF]">&quot;text-xs text-muted-foreground&quot;</span><span className="text-[#FF7B72]">&gt;</span>Card body description<span className="text-[#FF7B72]">&lt;/p&gt;</span></div>
                <div className="pl-3"><span className="text-[#FF7B72]">&lt;button</span> <span className="text-[#79C0FF]">className</span>=<span className="text-[#A5D6FF]">&quot;px-3 py-1 text-xs border rounded&quot;</span><span className="text-[#FF7B72]">&gt;</span>Action<span className="text-[#FF7B72]">&lt;/button&gt;</span></div>
                <div><span className="text-[#FF7B72]">&lt;/div&gt;</span></div>
              </div>

            </div>
          </div>

          {/* Module 2: Tall/Narrow (spans 4) */}
          <div className="md:col-span-4 border border-border-strong bg-surface rounded-xs p-8 flex flex-col gap-6">
            <div className="font-mono text-[10px] uppercase tracking-widest text-text-muted border-b border-border-default pb-4">
              02 // Tokens
            </div>
            <div className="flex flex-col gap-4">
              <h3 className="text-xl text-text-primary font-medium">Theme aware by default.</h3>
              <p className="text-sm text-text-secondary leading-relaxed">
                Colors, spacing, and typography resolve directly to your existing design tokens.
              </p>
            </div>
            <div className="mt-auto pt-8 flex flex-col gap-2 font-mono text-xs text-text-secondary">
              <div className="flex justify-between border-b border-border-default pb-2">
                <span>--color-surface</span>
                <span className="text-text-muted">#FFFFFF</span>
              </div>
              <div className="flex justify-between border-b border-border-default pb-2">
                <span>--color-accent</span>
                <span className="text-text-muted">#0066FF</span>
              </div>
              <div className="flex justify-between pb-2">
                <span>--radius-sm</span>
                <span className="text-text-muted">4px</span>
              </div>
            </div>
          </div>

          {/* Module 3: Wide/Short (spans 12) */}
          <div className="md:col-span-12 border border-border-strong bg-surface rounded-xs p-8 flex flex-col md:flex-row gap-8 items-start md:items-center">
            <div className="flex-shrink-0 w-full md:w-64">
              <div className="font-mono text-[10px] uppercase tracking-widest text-text-muted border-b border-border-default pb-4 mb-6">
                03 // Universal Target
              </div>
              <h3 className="text-xl text-text-primary font-medium">Any framework.</h3>
            </div>
            <p className="text-sm text-text-secondary leading-relaxed max-w-[600px]">
              Export the same wireframe into React components, Vue SFCs, Svelte files, or plain HTML. The output conforms to the idiomatic conventions of the target framework automatically.
            </p>
          </div>

        </div>
      </div>
    </section>
  );
}
