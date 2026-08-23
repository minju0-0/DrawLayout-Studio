'use client';

import React from 'react';
import Link from 'next/link';
import { Boxes } from 'lucide-react';
import { ThemeToggle } from '@/components/theme/ThemeToggle';

export function MarketingNav() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#262C36]/80 bg-[#080B0E]/85 backdrop-blur-md transition-colors">
      <div className="max-w-[1400px] mx-auto h-16 flex items-center justify-between px-6 sm:px-8 lg:px-12">
        
        {/* Wordmark (Left) */}
        <Link href="/" className="flex items-center gap-2 transition hover:opacity-80 flex-shrink-0">
          <div className="flex h-5 w-5 items-center justify-center rounded-xs bg-[#F0F3F6] text-[#080B0E]">
            <Boxes size={12} />
          </div>
          <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#F0F3F6]">
            DrawLayout
          </span>
        </Link>

        {/* Section Links (Center) - Collapsed on mobile */}
        <nav className="hidden md:flex items-center gap-6 lg:gap-8 font-mono text-[10px] uppercase tracking-widest text-[#8B949E]">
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
          <Link 
            href="/login" 
            className="font-mono text-[10px] uppercase tracking-widest text-[#8B949E] hover:text-[#F0F3F6] transition-colors"
          >
            Log In
          </Link>
          <Link 
            href="/login/signup" 
            className="font-mono text-[10px] uppercase tracking-widest text-[#F0F3F6] border border-[#3D4756] hover:border-[#8B949E] hover:bg-[#161D26] px-3 py-1.5 rounded-xs transition-colors"
          >
            Sign Up
          </Link>
          <div className="h-4 w-px bg-[#262C36] mx-0.5 hidden sm:block" />
          <ThemeToggle size="sm" />
        </div>

      </div>
    </header>
  );
}
