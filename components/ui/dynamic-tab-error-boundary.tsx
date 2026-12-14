"use client";

import * as React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DynamicTabErrorBoundaryProps {
  children: React.ReactNode;
  tabName?: string;
  onRetry?: () => void;
  className?: string;
}

interface DynamicTabErrorBoundaryState {
  hasError: boolean;
  retryKey: number;
}

export class DynamicTabErrorBoundary extends React.Component<
  DynamicTabErrorBoundaryProps,
  DynamicTabErrorBoundaryState
> {
  constructor(props: DynamicTabErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, retryKey: 0 };
  }

  static getDerivedStateFromError(): Partial<DynamicTabErrorBoundaryState> {
    return { hasError: true };
  }

  private handleRetry = () => {
    this.setState((prev) => ({ hasError: false, retryKey: prev.retryKey + 1 }));
    this.props.onRetry?.();
  };

  render() {
    if (this.state.hasError) {
      const label = this.props.tabName ? `the ${this.props.tabName} tab` : "this section";
      return (
        <div
          role="alert"
          className={cn(
            "flex flex-col items-center justify-center gap-3 rounded-xl border border-default bg-surface p-6 text-center",
            this.props.className
          )}
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber/15 text-amber">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-medium text-foreground">
              Unable to load {label}
            </p>
            <p className="max-w-sm text-xs text-muted-foreground">
              You may be offline or a page update was just deployed. Try again or reload the page.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={this.handleRetry}
              className="min-h-11 sm:min-h-9"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Try Again
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => window.location.reload()}
              className="min-h-11 sm:min-h-9"
            >
              Reload Page
            </Button>
          </div>
        </div>
      );
    }

    return <React.Fragment key={this.state.retryKey}>{this.props.children}</React.Fragment>;
  }
}
