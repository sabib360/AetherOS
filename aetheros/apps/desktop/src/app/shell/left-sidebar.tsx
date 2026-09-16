import { useStore } from '@nanostores/react'
import { useLocation, useNavigate } from 'react-router-dom'

import { BrandMark } from '@/components/brand-mark'
import { Button } from '@/components/ui/button'
import { Codicon } from '@/components/ui/codicon'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import { $activeNavSection, $sidebarCollapsed, NAV_SECTIONS, type NavSection, setActiveNavSection, toggleSidebarCollapsed } from '@/store/navigation'

export function LeftSidebar() {
  const navigate = useNavigate()
  const location = useLocation()
  const activeSection = useStore($activeNavSection)
  const collapsed = useStore($sidebarCollapsed)

  const handleNavigate = (section: NavSection) => {
    setActiveNavSection(section.id)
    navigate(section.route)
  }

  return (
    <nav
      className={cn(
        'flex flex-col border-r border-(--ui-stroke-tertiary) bg-(--ui-sidebar-surface-background) transition-all duration-200 ease-out',
        collapsed ? 'w-12' : 'w-56'
      )}
    >
      <div className={cn('flex h-10 items-center border-b border-(--ui-stroke-tertiary) px-2', collapsed && 'justify-center')}>
        {!collapsed ? (
          <span className="flex min-w-0 items-center gap-2">
            <BrandMark className="size-6 shrink-0 rounded-[6px]" />
            <span className="truncate text-xs font-semibold tracking-wide text-foreground">AetherOS</span>
          </span>
        ) : (
          <BrandMark className="size-6 shrink-0 rounded-[6px]" />
        )}
        <Button
          className={cn('ml-auto size-6', collapsed && 'ml-0')}
          onClick={toggleSidebarCollapsed}
          size="icon-sm"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          variant="ghost"
        >
          <Codicon name={collapsed ? 'chevron-right' : 'chevron-left'} size="0.875rem" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-0.5 p-1">
          {NAV_SECTIONS.map(section => (
            <SidebarNavItem
              active={activeSection === section.id}
              collapsed={collapsed}
              key={section.id}
              onNavigate={handleNavigate}
              section={section}
            />
          ))}
        </div>
      </ScrollArea>
    </nav>
  )
}

function SidebarNavItem({
  section,
  active,
  collapsed,
  onNavigate
}: {
  section: NavSection
  active: boolean
  collapsed: boolean
  onNavigate: (section: NavSection) => void
}) {
  return (
    <div>
      <button
        className={cn(
          'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors',
          active
            ? 'bg-(--ui-control-hover-background) text-foreground'
            : 'text-(--ui-text-tertiary) hover:bg-(--ui-control-hover-background) hover:text-foreground',
          collapsed && 'justify-center px-0'
        )}
        onClick={() => onNavigate(section)}
        title={collapsed ? section.label : undefined}
        type="button"
      >
        <Codicon className="shrink-0" name={section.icon as any} size="1rem" />
        {!collapsed && (
          <>
            <span className="flex-1 truncate">{section.label}</span>
            {section.badge !== undefined && section.badge > 0 && (
              <span className="flex size-4 items-center justify-center rounded-full bg-primary text-[0.625rem] font-semibold text-primary-foreground">
                {section.badge}
              </span>
            )}
          </>
        )}
      </button>
      {!collapsed && section.children && (
        <div className="ml-4 space-y-0.5">
          {section.children.map(child => (
            <button
              className={cn(
                'flex w-full items-center gap-2 rounded-md px-2 py-1 text-xs text-(--ui-text-tertiary) transition-colors hover:bg-(--ui-control-hover-background) hover:text-foreground'
              )}
              key={child.id}
              onClick={() => onNavigate(child)}
              type="button"
            >
              <Codicon className="shrink-0" name={child.icon as any} size="0.75rem" />
              <span className="truncate">{child.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
