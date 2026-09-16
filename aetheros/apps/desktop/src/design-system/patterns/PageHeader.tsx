/**
 * AetherOS Design System — PageHeader Pattern
 * Consistent page headers with title, description, and actions.
 */

import { type ReactNode } from 'react';
import { Button, type ButtonProps } from '../components/Button';
import { cn } from '@/lib/utils';

export interface PageHeaderProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  actions?: (ButtonProps & { label: string })[];
  breadcrumbs?: Array<{ label: string; href?: string; onClick?: () => void }>;
  className?: string;
}

export function PageHeader({
  title,
  description,
  icon,
  actions,
  breadcrumbs,
  className,
}: PageHeaderProps) {
  return (
    <header className={cn('flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6', className)}>
      <div className="flex flex-col gap-1">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav className="flex items-center gap-1.5 text-caption-sm text-muted-foreground" aria-label="Breadcrumb">
            {breadcrumbs.map((crumb, index) => (
              <span key={crumb.label} className="flex items-center gap-1.5">
                {index > 0 && <span aria-hidden="true">/</span>}
                {crumb.href ? (
                  <a href={crumb.href} className="hover:text-foreground underline-offset-2 hover:underline">
                    {crumb.label}
                  </a>
                ) : crumb.onClick ? (
                  <button
                    type="button"
                    onClick={crumb.onClick}
                    className="hover:text-foreground underline-offset-2 hover:underline bg-transparent p-0 text-inherit font-inherit"
                  >
                    {crumb.label}
                  </button>
                ) : (
                  <span className="text-foreground font-medium">{crumb.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        <div className="flex items-start gap-3">
          {icon && <div className="flex-shrink-0 text-muted-foreground" aria-hidden="true">{icon}</div>}
          <div>
            <h1 className="text-display-sm font-semibold tracking-tight text-foreground">{title}</h1>
            {description && <p className="text-body-sm text-muted-foreground mt-1">{description}</p>}
          </div>
        </div>
      </div>
      {actions && actions.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions.map((action, index) => (
            <Button
              key={index}
              variant={action.variant || 'primary'}
              size={action.size || 'default'}
              onClick={action.onClick}
              disabled={action.disabled}
              leftIcon={action.leftIcon}
              rightIcon={action.rightIcon}
              fullWidth={action.fullWidth}
            >
              {action.label}
            </Button>
          ))}
        </div>
      )}
    </header>
  );
}

export default PageHeader;