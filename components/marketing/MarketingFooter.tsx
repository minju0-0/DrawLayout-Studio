import React from 'react';
import Link from 'next/link';

export function MarketingFooter() {
  return (
    <footer className="w-full bg-canvas py-12">
      <div className="max-w-[1400px] mx-auto px-6 sm:px-8 lg:px-12 flex flex-col md:flex-row items-center justify-between gap-6">
        
        <div className="font-mono text-[10px] uppercase tracking-widest text-text-muted">
          © {new Date().getFullYear()} DrawLayout Studio
        </div>

        <div className="flex items-center gap-6 font-mono text-[10px] uppercase tracking-widest text-text-muted">
          <Link href="/dashboard" className="hover:text-text-primary transition-colors">
            Dashboard
          </Link>
          <Link href="/login" className="hover:text-text-primary transition-colors">
            Log In
          </Link>
          <Link href="/login/signup" className="hover:text-text-primary transition-colors">
            Sign Up
          </Link>
          <Link href="https://github.com/prince/drawlayout-studio" target="_blank" rel="noopener noreferrer" className="hover:text-text-primary transition-colors">
            GitHub
          </Link>
        </div>

      </div>
    </footer>
  );
}
