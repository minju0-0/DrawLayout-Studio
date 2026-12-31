// app/login/[[...rest]]/page.tsx
'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth, useSignIn } from '@clerk/nextjs';
import { useRouter } from 'next/navigation';
import { AuthBackground } from '@/components/auth/AuthBackground';

function GoogleIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );
}

function CustomSignInForm() {
  const { isSignedIn, isLoaded: isAuthLoaded } = useAuth();
  const { isLoaded, signIn, setActive } = useSignIn();
  const [emailAddress, setEmailAddress] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  useEffect(() => {
    if (isAuthLoaded && isSignedIn) {
      router.replace('/dashboard');
    }
  }, [isAuthLoaded, isSignedIn, router]);

  const handleGoogleSignIn = async () => {
    if (!isLoaded) return;
    setLoading(true);
    setError('');
    try {
      await signIn.authenticateWithRedirect({
        strategy: 'oauth_google',
        redirectUrl: '/login/sso-callback',
        redirectUrlComplete: '/dashboard',
      });
    } catch (err: any) {
      console.error(err);
      if (err.errors?.[0]?.message?.toLowerCase().includes('already signed in')) {
        router.replace('/dashboard');
        return;
      }
      setError(err.errors?.[0]?.message || 'Google sign in failed.');
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoaded) return;
    setLoading(true);
    setError('');
    
    try {
      const result = await signIn.create({
        identifier: emailAddress,
        password,
      });

      if (result.status === 'complete') {
        await setActive({ session: result.createdSessionId });
        router.push('/dashboard');
      } else {
        setError('Additional verification is required to complete sign in.');
      }
    } catch (err: any) {
      console.error(err);
      setError(err.errors?.[0]?.message || 'An error occurred during sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex w-full flex-col">
      <h1 className="mb-1 text-2xl font-semibold tracking-tight text-text-primary">Welcome back</h1>
      <p className="mb-4 text-sm text-text-muted">Sign in to your account</p>

      {error && (
        <div className="mb-3 rounded-sm bg-danger-muted p-2.5 text-xs text-danger">
          {error}
        </div>
      )}

      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={!isLoaded || loading}
        className="flex h-10 w-full items-center justify-center gap-2.5 rounded-sm border border-border-default bg-surface text-[13px] font-medium text-text-primary transition-colors hover:bg-surface-raised disabled:opacity-50"
      >
        <GoogleIcon className="h-4 w-4" />
        <span>Continue with Google</span>
      </button>

      <div className="my-3.5 flex items-center gap-3">
        <div className="h-px flex-1 bg-border-default" />
        <span className="font-mono text-[10px] uppercase tracking-wider text-text-muted">or</span>
        <div className="h-px flex-1 bg-border-default" />
      </div>

      <form onSubmit={handleSubmit} className="flex w-full flex-col">
        <div className="mb-3">
          <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-wide text-text-secondary">Email address</label>
          <input 
            type="email" 
            value={emailAddress}
            onChange={(e) => setEmailAddress(e.target.value)}
            placeholder="you@company.com" 
            required
            className="h-10 w-full rounded-sm border border-border-default bg-surface-raised px-3 text-[13px] text-text-primary outline-none transition-colors focus:border-accent-structure"
          />
        </div>
        
        <div className="mb-4">
          <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-wide text-text-secondary">Password</label>
          <input 
            type="password" 
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••••" 
            required
            className="h-10 w-full rounded-sm border border-border-default bg-surface-raised px-3 text-[13px] text-text-primary outline-none transition-colors focus:border-accent-structure"
          />
        </div>

        <button 
          type="submit" 
          disabled={!isLoaded || loading}
          className="h-10 w-full rounded-sm bg-accent-structure text-[13px] font-semibold text-white transition-colors hover:bg-accent-structure-dim disabled:opacity-50"
        >
          {loading ? 'Signing in...' : 'Continue'}
        </button>
      </form>
      
      <p className="mt-3.5 text-center text-xs text-text-muted">
        No account? <Link href="/login/signup" className="font-medium text-accent-structure hover:underline">Sign up</Link>
      </p>
    </div>
  );
}

export default function LoginPage(): React.JSX.Element {
  return (
    <AuthBackground eyebrowLabel="DRAWLAYOUT · INTRO" cardLabel="AUTH · SESSION/NEW">
      <CustomSignInForm />
    </AuthBackground>
  );
}
