import { useStore } from '@nanostores/react'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Codicon } from '@/components/ui/codicon'
import { Input } from '@/components/ui/input'
import { Kbd } from '@/components/ui/kbd'
import { cn } from '@/lib/utils'
import { openCommandPalette } from '@/store/command-palette'
import { $sidebarOpen } from '@/store/navigation'
import { $searchQuery } from '@/store/quick-actions'
import { setSearchQuery } from '@/store/quick-actions'

export function TopBar() {
  const navigate = useNavigate()
  const sidebarOpen = useStore($sidebarOpen)
  const searchRef = useRef<HTMLInputElement>(null)
  const [focused, setFocused] = useState(false)

  const handleSearch = (value: string) => {
    setSearchQuery(value)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // The topbar field is an intent affordance, not a route: Enter hands off
    // to the real universal command layer (Cmd/Ctrl+K palette). There is no
    // '/search' route — navigating there would open a bogus session.
    if (e.key === 'Enter') {
      openCommandPalette()
    }

    if (e.key === 'Escape') {
      searchRef.current?.blur()
      setSearchQuery('')
    }
  }

  return (
    <header
      className={cn(
        'flex h-10 shrink-0 items-center gap-2 border-b border-(--ui-stroke-tertiary) bg-(--ui-sidebar-surface-background) px-3',
        '[-webkit-app-region:no-drag]'
      )}
    >
      <div className="relative flex flex-1 items-center">
        <Codicon
          className="pointer-events-none absolute left-2 text-(--ui-text-tertiary)"
          name="search"
          size="0.875rem"
        />
        <Input
          className={cn(
            'h-7 w-full max-w-md border-none bg-(--ui-bg-tertiary)/40 pl-7 text-xs ring-(--ui-stroke-tertiary) transition-all',
            focused && 'ring-1 ring-(--dt-ring)'
          )}
          onBlur={() => setFocused(false)}
          onChange={e => handleSearch(e.target.value)}
          onFocus={() => setFocused(true)}
          onKeyDown={handleKeyDown}
          placeholder="Search commands, files, chats..."
          ref={searchRef}
          type="text"
          value={useStore($searchQuery)}
        />
        <Kbd className="ml-2 hidden text-[0.625rem] sm:inline-flex">⌘K</Kbd>
      </div>

      <div className="flex items-center gap-1">
        <TopBarAction icon="add" label="New Chat" onClick={() => navigate('/')} />
        <TopBarAction icon="bell" label="Notifications" onClick={() => navigate('/communications')} />
      </div>
    </header>
  )
}

function TopBarAction({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <Button
      aria-label={label}
      className="size-7 text-(--ui-text-tertiary) hover:text-foreground"
      onClick={onClick}
      size="icon-sm"
      title={label}
      variant="ghost"
    >
      <Codicon name={icon as any} size="1rem" />
    </Button>
  )
}
