/**
 * AetherOS Design System — ErrorState Pattern
 * Consistent error states with recovery actions.
 */

import { type ReactNode } from 'react';
import { Card, CardContent } from '../components/Card';
import { Button, type ButtonProps } from '../components/Button';
import { AlertCircle, RefreshCw, Home } from '@/lib/icons';
import { cn } from '@/lib/utils';

export interface ErrorStateProps {
  title?: string;
  description?: string;
  icon?: ReactNode;
  primaryAction?: ButtonProps & { label: string };
  secondaryAction?: ButtonProps & { label: string };
  className?: string;
  showHomeLink?: boolean;
}

export function ErrorState({
  title = 'Something went wrong',
  description = 'An unexpected error occurred. Please try again.',
  icon,
  primaryAction,
  secondaryAction,
  className,
  showHomeLink = false,
}: ErrorStateProps) {
  return (
    <Card className={cn('flex flex-col items-center justify-center text-center py-12 px-6 border-destructive/20 bg-destructive/5', className)}>
      <CardContent className="flex flex-col items-center gap-4 w-full max-w-md">
        <div className="flex-shrink-0 text-destructive" aria-hidden="true">
          {icon || <AlertCircle className="h-12 w-12" />}
        </div>
        <div className="space-y-2">
          <h3 className="text-h5 font-semibold text-foreground">{title}</h3>
          <p className="text-body-sm text-muted-foreground">{description}</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 w-full mt-2">
          {primaryAction && (
            <Button
              className="flex-1"
              variant={primaryAction.variant || 'primary'}
              size={primaryAction.size || 'default'}
              onClick={primaryAction.onClick}
              disabled={primaryAction.disabled}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              {primaryAction.label}
            </Button>
          )}
          {secondaryAction && (
            <Button
              className="flex-1"
              variant={secondaryAction.variant || 'outline'}
              size={secondaryAction.size || 'default'}
              onClick={secondaryAction.onClick}
              disabled={secondaryAction.disabled}
            >
              {secondaryAction.label}
            </Button>
          )}
          {showHomeLink && (
            <Button
              className="flex-1"
              variant="ghost"
              size="default"
              leftIcon={<Home className="h-4 w-4" />}
              onClick={() => (window.location.href = '/home')}
            >
              Go Home
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default ErrorState;