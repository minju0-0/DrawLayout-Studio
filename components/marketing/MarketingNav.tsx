'use client';

import React from 'react';
import Link from 'next/link';
import { Boxes } from 'lucide-react';

export function MarketingNav({ cloudEnabled }: { cloudEnabled: boolean }) {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#262C36]/80 bg-[#080B0E]/85 backdrop-blur-md transition-colors">
      <div className="max-w-[1400px] mx-auto h-16 flex items-center justify-between px-3 sm:px-8 lg:px-12">
        
        {/* Wordmark (Left) */}
        <Link href="/" className="flex items-center gap-2 transition hover:opacity-80 flex-shrink-0">
          <div className="flex h-5 w-5 items-center justify-center rounded-xs bg-[#F0F3F6] text-[#080B0E]">
            <Boxes size={12} />
          </div>
          <span className="font-mono text-xs font-semibold uppercase tracking-widest text-[#F0F3F6]">
            DrawLayout
          </span>
        </Link>

        {/* Section Links (Center) - Collapsed on mobile */}
        <nav className="hidden lg:flex items-center gap-6 lg:gap-8 font-mono text-xs uppercase tracking-widest text-[#8B949E]">
          <Link href="#capabilities" className="hover:text-[#F0F3F6] transition-colors">
            Capabilities
          </Link>
          <Link href="#editor" className="hover:text-[#F0F3F6] transition-colors">
            Editor
          </Link>
          <Link href="#targets" className="hover:text-[#F0F3F6] transition-colors">
            Targets
          </Link>
        </nav>

        {/* Auth + Controls (Right) */}
        <div className="flex items-center gap-3.5 sm:gap-5 flex-shrink-0">
          {cloudEnabled && <Link href="/login" prefetch={false} className="text-sm text-[#bdc9d7] hover:text-white">Log in</Link>}
          <Link href="/sandbox" className="rounded-md border border-[#5276a3] px-3 py-2 text-sm font-medium text-[#a7d2ff] hover:bg-[#152b47]">
            Try Sandbox
          </Link>
        </div>

      </div>
    </header>
  );
}
