'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth, useSignUp } from '@clerk/nextjs';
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

export function CustomSignUpForm() {
  const { isSignedIn, isLoaded: isAuthLoaded } = useAuth();
  const { isLoaded, signUp, setActive } = useSignUp();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [emailAddress, setEmailAddress] = useState('');
  const [password, setPassword] = useState('');
  const [pendingVerification, setPendingVerification] = useState(false);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  useEffect(() => {
    if (isAuthLoaded && isSignedIn) {
      router.replace('/dashboard');
    }
  }, [isAuthLoaded, isSignedIn, router]);

  const handleGoogleSignUp = async () => {
    if (!isLoaded) return;
    setLoading(true);
    setError('');
    try {
      await signUp.authenticateWithRedirect({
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
      setError(err.errors?.[0]?.message || 'Google sign up failed.');
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoaded) return;
    setLoading(true);
    setError('');

    try {
      const payload: {
        emailAddress: string;
        password: string;
        firstName?: string;
        lastName?: string;
        username?: string;
      } = {
        emailAddress: emailAddress.trim(),
        password,
      };
      if (firstName.trim()) payload.firstName = firstName.trim();
      if (lastName.trim()) payload.lastName = lastName.trim();
      if (username.trim()) payload.username = username.trim();

      await signUp.create(payload);

      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
      setPendingVerification(true);
    } catch (err: any) {
      console.error(JSON.stringify(err, null, 2));
      setError(err.errors?.[0]?.message || 'An error occurred during sign up.');
    } finally {
      setLoading(false);
    }
  };

  const onPressVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoaded) return;
    setLoading(true);
    setError('');

    try {
      const completeSignUp = await signUp.attemptEmailAddressVerification({
        code,
      });
      if (completeSignUp.status !== 'complete') {
        console.log(JSON.stringify(completeSignUp, null, 2));
      }
      if (completeSignUp.status === 'complete') {
        await setActive({ session: completeSignUp.createdSessionId });
        router.push('/dashboard');
      }
    } catch (err: any) {
      console.error(JSON.stringify(err, null, 2));
      setError(err.errors?.[0]?.message || 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  };

  if (pendingVerification) {
    return (
      <form onSubmit={onPressVerify} className="flex w-full flex-col">
        <h1 className="mb-1 text-xl font-semibold tracking-tight text-text-primary">Check your email</h1>
        <p className="mb-5 text-sm text-text-muted">Enter the verification code sent to {emailAddress}</p>

        {error && (
          <div className="mb-4 rounded-sm bg-danger-muted p-2.5 text-xs text-danger">
            {error}
          </div>
        )}

        <div className="mb-4">
          <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-wide text-text-secondary">Verification Code</label>
          <input 
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Enter code"
            required
            className="h-10 w-full rounded-sm border border-border-default bg-surface-raised px-3 text-sm text-text-primary outline-none transition-colors focus:border-accent-structure"
          />
        </div>

        <button 
          type="submit" 
          disabled={!isLoaded || loading}
          className="mt-1 h-10 w-full rounded-sm bg-accent-structure text-sm font-semibold text-white transition-colors hover:bg-accent-structure-dim disabled:opacity-50"
        >
          {loading ? 'Verifying...' : 'Verify Email'}
        </button>
      </form>
    );
  }

  return (
    <div className="flex w-full flex-col">
      <h1 className="mb-1 text-2xl font-semibold tracking-tight text-text-primary">Create an account</h1>
      <p className="mb-4 text-sm text-text-muted">Start designing layout systems</p>

      {error && (
        <div className="mb-3 rounded-sm bg-danger-muted p-2.5 text-xs text-danger">
          {error}
        </div>
      )}

      <button
        type="button"
        onClick={handleGoogleSignUp}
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

      <form onSubmit={handleSignUp} className="flex w-full flex-col">
        <div className="mb-2.5 grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-wide text-text-secondary">First name</label>
            <input 
              type="text" 
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Jane" 
              className="h-9.5 w-full rounded-sm border border-border-default bg-surface-raised px-3 text-[13px] text-text-primary outline-none transition-colors focus:border-accent-structure"
            />
          </div>
          <div>
            <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-wide text-text-secondary">Last name</label>
            <input 
              type="text" 
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Doe" 
              className="h-9.5 w-full rounded-sm border border-border-default bg-surface-raised px-3 text-[13px] text-text-primary outline-none transition-colors focus:border-accent-structure"
            />
          </div>
        </div>

        <div className="mb-2.5">
          <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-wide text-text-secondary">Username</label>
          <input 
            type="text" 
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="janedoe" 
            className="h-9.5 w-full rounded-sm border border-border-default bg-surface-raised px-3 text-[13px] text-text-primary outline-none transition-colors focus:border-accent-structure"
          />
        </div>

        <div className="mb-2.5">
          <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-wide text-text-secondary">Email address</label>
          <input 
            type="email" 
            value={emailAddress}
            onChange={(e) => setEmailAddress(e.target.value)}
            placeholder="you@company.com" 
            required
            className="h-9.5 w-full rounded-sm border border-border-default bg-surface-raised px-3 text-[13px] text-text-primary outline-none transition-colors focus:border-accent-structure"
          />
        </div>
        
        <div className="mb-3.5">
          <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-wide text-text-secondary">Password</label>
          <input 
            type="password" 
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••••" 
            required
            className="h-9.5 w-full rounded-sm border border-border-default bg-surface-raised px-3 text-[13px] text-text-primary outline-none transition-colors focus:border-accent-structure"
          />
        </div>

        <button 
          type="submit" 
          disabled={!isLoaded || loading}
          className="h-10 w-full rounded-sm bg-accent-structure text-[13px] font-semibold text-white transition-colors hover:bg-accent-structure-dim disabled:opacity-50"
        >
          {loading ? 'Creating...' : 'Continue'}
        </button>
      </form>
      
      <p className="mt-3.5 text-center text-xs text-text-muted">
        Already have an account? <Link href="/login" className="font-medium text-accent-structure hover:underline">Sign in</Link>
      </p>
    </div>
  );
}

export default function SignupPage(): React.JSX.Element {
  return (
    <AuthBackground eyebrowLabel="DRAWLAYOUT · INTRO" cardLabel="AUTH · SIGNUP/NEW">
      <CustomSignUpForm />
    </AuthBackground>
  );
}
