// components/theme/ThemeToggle.tsx
'use client';

import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '@/lib/theme/useTheme';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export interface ThemeToggleProps {
  className?: string;
  size?: 'sm' | 'md';
}

export function ThemeToggle({ className, size = 'sm' }: ThemeToggleProps): React.JSX.Element {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light theme (Vellum)' : 'Switch to dark theme (Graphite)'}
          className={cn(
            'flex items-center justify-center rounded border border-border-default bg-surface transition hover:bg-surface-raised hover:border-border-strong hover:text-text-primary focus-visible:outline-none focus-visible:ring-1.5 focus-visible:ring-accent-structure active:translate-y-[0.5px]',
            size === 'sm' ? 'h-7 w-7 text-text-secondary' : 'h-8 w-8 text-text-secondary',
            className
          )}
        >
          {isDark ? (
            <Sun size={size === 'sm' ? 13 : 15} className="text-accent-generative transition-transform duration-150 hover:rotate-45" />
          ) : (
            <Moon size={size === 'sm' ? 13 : 15} className="text-accent-structure transition-transform duration-150 -rotate-12 hover:rotate-0" />
          )}
        </button>
      </TooltipTrigger>
      <TooltipContent>
        {isDark ? 'Switch to Vellum Light (Drafting Table)' : 'Switch to Graphite Dark (Drafting Console)'}
      </TooltipContent>
    </Tooltip>
  );
}

export default ThemeToggle;
