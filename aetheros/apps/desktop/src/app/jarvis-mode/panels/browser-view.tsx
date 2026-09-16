import { memo, useState } from 'react'

import { Codicon } from '@/components/ui/codicon'

function BrowserViewComponent() {
  const [url, setUrl] = useState('')

  return (
    <div className="h-full flex flex-col p-6">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-white/90">Browser</h2>
        <p className="text-[12px] text-white/30 mt-0.5">Web browsing agent</p>
      </div>

      <div className="flex items-center gap-2 p-2 rounded-xl bg-white/[0.04] border border-white/[0.06] mb-4">
        <Codicon className="size-4 text-white/20 shrink-0" name="globe" />
        <input
          className="flex-1 bg-transparent text-[13px] text-white/70 placeholder:text-white/20 outline-none"
          onChange={e => setUrl(e.target.value)}
          placeholder="Enter URL or search query..."
          value={url}
        />
        <div className="flex items-center gap-1">
          <button className="p-1 rounded-md hover:bg-white/[0.06] text-white/30 hover:text-white/60 transition-colors">
            <Codicon className="size-3.5" name="arrow-left" />
          </button>
          <button className="p-1 rounded-md hover:bg-white/[0.06] text-white/30 hover:text-white/60 transition-colors">
            <Codicon className="size-3.5" name="arrow-right" />
          </button>
          <button className="p-1 rounded-md hover:bg-white/[0.06] text-white/30 hover:text-white/60 transition-colors">
            <Codicon className="size-3.5" name="refresh" />
          </button>
        </div>
      </div>

      <div className="flex-1 rounded-xl bg-black/30 border border-white/[0.06] flex items-center justify-center">
        <div className="text-center">
          <Codicon className="size-12 text-white/[0.06] mx-auto mb-3" name="globe" />
          <p className="text-[13px] text-white/20">Enter a URL to start browsing</p>
          <p className="text-[11px] text-white/15 mt-1">The browser agent will navigate, extract, and interact</p>
        </div>
      </div>
    </div>
  )
}

export const BrowserView = memo(BrowserViewComponent)
