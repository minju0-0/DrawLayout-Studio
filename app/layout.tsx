import type { Metadata } from 'next';
import Script from 'next/script';
import { Geist, Geist_Mono } from 'next/font/google';
import { ClerkProvider } from '@clerk/nextjs';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/toaster';
import { ThemeProvider } from '@/lib/theme/useTheme';
import './globals.css';

const geistSans = Geist({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'DrawLayout Studio',
  description: 'Multi-modal layout synthesis engine — canvas to production code.',
};

const themeScript = `
  (function() {
    try {
      var saved = localStorage.getItem('drawlayout-theme');
      var mode = saved === 'light' || saved === 'dark' ? saved : 'dark';
      var root = document.documentElement;
      if (mode === 'light') {
        root.classList.remove('dark');
        root.classList.add('light');
        root.style.colorScheme = 'light';
      } else {
        root.classList.remove('light');
        root.classList.add('dark');
        root.style.colorScheme = 'dark';
      }
    } catch (e) {}
  })();
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <ClerkProvider
      appearance={{
        variables: {
          colorPrimary: '#388BFD',
          colorBackground: 'var(--color-surface)',
          colorText: 'var(--color-text-primary)',
          colorTextSecondary: 'var(--color-text-secondary)',
          colorInputBackground: 'var(--color-surface-raised)',
          colorInputText: 'var(--color-text-primary)',
          colorBorder: 'var(--color-border-default)',
          borderRadius: '6px',
        },
        elements: {
          userButtonPopoverCard: 'bg-surface-modal border border-border-default shadow-2xl text-text-primary rounded-md p-1.5',
          userButtonPopoverActionButton: 'text-text-primary hover:bg-surface-raised hover:text-text-primary rounded text-xs font-medium px-2.5 py-2 transition-colors',
          userButtonPopoverActionButtonText: 'text-text-primary text-xs font-medium',
          userButtonPopoverActionButtonIcon: 'text-text-secondary',
          userPreviewMainIdentifier: 'text-text-primary font-semibold text-xs',
          userPreviewSecondaryIdentifier: 'text-text-muted text-[11px]',
          userButtonPopoverFooter: 'border-t border-border-subtle pt-2 mt-1 text-text-disabled',
        },
      }}
    >
      <html lang="en" className={`dark scroll-smooth ${geistSans.variable} ${geistMono.variable}`} suppressHydrationWarning>
        <head>
          <Script
            id="drawlayout-theme"
            strategy="beforeInteractive"
            dangerouslySetInnerHTML={{ __html: themeScript }}
          />
        </head>
        <body className="min-h-screen bg-app text-text-primary antialiased font-sans">
          <ThemeProvider>
            <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
            <Toaster />
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}