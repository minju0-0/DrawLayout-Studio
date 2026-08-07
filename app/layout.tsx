import type { Metadata } from 'next';
import { ClerkProvider } from '@clerk/nextjs';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/toaster';
import './globals.css';

export const metadata: Metadata = {
  title: 'DrawLayout Studio',
  description: 'Multi-modal layout synthesis engine — canvas to production code.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <ClerkProvider
      appearance={{
        variables: {
          colorPrimary: '#38bdf8',
          colorBackground: '#0b0d12',
          colorText: '#ffffff',
        },
      }}
    >
      <html lang="en" className="dark">
        <body className="min-h-screen bg-app text-text-primary antialiased">
          <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
          <Toaster />
        </body>
      </html>
    </ClerkProvider>
  );
}