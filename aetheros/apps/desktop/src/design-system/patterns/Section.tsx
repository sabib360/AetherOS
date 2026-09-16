/**
 * AetherOS Design System — Section Pattern
 * Consistent section layout with header and content.
 */

import { type ReactNode } from 'react';
import { Button, type ButtonProps } from '../components/Button';
import { cn } from '@/lib/utils';

export interface SectionProps {
  title?: string;
  description?: string;
  icon?: ReactNode;
  action?: ButtonProps & { label: string };
  children: ReactNode;
  className?: string;
  headerClassName?: string;
  contentClassName?: string;
}

export function Section({
  title,
  description,
  icon,
  action,
  children,
  className,
  headerClassName,
  contentClassName,
}: SectionProps) {
  return (
    <section className={cn('space-y-4', className)}>
      {(title || description || icon || action) && (
        <header className={cn('flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3', headerClassName)}>
          <div className="flex items-start gap-3">
            {icon && <div className="flex-shrink-0 text-muted-foreground" aria-hidden="true">{icon}</div>}
            <div>
              {title && <h2 className="text-h4 font-semibold tracking-tight text-foreground">{title}</h2>}
              {description && <p className="text-body-sm text-muted-foreground mt-0.5">{description}</p>}
            </div>
          </div>
          {action && (
            <div className="shrink-0">
              <Button
                variant={action.variant || 'primary'}
                size={action.size || 'default'}
                onClick={action.onClick}
                disabled={action.disabled}
                leftIcon={action.leftIcon}
                rightIcon={action.rightIcon}
              >
                {action.label}
              </Button>
            </div>
          )}
        </header>
      )}
      <div className={cn('space-y-4', contentClassName)}>{children}</div>
    </section>
  );
}

export default Section;