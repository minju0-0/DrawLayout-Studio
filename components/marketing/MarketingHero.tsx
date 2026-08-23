'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { DraftingCanvas } from '@/components/canvas/DraftingCanvas';

export function MarketingHero() {
  return (
    <div className="relative w-full min-h-[calc(100vh-4rem)] overflow-hidden bg-[#080B0E] text-[#F0F3F6] border-b border-[#262C36] flex items-center">
      {/* Drafting canvas locked in dark theme */}
      <DraftingCanvas className="absolute inset-0 z-0 h-full w-full" dotSpacing={28} parallax={true}>
        
        {/* Hero Content - Restrained, Dark Stage, Symmetrical Margins */}
        <div className="relative z-10 w-full py-16 md:py-20 lg:py-24">
          <div className="max-w-[1400px] mx-auto w-full px-6 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            
            {/* Left Column (5 cols): Oversized Headline, Paragraph, and Single Blue CTA */}
            <div className="lg:col-span-5 flex flex-col justify-center items-start space-y-8 z-20">
              <h1 className="text-[2.75rem] md:text-[3.5rem] lg:text-[4.25rem] tracking-tight leading-[1.08] font-medium text-[#F0F3F6]">
                Draw layouts.<br />
                <span className="text-[#8B949E]">Compile to code.</span>
              </h1>
              <p className="text-sm md:text-base text-[#8B949E] max-w-[420px] leading-relaxed">
                A bespoke canvas that translates your mechanical wireframes directly into production-ready React, Vue, or HTML templates.
              </p>
              {/* EXACTLY ONE BLUE ACCENT CTA */}
              <Link 
                href="/dashboard"
                className="group inline-flex items-center justify-center gap-2.5 rounded-sm bg-[#388BFD] hover:bg-[#1F6FEB] px-6 py-3.5 text-sm font-medium text-white shadow-lg transition-all focus:ring-2 focus:ring-[#388BFD]/50 focus:outline-none"
              >
                Start Drawing Now
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
              </Link>
            </div>

            {/* Right Column (7 cols): Real DrawLayout Canvas with Annotations and Secondary Code Specimen */}
            <div className="lg:col-span-7 flex flex-col items-end w-full mt-4 lg:mt-0">
              <div className="w-full max-w-[660px]">
                
                {/* Specimen Annotation Captions */}
                <div className="w-full flex items-center justify-between font-mono text-[9px] uppercase tracking-widest text-[#768390] mb-2 px-1">
                  <div className="flex items-center gap-3">
                    <span>STAGE: INTERACTIVE</span>
                    <span className="text-[#388BFD]">COORD: X:140 Y:290</span>
                  </div>
                  <div className="flex items-center gap-3 text-right">
                    <span>TARGET: REACT · TW</span>
                    <span className="text-[#3FB950]">COMPILING: ACTIVE</span>
                  </div>
                </div>

                {/* Canvas Surface Mockup / Specimen Stage */}
                <div className="relative w-full bg-[#11161D] border border-[#262C36] rounded-sm shadow-2xl overflow-hidden p-0">
                  
                  {/* Top Horizontal Canvas Ruler */}
                  <div className="h-5 bg-[#0B0F14] border-b border-[#262C36] flex items-end pl-6 text-[8px] font-mono text-[#57606A] select-none">
                    <div className="w-20 border-r border-[#262C36] h-full flex items-center pl-1">0</div>
                    <div className="w-24 border-r border-[#262C36] h-full flex items-center pl-1">200</div>
                    <div className="w-24 border-r border-[#262C36] h-full flex items-center pl-1">400</div>
                    <div className="w-24 border-r border-[#262C36] h-full flex items-center pl-1">600</div>
                    <div className="w-24 border-r border-[#262C36] h-full flex items-center pl-1">800</div>
                    <div className="w-24 border-r border-[#262C36] h-full flex items-center pl-1">1000</div>
                    <div className="flex-1 flex items-center pl-1">1200</div>
                  </div>

                  <div className="flex relative">
                    {/* Left Vertical Canvas Ruler */}
                    <div className="w-6 bg-[#0B0F14] border-r border-[#262C36] flex flex-col text-[8px] font-mono text-[#57606A] select-none py-2 flex-shrink-0">
                      <div className="h-16 border-b border-[#262C36] flex items-start pt-0.5 justify-center">0</div>
                      <div className="h-20 border-b border-[#262C36] flex items-start pt-0.5 justify-center">200</div>
                      <div className="h-20 border-b border-[#262C36] flex items-start pt-0.5 justify-center">400</div>
                      <div className="flex-1 flex items-start pt-0.5 justify-center">600</div>
                    </div>

                    {/* Drawing Surface Area */}
                    <div className="flex-1 p-4 bg-[#080B0E] relative min-h-[360px] overflow-hidden">
                      
                      {/* Subtle Snapping Guide lines */}
                      <div className="absolute left-[36px] top-0 bottom-0 w-px border-l border-dashed border-[#388BFD]/30 pointer-events-none" />
                      <div className="absolute right-[36px] top-0 bottom-0 w-px border-r border-dashed border-[#388BFD]/30 pointer-events-none" />
                      
                      {/* Frame Container */}
                      <div className="relative border border-[#388BFD] bg-[#11161D] rounded-xs p-3.5 shadow-inner">
                        {/* Frame Label */}
                        <div className="absolute -top-2.5 left-2 bg-[#11161D] px-1.5 font-mono text-[8px] uppercase tracking-wider text-[#388BFD] border border-[#388BFD]/40 rounded-xs flex items-center gap-1.5">
                          <span>FRAME 1 · 1024×640</span>
                        </div>

                        {/* Corner Bracket Markers */}
                        <div className="absolute -top-1 -left-1 w-2 h-2 border-t-2 border-l-2 border-[#388BFD]" />
                        <div className="absolute -top-1 -right-1 w-2 h-2 border-t-2 border-r-2 border-[#388BFD]" />
                        <div className="absolute -bottom-1 -left-1 w-2 h-2 border-b-2 border-l-2 border-[#388BFD]" />
                        <div className="absolute -bottom-1 -right-1 w-2 h-2 border-b-2 border-r-2 border-[#388BFD]" />

                        {/* Wireframe Node 1: Navigation Bar */}
                        <div className="w-full border border-dashed border-[#3D4756] bg-[#161D26] rounded-xs p-2 flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <div className="w-4 h-4 rounded-xs bg-[#388BFD]/20 border border-[#388BFD]" />
                            <span className="font-mono text-[8px] text-[#8B949E]">BRAND</span>
                          </div>
                          <div className="flex gap-2">
                            <div className="w-8 h-1.5 bg-[#262C36] rounded-full" />
                            <div className="w-8 h-1.5 bg-[#262C36] rounded-full" />
                            <div className="w-8 h-1.5 bg-[#262C36] rounded-full" />
                          </div>
                        </div>

                        {/* Wireframe Node 2: Hero Stage Container (ACTIVE SELECTED NODE) */}
                        <div className="relative w-full border-2 border-[#388BFD] bg-[#161D26] rounded-xs p-3.5 flex flex-col gap-2.5 shadow-md">
                          {/* Active Node Selection Badge */}
                          <div className="absolute -top-2.5 right-2 bg-[#388BFD] text-white px-1.5 font-mono text-[8px] uppercase tracking-wider rounded-xs shadow-sm">
                            HERO_CONTAINER · 960×320
                          </div>
                          
                          {/* Resize handles */}
                          <div className="absolute -top-1 -left-1 w-2 h-2 bg-white border border-[#388BFD]" />
                          <div className="absolute -top-1 -right-1 w-2 h-2 bg-white border border-[#388BFD]" />
                          <div className="absolute -bottom-1 -left-1 w-2 h-2 bg-white border border-[#388BFD]" />
                          <div className="absolute -bottom-1 -right-1 w-2 h-2 bg-white border border-[#388BFD]" />

                          {/* Content inside Hero Node */}
                          <div className="w-3/5 h-4 bg-[#F0F3F6]/80 rounded-xs" />
                          <div className="w-4/5 h-2 bg-[#8B949E]/40 rounded-full" />
                          <div className="w-2/5 h-2 bg-[#8B949E]/40 rounded-full" />
                          <div className="w-24 h-5 bg-[#388BFD] rounded-xs mt-1 flex items-center justify-center">
                            <span className="font-mono text-[7px] text-white tracking-widest">BUTTON</span>
                          </div>
                        </div>

                        {/* Wireframe Node 3: 3-Card Grid */}
                        <div className="grid grid-cols-3 gap-2.5 mt-3">
                          {[1, 2, 3].map((i) => (
                            <div key={i} className="border border-dashed border-[#262C36] bg-[#161D26]/60 rounded-xs p-2 flex flex-col gap-1.5">
                              <div className="w-full h-8 bg-[#262C36] rounded-xs" />
                              <div className="w-3/4 h-1.5 bg-[#3D4756] rounded-full" />
                              <div className="w-1/2 h-1 bg-[#262C36] rounded-full" />
                            </div>
                          ))}
                        </div>

                      </div>
                    </div>
                  </div>

                  {/* Secondary Compiled Code Output Panel (Specimen Proof) */}
                  <div className="border-t border-[#262C36] bg-[#0B0F14] p-3 flex flex-col font-mono text-[10px] text-[#C9D1D9]">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#181E27] text-[9px] text-[#768390]">
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#3FB950]" />
                        <span>COMPILED OUTPUT</span>
                      </div>
                      <span className="text-[#388BFD]">React · Tailwind</span>
                    </div>
                    <pre className="overflow-x-auto text-[9.5px] leading-relaxed text-[#8B949E]">
                      <code>
                        <span className="text-[#FF7B72]">export function</span> <span className="text-[#D2A8FF]">HeroContainer</span>() {'{\n'}
                        {'  '}<span className="text-[#FF7B72]">return</span> (\n
                        {'    '}<span className="text-[#7EE787]">&lt;section</span> <span className="text-[#79C0FF]">className</span>=<span className="text-[#A5D6FF]">&quot;flex flex-col gap-3 p-6 bg-surface border border-border-default rounded-md&quot;</span><span className="text-[#7EE787]">&gt;</span>\n
                        {'      '}<span className="text-[#7EE787]">&lt;h1</span> <span className="text-[#79C0FF]">className</span>=<span className="text-[#A5D6FF]">&quot;text-2xl font-bold tracking-tight text-white&quot;</span><span className="text-[#7EE787]">&gt;</span>Draw layouts.<span className="text-[#7EE787]">&lt;/h1&gt;</span>\n
                        {'      '}<span className="text-[#7EE787]">&lt;button</span> <span className="text-[#79C0FF]">className</span>=<span className="text-[#A5D6FF]">&quot;px-4 py-2 bg-blue-600 text-white rounded-sm&quot;</span><span className="text-[#7EE787]">&gt;</span>Action<span className="text-[#7EE787]">&lt;/button&gt;</span>\n
                        {'    '}<span className="text-[#7EE787]">&lt;/section&gt;</span>\n
                        {'  '});\n
                        {'}'}
                      </code>
                    </pre>
                  </div>

                </div>
              </div>
            </div>

          </div>
        </div>
      </DraftingCanvas>
    </div>
  );
}
