// app/profile/page.tsx
'use client';

import React from 'react';
import { UserProfile, useUser, useClerk } from '@clerk/nextjs';
import { Boxes, ArrowLeft, LogOut, Moon, Sun, Monitor, Palette } from 'lucide-react';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { useTheme } from '@/lib/theme/useTheme';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function ProfilePage(): React.JSX.Element {
  const { user } = useUser();
  const { signOut } = useClerk();
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  const handleSignOut = async () => {
    await signOut();
    router.push('/login');
  };

  return (
    <div className="min-h-screen bg-app text-text-primary flex flex-col">
      {/* Top Navigation */}
      <header className="flex h-14 items-center justify-between border-b border-border-default bg-surface px-6">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="flex items-center gap-1.5 rounded-md border border-border-default bg-surface-raised px-2.5 py-1 text-xs font-semibold text-text-secondary transition hover:border-accent-structure hover:text-text-primary"
          >
            <ArrowLeft size={13} />
            <span>Dashboard</span>
          </Link>
          <div className="h-4 w-px bg-border-default" aria-hidden />
          <div className="flex items-center gap-2">
            <Boxes size={18} className="text-accent-structure" />
            <span className="text-sm font-bold tracking-tight">Account & Profile</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <ThemeToggle size="sm" />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleSignOut}
            className="gap-1.5 text-danger hover:bg-danger-muted hover:text-danger"
          >
            <LogOut size={13} />
            <span>Sign Out</span>
          </Button>
        </div>
      </header>

      {/* Main Profile Layout */}
      <main className="mx-auto max-w-4xl w-full px-6 py-10 flex flex-col gap-8">
        {/* Profile Header Banner */}
        <div className="flex items-center justify-between rounded-lg border border-border-default bg-surface p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-accent-structure/40 bg-accent-structure-muted text-lg font-bold text-accent-structure">
              {user?.firstName?.[0] || user?.emailAddresses?.[0]?.emailAddress?.[0]?.toUpperCase() || 'U'}
            </div>
            <div>
              <h1 className="text-base font-bold text-text-primary">
                {user?.fullName || user?.firstName || 'User Account'}
              </h1>
              <p className="text-xs text-text-muted">
                {user?.primaryEmailAddress?.emailAddress || 'Signed in via Clerk'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded border border-border-default bg-surface-raised p-1 text-xs">
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`flex items-center gap-1 rounded px-2.5 py-1 transition ${
                  theme === 'dark'
                    ? 'bg-accent-structure text-white dark:text-[#0B0F14] font-semibold shadow-sm'
                    : 'text-text-muted hover:text-text-primary'
                }`}
              >
                <Moon size={12} />
                <span>Graphite (Dark)</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`flex items-center gap-1 rounded px-2.5 py-1 transition ${
                  theme === 'light'
                    ? 'bg-accent-structure text-white dark:text-[#0B0F14] font-semibold shadow-sm'
                    : 'text-text-muted hover:text-text-primary'
                }`}
              >
                <Sun size={12} />
                <span>Vellum (Light)</span>
              </button>
            </div>
          </div>
        </div>

        {/* Embedded Clerk UserProfile for Security, Emails, and Credentials */}
        <div className="flex justify-center w-full">
          <UserProfile
            routing="hash"
            appearance={{
              elements: {
                rootBox: 'w-full',
                card: 'bg-surface border border-border-default shadow-xl rounded-lg text-text-primary w-full',
                navbar: 'border-r border-border-default bg-surface-raised',
                navbarButton: 'text-text-secondary text-xs hover:text-text-primary hover:bg-surface rounded-md px-3 py-2 transition-colors',
                navbarButtonActive: 'text-accent-structure font-semibold bg-surface',
                headerTitle: 'text-text-primary font-bold text-lg',
                headerSubtitle: 'text-text-muted text-xs',
                profileSectionTitleText: 'text-text-primary font-semibold text-sm',
                profileSectionPrimaryButton: 'text-accent-structure hover:underline text-xs font-semibold',
                formFieldLabel: 'text-text-secondary text-xs font-medium',
                formFieldInput: 'bg-surface-raised border border-border-default text-text-primary text-xs rounded h-9 px-3',
                formButtonPrimary: 'bg-accent-structure hover:brightness-110 text-white dark:text-[#0B0F14] text-xs font-semibold rounded h-9',
                badge: 'bg-accent-structure-muted text-accent-structure border-border-default text-[10px]',
              },
            }}
          />
        </div>
      </main>
    </div>
  );
}
