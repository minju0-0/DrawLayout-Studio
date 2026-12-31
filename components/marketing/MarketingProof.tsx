import React from 'react';
import {
  Boxes,
  Code2,
  Download,
  Eye,
  Layers,
  MousePointer2,
  Pen,
  Square,
  Type,
  Columns3,
  Undo2,
  Redo2,
  ZoomIn,
  Sparkles,
} from 'lucide-react';

export function MarketingProof() {
  return (
    <section id="editor" className="w-full bg-[#040608] border-b border-border-default py-12 md:py-16 scroll-mt-16">
      <div className="max-w-[1400px] mx-auto px-6 sm:px-8 lg:px-12 flex flex-col items-center">
        
        {/* Caption Header */}
        <div className="w-full mb-6 font-mono text-[10px] uppercase tracking-widest text-[#768390] flex justify-between items-center">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#3FB950]" />
            <span>EDITOR INTERFACE · LIVE WORKSPACE</span>
          </div>
          <span>TARGET: REACT · TAILWIND</span>
        </div>

        {/* Browser Chrome Container */}
        <div className="w-full rounded-md overflow-hidden border border-[#262C36] bg-[#0B0F14] shadow-2xl">
          
          {/* Browser Window Header */}
          <div className="h-9 bg-[#11161D] border-b border-[#262C36] flex items-center px-4 justify-between">
            <div className="flex items-center gap-2">
              <div className="flex gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-[#EC6A5E]" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#F5BF4F]" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#62C554]" />
              </div>
            </div>
            <div className="bg-[#080B0E] border border-[#262C36] rounded-xs px-3 sm:px-6 py-0.5 flex items-center justify-center font-mono text-[10px] text-[#768390] max-w-[210px] sm:max-w-none truncate">
              drawlayout.studio/studio/canvas-1440
            </div>
            <div className="w-10" />
          </div>

          {/* Full Real Studio Interface View */}
          <div className="w-full flex flex-col bg-[#080B0E] text-[#F0F3F6] select-none">
            
            {/* 1. Studio Top Navigation Toolbar */}
            <div className="h-11 bg-[#11161D] border-b border-[#262C36] px-4 flex items-center justify-between text-xs">
              
              {/* Left: Brand + Layout Title */}
              <div className="flex items-center gap-3">
                <div className="flex h-5 w-5 items-center justify-center rounded-xs bg-[#F0F3F6] text-[#080B0E]">
                  <Boxes size={12} />
                </div>
                <div className="flex items-center gap-2 font-mono text-xs min-w-0">
                  <span className="font-semibold text-[#F0F3F6] whitespace-nowrap truncate">landing-hero-v2</span>
                  <span className="text-[10px] text-[#3FB950] flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#3FB950]" /> Saved
                  </span>
                </div>
              </div>

              {/* Center: Target Framework Switcher Pills */}
              <div className="hidden md:flex items-center bg-[#080B0E] p-0.5 border border-[#262C36] rounded-xs font-mono text-[10px]">
                <span className="px-2.5 py-1 bg-[#D29922] text-[#0B0F14] font-semibold rounded-xs">
                  React · TW
                </span>
                <span className="px-2.5 py-1 text-[#768390]">React · CSS</span>
                <span className="px-2.5 py-1 text-[#768390]">Vue 3</span>
                <span className="px-2.5 py-1 text-[#768390]">Flutter</span>
                <span className="px-2.5 py-1 text-[#768390]">HTML / CSS</span>
              </div>

              {/* Right: Studio Actions */}
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 text-[#8B949E] px-2 py-1 bg-[#161D26] border border-[#262C36] rounded-xs font-mono text-[10px]">
                  <span>100%</span>
                </div>
                <button className="flex items-center gap-1.5 px-3 py-1 bg-[#D29922] text-[#0B0F14] rounded-xs font-mono text-[11px] font-semibold">
                  <Sparkles size={11} /> COMPILE
                </button>
              </div>
            </div>

            {/* 2. Main Studio Body (Sidebar + Canvas + Inspector) */}
            <div className="flex h-[460px] relative overflow-hidden">
              
              {/* Left Sidebar: Tools & Layers */}
              <div className="w-48 bg-[#11161D] border-r border-[#262C36] flex flex-col text-xs flex-shrink-0 hidden sm:flex">
                <div className="flex border-b border-[#262C36] font-mono text-[10px]">
                  <div className="flex-1 py-2 text-center text-[#F0F3F6] border-b-2 border-[#388BFD] font-medium">
                    INSERT
                  </div>
                  <div className="flex-1 py-2 text-center text-[#768390]">
                    LAYERS
                  </div>
                </div>

                {/* Tool Items */}
                <div className="p-2 flex flex-col gap-1 font-mono text-[11px] text-[#8B949E]">
                  <div className="flex items-center justify-between px-2 py-1.5 bg-[#161D26] text-[#F0F3F6] rounded-xs border border-[#262C36]">
                    <div className="flex items-center gap-2">
                      <MousePointer2 size={12} className="text-[#388BFD]" />
                      <span>Select</span>
                    </div>
                    <span className="text-[9px] text-[#57606A]">V</span>
                  </div>
                  <div className="flex items-center justify-between px-2 py-1.5 hover:bg-[#161D26] rounded-xs transition-colors">
                    <div className="flex items-center gap-2">
                      <Square size={12} />
                      <span>Frame</span>
                    </div>
                    <span className="text-[9px] text-[#57606A]">F</span>
                  </div>
                  <div className="flex items-center justify-between px-2 py-1.5 hover:bg-[#161D26] rounded-xs transition-colors">
                    <div className="flex items-center gap-2">
                      <Columns3 size={12} />
                      <span>Columns</span>
                    </div>
                    <span className="text-[9px] text-[#57606A]">C</span>
                  </div>
                  <div className="flex items-center justify-between px-2 py-1.5 hover:bg-[#161D26] rounded-xs transition-colors">
                    <div className="flex items-center gap-2">
                      <Type size={12} />
                      <span>Text</span>
                    </div>
                    <span className="text-[9px] text-[#57606A]">T</span>
                  </div>
                </div>

                {/* Mini Layer Tree Preview */}
                <div className="mt-auto border-t border-[#262C36] p-2 flex flex-col gap-1 font-mono text-[10px] text-[#768390]">
                  <div className="text-[9px] uppercase tracking-wider text-[#57606A] px-1 mb-1">Hierarchy</div>
                  <div className="flex items-center gap-1.5 px-1 text-[#F0F3F6]">
                    <span>▾</span> <span>FRAME 1</span>
                  </div>
                  <div className="flex items-center gap-1.5 pl-4 text-[#8B949E]">
                    <span>▾</span> <span>Header</span>
                  </div>
                  <div className="flex items-center gap-1.5 pl-7 text-[#388BFD]">
                    <span>•</span> <span>HeroContent</span>
                  </div>
                  <div className="flex items-center gap-1.5 pl-4 text-[#8B949E]">
                    <span>▸</span> <span>CardGrid</span>
                  </div>
                </div>
              </div>

              {/* Center Canvas Area with Dot Grid & Frame */}
              <div className="flex-1 bg-[#080B0E] relative flex flex-col overflow-hidden">
                
                {/* Canvas Top Ruler */}
                <div className="h-5 bg-[#0B0F14] border-b border-[#262C36] flex items-end pl-5 text-[8px] font-mono text-[#57606A]">
                  <div className="w-20 border-r border-[#262C36] h-full flex items-center pl-1">0</div>
                  <div className="w-24 border-r border-[#262C36] h-full flex items-center pl-1">200</div>
                  <div className="w-24 border-r border-[#262C36] h-full flex items-center pl-1">400</div>
                  <div className="w-24 border-r border-[#262C36] h-full flex items-center pl-1">600</div>
                  <div className="w-24 border-r border-[#262C36] h-full flex items-center pl-1">800</div>
                  <div className="flex-1 flex items-center pl-1">1000</div>
                </div>

                {/* Canvas Surface */}
                <div className="flex-1 p-6 relative overflow-hidden flex items-center justify-center bg-[radial-gradient(#262C36_1px,transparent_1px)] [background-size:16px_16px]">
                  
                  {/* Active 1440x900 Canvas Frame */}
                  <div className="w-full h-[92%] border border-[#388BFD] bg-[#11161D] rounded-xs relative p-3 flex flex-col justify-between shadow-2xl">
                    
                    {/* Top Frame Tag */}
                    <div className="absolute -top-2.5 left-3 bg-[#11161D] px-1.5 font-mono text-[8px] uppercase tracking-wider text-[#388BFD] border border-[#388BFD]/40 rounded-xs">
                      FRAME 1 · 1440×900
                    </div>

                    {/* Nav Wireframe */}
                    <div className="w-full border border-dashed border-[#262C36] bg-[#161D26] p-2 rounded-xs flex items-center justify-between">
                      <div className="w-12 h-2.5 bg-[#388BFD]/30 rounded-xs" />
                      <div className="flex gap-2">
                        <div className="w-8 h-1.5 bg-[#262C36] rounded-full" />
                        <div className="w-8 h-1.5 bg-[#262C36] rounded-full" />
                        <div className="w-8 h-1.5 bg-[#262C36] rounded-full" />
                      </div>
                    </div>

                    {/* Hero Stage (Selected Node) */}
                    <div className="my-2 border-2 border-[#388BFD] bg-[#161D26] p-3 rounded-xs flex flex-col gap-2 relative">
                      <div className="absolute -top-2 right-2 bg-[#388BFD] text-white px-1 font-mono text-[7px] uppercase rounded-xs">
                        HERO · 1280×420
                      </div>
                      <div className="w-2/3 h-4 bg-[#F0F3F6]/70 rounded-xs" />
                      <div className="w-full h-2 bg-[#8B949E]/30 rounded-full" />
                      <div className="w-3/4 h-2 bg-[#8B949E]/30 rounded-full" />
                      <div className="w-20 h-5 bg-[#388BFD] rounded-xs mt-1" />
                    </div>

                    {/* Cards Wireframe */}
                    <div className="grid grid-cols-3 gap-2">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="border border-dashed border-[#262C36] bg-[#161D26]/50 p-2 rounded-xs flex flex-col gap-1">
                          <div className="w-full h-5 bg-[#262C36] rounded-xs" />
                          <div className="w-3/4 h-1.5 bg-[#3D4756] rounded-full" />
                        </div>
                      ))}
                    </div>

                  </div>
                </div>

              </div>

              {/* Right Sidebar: Code Inspector */}
              <div className="w-72 bg-[#0D1117] border-l border-[#262C36] flex flex-col font-mono text-[10px] flex-shrink-0 hidden lg:flex">
                <div className="flex border-b border-[#262C36] text-[10px] bg-[#11161D]">
                  <div className="flex-1 py-2 text-center text-[#F0F3F6] border-b-2 border-[#D29922] font-semibold">
                    CODE
                  </div>
                  <div className="flex-1 py-2 text-center text-[#768390]">
                    PROPERTIES
                  </div>
                  <div className="flex-1 py-2 text-center text-[#768390]">
                    AST
                  </div>
                </div>

                {/* Code Preview */}
                <div className="p-3 text-[9.5px] leading-relaxed text-[#C9D1D9] overflow-y-auto flex-1">
                  <div className="text-[#8B949E] pb-1">{'// Generated React Component'}</div>
                  <div><span className="text-[#FF7B72]">export default function</span> <span className="text-[#D2A8FF]">Layout</span>() {'{'}</div>
                  <div className="pl-2"><span className="text-[#FF7B72]">return</span> (</div>
                  <div className="pl-4 text-[#7EE787]">&lt;main className=&quot;min-h-screen bg-canvas&quot;&gt;</div>
                  <div className="pl-6 text-[#7EE787]">&lt;Header className=&quot;flex justify-between&quot; /&gt;</div>
                  <div className="pl-6 text-[#7EE787]">&lt;section className=&quot;max-w-7xl mx-auto py-12&quot;&gt;</div>
                  <div className="pl-8 text-[#7EE787]">&lt;h1 className=&quot;text-5xl font-bold&quot;&gt;</div>
                  <div className="pl-10 text-[#A5D6FF]">Draw layouts.</div>
                  <div className="pl-8 text-[#7EE787]">&lt;/h1&gt;</div>
                  <div className="pl-8 text-[#7EE787]">&lt;button className=&quot;bg-blue-600&quot;&gt;</div>
                  <div className="pl-10 text-[#A5D6FF]">Start Drawing</div>
                  <div className="pl-8 text-[#7EE787]">&lt;/button&gt;</div>
                  <div className="pl-6 text-[#7EE787]">&lt;/section&gt;</div>
                  <div className="pl-4 text-[#7EE787]">&lt;/main&gt;</div>
                  <div className="pl-2">);</div>
                  <div>{'}'}</div>
                </div>
              </div>

            </div>

          </div>

        </div>

      </div>
    </section>
  );
}
