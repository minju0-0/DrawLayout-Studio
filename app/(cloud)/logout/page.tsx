// app/logout/page.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { useClerk } from '@clerk/nextjs';
import { Boxes, LogOut, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

export default function LogoutPage(): React.JSX.Element {
  const { signOut } = useClerk();
  const [isSignedOut, setIsSignedOut] = useState(false);

  useEffect(() => {
    signOut().then(() => {
      setIsSignedOut(true);
    });
  }, [signOut]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-app p-6 text-text-primary">
      <div className="flex w-full max-w-sm flex-col items-center gap-6 rounded-2xl border border-border-default bg-surface p-8 text-center shadow-2xl">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-accent-structure/30 bg-accent-structure-muted text-accent-structure">
          {isSignedOut ? <CheckCircle2 size={24} className="text-success" /> : <LogOut size={24} />}
        </div>

        <div>
          <h1 className="text-lg font-bold text-text-primary">
            {isSignedOut ? 'You have signed out' : 'Signing you out...'}
          </h1>
          <p className="mt-1 text-xs text-text-muted">
            {isSignedOut
              ? 'Thank you for using DrawLayout Studio. Your session has safely ended.'
              : 'Please wait while we conclude your active workspace session.'}
          </p>
        </div>

        {isSignedOut && (
          <div className="flex w-full flex-col gap-2 pt-2">
            <Link href="/login" className="w-full">
              <Button type="button" variant="primary" size="md" className="w-full font-bold">
                Sign In Again
              </Button>
            </Link>
            <Link href="/" className="w-full">
              <Button type="button" variant="ghost" size="sm" className="w-full text-text-secondary">
                Return to Home
              </Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
