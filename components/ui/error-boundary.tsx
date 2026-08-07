// components/ui/error-boundary.tsx
'use client';
import * as React from 'react';
import { RefreshCcw, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
  fallbackDescription?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[DrawLayout] Unhandled panel error:', error, info.componentStack);
  }

  private handleReset = (): void => {
    this.props.onReset?.();
    this.setState({ error: null });
  };

  render(): React.ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    const { fallbackTitle = 'Something went wrong', fallbackDescription } = this.props;
    return (
      <div className="flex h-full min-h-[160px] w-full flex-col items-center justify-center gap-3 rounded-lg border border-danger/20 bg-danger-muted p-6 text-center">
        <TriangleAlert size={20} className="text-danger" />
        <div className="space-y-1">
          <p className="text-sm font-medium text-text-primary">{fallbackTitle}</p>
          <p className="max-w-xs text-xs text-text-muted">
            {fallbackDescription ?? error.message ?? 'An unexpected error occurred in this panel.'}
          </p>
        </div>
        <Button type="button" size="sm" onClick={this.handleReset}>
          <RefreshCcw size={12} />
          Try again
        </Button>
      </div>
    );
  }
}