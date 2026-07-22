import { useStore } from '@nanostores/react'
import { useState, useCallback, type KeyboardEvent } from 'react'

import { PageShell, PageHeader, PageTitle, PageDescription } from '@/app/page-shell'
import {
  $browser, $activeTab, $pinnedTabs, $unpinnedTabs,
  setBrowserMode, addTab, closeTab, activateTab, duplicateTab,
  togglePinTab, toggleReaderMode, setPageZoom, togglePrivateMode,
  setSidebarOpen, setSearchQuery, setSearchProvider,
  navigateBack, navigateForward, refreshPage,
  updateTabUrl, updateTabTitle, setTabLoading,
  addHistoryItem, addBookmark, removeBookmark,
  addDownload, updateDownload, removeDownload, clearCompletedDownloads,
  type BrowserMode, type BrowserTab,
} from '@/store/browser-workspace'
import {
  $browserAutomation, createWorkflow, setBuilderOpen,
  type WorkflowNodeType,
} from '@/store/browser-automation'
import {
  $browserPermissions, addPermissionRequest, grantPermission, denyPermission, setComputerUseEnabled, unblockDomain,
} from '@/store/browser-permissions'
import { BrowserAiAssistant } from './ai-assistant'
import { BrowserAutomationBuilder } from './automation-builder'

const modes: { id: BrowserMode; label: string; icon: string }[] = [
  { id: 'browse', label: 'Browse', icon: 'globe' },
  { id: 'automation', label: 'Automation', icon: 'run-all' },
  { id: 'research', label: 'Research', icon: 'book' },
  { id: 'history', label: 'History', icon: 'history' },
  { id: 'bookmarks', label: 'Bookmarks', icon: 'bookmark' },
  { id: 'downloads', label: 'Downloads', icon: 'cloud-download' },
  { id: 'settings', label: 'Settings', icon: 'gear' },
]

const searchProviders = ['Google', 'Bing', 'DuckDuckGo', 'Brave']

export function BrowserView() {
  const browser = useStore($browser)
  const activeTab = useStore($activeTab)
  const pinnedTabs = useStore($pinnedTabs)
  const unpinnedTabs = useStore($unpinnedTabs)

  const [urlInput, setUrlInput] = useState('')
  const [showProviderMenu, setShowProviderMenu] = useState(false)

  const handleUrlSubmit = useCallback(() => {
    let url = urlInput.trim()
    if (!url) return
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = `https://${url}`
    }
    if (activeTab) {
      updateTabUrl(activeTab.id, url)
      updateTabTitle(activeTab.id, url)
      addHistoryItem(url, url)
      setTabLoading(activeTab.id, true)
      setTimeout(() => {
        updateTabTitle(activeTab.id, url)
        setTabLoading(activeTab.id, false)
      }, 1500)
    }
  }, [urlInput, activeTab])

  const handleSearch = useCallback((query: string) => {
    if (!query.trim()) return
    const provider = browser.searchProvider.toLowerCase()
    const searchUrl = provider === 'google' ? `https://www.google.com/search?q=${encodeURIComponent(query)}`
      : provider === 'bing' ? `https://www.bing.com/search?q=${encodeURIComponent(query)}`
      : provider === 'duckduckgo' ? `https://duckduckgo.com/?q=${encodeURIComponent(query)}`
      : provider === 'brave' ? `https://search.brave.com/search?q=${encodeURIComponent(query)}`
      : `https://www.google.com/search?q=${encodeURIComponent(query)}`
    if (activeTab) {
      updateTabUrl(activeTab.id, searchUrl)
      addHistoryItem(searchUrl, query)
      setTabLoading(activeTab.id, true)
      setTimeout(() => {
        updateTabTitle(activeTab.id, query)
        setTabLoading(activeTab.id, false)
      }, 1500)
    }
  }, [activeTab, browser.searchProvider])

  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleUrlSubmit()
    }
  }, [handleUrlSubmit])

  if (browser.mode === 'automation') {
    return (
      <div className="flex flex-col h-full">
        <BrowserAutomationToolbar />
        <BrowserAutomationBuilder />
      </div>
    )
  }

  if (browser.mode === 'settings') {
    return <BrowserSettingsView />
  }

  return (
    <div className="flex flex-col h-full">
      <BrowserNavigationBar
        urlInput={urlInput}
        setUrlInput={setUrlInput}
        onUrlSubmit={handleUrlSubmit}
        onSearch={handleSearch}
        onKeyDown={handleKeyDown}
        showProviderMenu={showProviderMenu}
        setShowProviderMenu={setShowProviderMenu}
        onBack={navigateBack}
        onForward={navigateForward}
        onRefresh={refreshPage}
        provider={browser.searchProvider}
        setProvider={setSearchProvider}
        providers={searchProviders}
        canGoBack={activeTab?.canGoBack ?? false}
        canGoForward={activeTab?.canGoForward ?? false}
        loading={activeTab?.loading ?? false}
      />

      <BrowserTabBar
        tabs={unpinnedTabs}
        activeTabId={browser.activeTabId}
        onSelect={activateTab}
        onClose={closeTab}
        onDuplicate={duplicateTab}
        onPin={togglePinTab}
        onNewTab={() => addTab()}
      />

      {browser.mode === 'research' && <ResearchToolbar />}

      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 flex flex-col overflow-hidden bg-white">
          {browser.mode === 'browse' && (
            <WebView
              url={activeTab?.url ?? ''}
              loading={activeTab?.loading ?? false}
              readerMode={browser.readerMode}
            />
          )}
          {browser.mode === 'research' && <ResearchView />}
          {browser.mode === 'history' && <HistoryView />}
          {browser.mode === 'bookmarks' && <BookmarksView />}
          {browser.mode === 'downloads' && <DownloadsView />}
        </div>

        <BrowserAiAssistant />
      </div>
    </div>
  )
}

function BrowserNavigationBar({
  urlInput, setUrlInput, onUrlSubmit, onSearch, onKeyDown,
  showProviderMenu, setShowProviderMenu,
  onBack, onForward, onRefresh,
  provider, setProvider, providers,
  canGoBack, canGoForward, loading,
}: {
  urlInput: string; setUrlInput: (v: string) => void; onUrlSubmit: () => void
  onSearch: (q: string) => void; onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void
  showProviderMenu: boolean; setShowProviderMenu: (v: boolean) => void
  onBack: () => void; onForward: () => void; onRefresh: () => void
  provider: string; setProvider: (v: string) => void; providers: string[]
  canGoBack: boolean; canGoForward: boolean; loading: boolean
}) {
  const browser = useStore($browser)

  return (
    <div className="flex items-center gap-1 px-2 py-1 bg-(--ui-surface-secondary) border-b border-(--ui-border)">
      <button onClick={onBack} disabled={!canGoBack} className="p-1 hover:bg-(--ui-surface-hover) rounded disabled:opacity-30" title="Back">
        <span className="codicon codicon-arrow-left" />
      </button>
      <button onClick={onForward} disabled={!canGoForward} className="p-1 hover:bg-(--ui-surface-hover) rounded disabled:opacity-30" title="Forward">
        <span className="codicon codicon-arrow-right" />
      </button>
      <button onClick={onRefresh} className="p-1 hover:bg-(--ui-surface-hover) rounded" title="Refresh">
        <span className={`codicon ${loading ? 'codicon-loading' : 'codicon-refresh'}`} />
      </button>

      <div className="flex flex-1 items-center gap-1 bg-(--ui-surface) border border-(--ui-border) rounded px-2 py-0.5 mx-1">
        <span className={`codicon codicon-${browser.pageUrl.startsWith('https') ? 'lock' : 'globe'} text-xs text-(--ui-text-tertiary)`} />
        <input
          type="text"
          value={urlInput || (browser.pageUrl || 'about:blank')}
          onChange={e => setUrlInput(e.target.value)}
          onKeyDown={onKeyDown}
          className="flex-1 bg-transparent text-xs outline-none text-(--ui-text)"
          placeholder="Search or enter URL..."
        />
        <div className="relative">
          <button onClick={() => setShowProviderMenu(!showProviderMenu)} className="text-xs text-(--ui-text-tertiary) hover:text-(--ui-text) px-1">
            {provider}
          </button>
          {showProviderMenu && (
            <div className="absolute right-0 top-full mt-1 bg-(--ui-surface) border border-(--ui-border) rounded shadow-lg z-50 min-w-[120px]">
              {providers.map(p => (
                <button key={p} onClick={() => { setProvider(p); setShowProviderMenu(false) }}
                  className={`block w-full text-left px-3 py-1.5 text-xs hover:bg-(--ui-surface-hover) ${provider === p ? 'text-(--ui-accent)' : 'text-(--ui-text)'}`}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <button onClick={() => setBrowserMode('bookmarks')} className="p-1 hover:bg-(--ui-surface-hover) rounded" title="Bookmarks">
        <span className="codicon codicon-bookmark" />
      </button>
      <button onClick={toggleReaderMode} className={`p-1 hover:bg-(--ui-surface-hover) rounded ${browser.readerMode ? 'text-(--ui-accent)' : ''}`} title="Reader Mode">
        <span className="codicon codicon-book" />
      </button>
      <button onClick={togglePrivateMode} className={`p-1 hover:bg-(--ui-surface-hover) rounded ${browser.privateMode ? 'text-yellow-500' : ''}`} title="Private Mode">
        <span className="codicon codicon-incognito" />
      </button>
    </div>
  )
}

function BrowserTabBar({
  tabs, activeTabId, onSelect, onClose, onDuplicate, onPin, onNewTab,
}: {
  tabs: BrowserTab[]; activeTabId: string
  onSelect: (id: string) => void; onClose: (id: string) => void
  onDuplicate: (id: string) => void; onPin: (id: string) => void; onNewTab: () => void
}) {
  const browser = useStore($browser)

  return (
    <div className="flex items-center bg-(--ui-surface-secondary) border-b border-(--ui-border) overflow-x-auto">
      {browser.tabs.filter(t => t.pinned).map(tab => (
        <div
          key={tab.id}
          onClick={() => onSelect(tab.id)}
          className={`flex items-center gap-1 px-2 py-1 text-xs cursor-pointer border-r border-(--ui-border) shrink-0
            ${tab.id === activeTabId ? 'bg-(--ui-surface) text-(--ui-text) border-b-2 border-b-(--ui-accent)' : 'text-(--ui-text-tertiary) hover:text-(--ui-text) hover:bg-(--ui-surface-hover)'}
            ${tab.loading ? 'italic' : ''}`}
        >
          <span className="codicon codicon-pinned text-[10px]" />
          <span className="truncate max-w-24">{tab.title}</span>
        </div>
      ))}
      {tabs.map(tab => (
        <div
          key={tab.id}
          onClick={() => onSelect(tab.id)}
          onContextMenu={e => e.preventDefault()}
          className={`group flex items-center gap-1 px-2 py-1 text-xs cursor-pointer border-r border-(--ui-border) shrink-0
            ${tab.id === activeTabId ? 'bg-(--ui-surface) text-(--ui-text) border-b-2 border-b-(--ui-accent)' : 'text-(--ui-text-tertiary) hover:text-(--ui-text) hover:bg-(--ui-surface-hover)'}
            ${tab.loading ? 'italic' : ''}`}
        >
          {tab.secure
            ? <span className="codicon codicon-lock text-[10px] text-green-600" />
            : <span className="codicon codicon-unlock text-[10px]" />
          }
          <span className="truncate max-w-32">{tab.title || 'New Tab'}</span>
          <button
            onClick={e => { e.stopPropagation(); onClose(tab.id) }}
            className="ml-1 opacity-0 group-hover:opacity-100 hover:bg-(--ui-surface-hover) rounded p-0.5"
          >
            <span className="codicon codicon-close text-[10px]" />
          </button>
        </div>
      ))}
      <button onClick={onNewTab} className="p-1.5 hover:bg-(--ui-surface-hover) rounded shrink-0" title="New Tab">
        <span className="codicon codicon-add text-sm" />
      </button>
    </div>
  )
}

function WebView({ url, loading, readerMode }: { url: string; loading: boolean; readerMode: boolean }) {
  if (!url || url === 'about:blank') {
    return <NewTabPage />
  }
  return (
    <div className="flex-1 flex flex-col bg-white relative">
      {loading && (
        <div className="h-0.5 bg-(--ui-accent) animate-pulse" />
      )}
      <div className="flex-1 flex items-center justify-center bg-gray-50">
        <div className="text-center">
          {url.startsWith('http') ? (
            <iframe
              src={url}
              className="w-full h-full border-0 absolute inset-0"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              title="Web page"
            />
          ) : (
            <>
              <span className="codicon codicon-globe text-4xl text-(--ui-text-tertiary) mb-2 block" />
              <p className="text-sm text-(--ui-text-tertiary)">Navigating to {url}...</p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function NewTabPage() {
  const browser = useStore($browser)
  const [searchText, setSearchText] = useState('')

  const quickLinks = [
    { title: 'Google', url: 'https://google.com', icon: 'google' },
    { title: 'GitHub', url: 'https://github.com', icon: 'github' },
    { title: 'Wikipedia', url: 'https://wikipedia.org', icon: 'book' },
    { title: 'Reddit', url: 'https://reddit.com', icon: 'comment-discussion' },
  ]

  return (
    <div className="flex-1 flex flex-col items-center justify-center bg-gray-50 p-8">
      <div className="w-full max-w-lg text-center mb-8">
        <span className="codicon codicon-globe text-5xl text-(--ui-accent) mb-4 block" />
        <h1 className="text-xl font-semibold text-(--ui-text) mb-1">AetherOS Browser</h1>
        <p className="text-sm text-(--ui-text-tertiary) mb-4">{browser.searchProvider} Search</p>
        <div className="flex items-center gap-2 bg-white border border-(--ui-border) rounded-lg px-3 py-2 shadow-sm">
          <span className="codicon codicon-search text-(--ui-text-tertiary)" />
          <input
            type="text"
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                const tab = $activeTab.get()
                if (tab) {
                  const provider = browser.searchProvider.toLowerCase()
                  const searchUrl = provider === 'google' ? `https://www.google.com/search?q=${encodeURIComponent(searchText)}`
                    : provider === 'bing' ? `https://www.bing.com/search?q=${encodeURIComponent(searchText)}`
                    : provider === 'duckduckgo' ? `https://duckduckgo.com/?q=${encodeURIComponent(searchText)}`
                    : `https://www.google.com/search?q=${encodeURIComponent(searchText)}`
                  updateTabUrl(tab.id, searchUrl)
                  setTabLoading(tab.id, true)
                  setTimeout(() => {
                    updateTabTitle(tab.id, searchText)
                    setTabLoading(tab.id, false)
                  }, 1500)
                }
              }
            }}
            className="flex-1 bg-transparent outline-none text-sm"
            placeholder="Search the web or enter URL..."
            autoFocus
          />
        </div>
      </div>
      <div className="flex gap-4">
        {quickLinks.map(link => (
          <button
            key={link.title}
            onClick={() => {
              const tab = $activeTab.get()
              if (tab) {
                updateTabUrl(tab.id, link.url)
                updateTabTitle(tab.id, link.title)
              }
            }}
            className="flex flex-col items-center gap-1 p-3 hover:bg-white rounded-lg transition-colors"
          >
            <span className={`codicon codicon-${link.icon} text-xl`} />
            <span className="text-xs text-(--ui-text-tertiary)">{link.title}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function ResearchToolbar() {
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 border-b border-blue-100 text-xs">
      <span className="codicon codicon-book text-blue-600" />
      <span className="font-medium text-blue-800">Research Mode</span>
      <span className="text-blue-600">|</span>
      <span className="text-blue-700">Search multiple sources, compare findings, generate report</span>
      <button onClick={() => setBrowserMode('browse')} className="ml-auto text-blue-600 hover:text-blue-800">
        <span className="codicon codicon-close" />
      </button>
    </div>
  )
}

function ResearchView() {
  return (
    <div className="flex-1 p-6 overflow-auto">
      <h2 className="text-lg font-semibold mb-2">Web Research</h2>
      <p className="text-sm text-(--ui-text-tertiary) mb-4">
        Conduct multi-source research with automatic citation and contradiction detection.
      </p>
      <div className="border border-(--ui-border) rounded p-4 bg-gray-50">
        <div className="flex gap-2 mb-3">
          <input type="text" className="flex-1 px-3 py-2 text-sm border border-(--ui-border) rounded outline-none" placeholder="Enter research topic..." />
          <button className="px-4 py-2 bg-(--ui-accent) text-white text-sm rounded hover:opacity-90">Start Research</button>
        </div>
        <div className="text-xs text-(--ui-text-tertiary) space-y-1">
          <p>Research will:</p>
          <ul className="list-disc list-inside ml-2">
            <li>Search multiple sources</li>
            <li>Extract key facts</li>
            <li>Track contradictions</li>
            <li>Generate a report with citations</li>
          </ul>
        </div>
      </div>
    </div>
  )
}

function HistoryView() {
  const browser = useStore($browser)
  const [searchTerm, setSearchTerm] = useState('')

  const filtered = searchTerm
    ? browser.history.filter(h => h.url.toLowerCase().includes(searchTerm.toLowerCase()) || h.title.toLowerCase().includes(searchTerm.toLowerCase()))
    : browser.history

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="px-4 py-2 border-b border-(--ui-border) flex items-center gap-2">
        <span className="codicon codicon-search text-(--ui-text-tertiary)" />
        <input
          type="text"
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
          className="flex-1 bg-transparent outline-none text-xs"
          placeholder="Search history..."
        />
        <button onClick={() => { const state = $browser.get(); $browser.set({ ...state, history: [] }) }}
          className="text-xs text-red-600 hover:text-red-800">
          Clear All
        </button>
      </div>
      <div className="flex-1 overflow-auto">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-(--ui-text-tertiary)">
            {searchTerm ? 'No matching history entries.' : 'No browsing history yet.'}
          </div>
        ) : (
          filtered.slice(0, 200).map(h => (
            <div key={h.id} className="flex items-center gap-2 px-4 py-1.5 hover:bg-(--ui-surface-hover) cursor-pointer text-xs border-b border-(--ui-border) last:border-0"
              onClick={() => {
                const tab = $activeTab.get()
                if (tab) {
                  updateTabUrl(tab.id, h.url)
                  updateTabTitle(tab.id, h.title)
                  setBrowserMode('browse')
                }
              }}
            >
              <span className="codicon codicon-globe text-(--ui-text-tertiary) shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="truncate font-medium">{h.title || h.url}</div>
                <div className="truncate text-(--ui-text-tertiary)">{h.url}</div>
              </div>
              <span className="text-(--ui-text-tertiary) shrink-0">{h.visitCount} visits</span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

function BookmarksView() {
  const browser = useStore($browser)

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="px-4 py-2 border-b border-(--ui-border) flex items-center gap-2">
        <span className="codicon codicon-bookmark text-(--ui-text-tertiary)" />
        <span className="text-xs font-medium">Bookmarks</span>
        <button
          onClick={() => {
            const tab = $activeTab.get()
            if (tab && tab.url !== 'about:blank') {
              addBookmark(tab.title || tab.url, tab.url)
            }
          }}
          className="ml-auto text-xs px-2 py-0.5 bg-(--ui-accent) text-white rounded hover:opacity-90"
        >
          + Add Current Page
        </button>
      </div>
      <div className="flex-1 overflow-auto">
        {browser.bookmarks.length === 0 ? (
          <div className="p-8 text-center text-sm text-(--ui-text-tertiary)">
            No bookmarks yet. Browse and click the bookmark button to save pages.
          </div>
        ) : (
          browser.bookmarks.map(bm => (
            <div key={bm.id} className="flex items-center gap-2 px-4 py-1.5 hover:bg-(--ui-surface-hover) cursor-pointer text-xs border-b border-(--ui-border) last:border-0"
              onClick={() => {
                const tab = $activeTab.get()
                if (tab) {
                  updateTabUrl(tab.id, bm.url)
                  updateTabTitle(tab.id, bm.title)
                  setBrowserMode('browse')
                }
              }}
            >
              <span className="codicon codicon-bookmark text-(--ui-accent) shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="truncate font-medium">{bm.title}</div>
                <div className="truncate text-(--ui-text-tertiary)">{bm.url}</div>
              </div>
              {bm.folder && <span className="text-(--ui-text-tertiary) text-[10px]">{bm.folder}</span>}
              <button onClick={e => { e.stopPropagation(); removeBookmark(bm.id) }}
                className="p-0.5 hover:bg-(--ui-surface-hover) rounded opacity-0 hover:opacity-100">
                <span className="codicon codicon-trash text-[10px]" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

function DownloadsView() {
  const browser = useStore($browser)

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="px-4 py-2 border-b border-(--ui-border) flex items-center gap-2">
        <span className="codicon codicon-cloud-download text-(--ui-text-tertiary)" />
        <span className="text-xs font-medium">Downloads</span>
        {browser.downloads.some(d => d.status === 'completed') && (
          <button onClick={clearCompletedDownloads} className="ml-auto text-xs text-(--ui-text-tertiary) hover:text-(--ui-text)">
            Clear Completed
          </button>
        )}
      </div>
      <div className="flex-1 overflow-auto">
        {browser.downloads.length === 0 ? (
          <div className="p-8 text-center text-sm text-(--ui-text-tertiary)">
            No downloads yet.
          </div>
        ) : (
          browser.downloads.map(dl => (
            <div key={dl.id} className="flex items-center gap-2 px-4 py-2 border-b border-(--ui-border) text-xs">
              <span className={`codicon codicon-${statusIcon(dl.status)} shrink-0 ${statusColor(dl.status)}`} />
              <div className="flex-1 min-w-0">
                <div className="truncate font-medium">{dl.filename}</div>
                <div className="truncate text-(--ui-text-tertiary)">{dl.url}</div>
              </div>
              <div className="text-(--ui-text-tertiary) shrink-0">
                {dl.status === 'downloading' ? `${formatSize(dl.downloadedSize)} / ${formatSize(dl.totalSize)}` : dl.status}
              </div>
              <button onClick={() => { if (dl.status === 'downloading') updateDownload(dl.id, { status: 'paused' })
                else if (dl.status === 'paused') updateDownload(dl.id, { status: 'downloading' })
                else removeDownload(dl.id) }}
                className="p-0.5 hover:bg-(--ui-surface-hover) rounded">
                <span className={`codicon codicon-${dl.status === 'downloading' ? 'debug-pause' : dl.status === 'completed' ? 'close' : 'play'}`} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

function BrowserAutomationToolbar() {
  const browserAuto = useStore($browserAutomation)

  return (
    <div className="flex items-center justify-between px-3 py-1 bg-(--ui-surface-secondary) border-b border-(--ui-border)">
      <div className="flex items-center gap-1">
        <button onClick={() => setBrowserMode('browse')} className="p-1 hover:bg-(--ui-surface-hover) rounded" title="Back to Browse">
          <span className="codicon codicon-arrow-left" />
        </button>
        <span className="text-xs font-medium ml-1">Web Automation</span>
      </div>
      <div className="flex items-center gap-2">
        <button onClick={() => setBuilderOpen(true)}
          className="px-2 py-0.5 text-xs bg-(--ui-accent) text-white rounded hover:opacity-90">
          + New Workflow
        </button>
        <button onClick={() => setBrowserMode('settings')} className="p-1 hover:bg-(--ui-surface-hover) rounded">
          <span className="codicon codicon-gear" />
        </button>
      </div>
    </div>
  )
}

function BrowserSettingsView() {
  const perms = useStore($browserPermissions)
  const browser = useStore($browser)

  return (
    <div className="flex-1 overflow-auto p-6">
      <h2 className="text-lg font-semibold mb-4">Browser Settings</h2>

      <div className="space-y-6 max-w-lg">
        <div>
          <h3 className="text-sm font-medium mb-2">Search Provider</h3>
          <select
            value={browser.searchProvider}
            onChange={e => setSearchProvider(e.target.value)}
            className="w-full px-3 py-1.5 text-sm border border-(--ui-border) rounded bg-(--ui-surface) outline-none"
          >
            {searchProviders.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>

        <div>
          <h3 className="text-sm font-medium mb-2">Page Zoom</h3>
          <div className="flex items-center gap-2">
            <button onClick={() => setPageZoom(browser.pageZoom - 10)} className="px-2 py-0.5 border border-(--ui-border) rounded text-xs">-</button>
            <span className="text-sm font-mono min-w-[3rem] text-center">{browser.pageZoom}%</span>
            <button onClick={() => setPageZoom(browser.pageZoom + 10)} className="px-2 py-0.5 border border-(--ui-border) rounded text-xs">+</button>
            <button onClick={() => setPageZoom(100)} className="px-2 py-0.5 text-xs text-(--ui-text-tertiary) hover:text-(--ui-text)">Reset</button>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-medium mb-2">Privacy</h3>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={browser.privateMode} onChange={togglePrivateMode} className="rounded" />
            Private Browsing Mode
          </label>
        </div>

        <div>
          <h3 className="text-sm font-medium mb-2">Computer Use</h3>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={perms.computerUseEnabled} onChange={() => setComputerUseEnabled(!perms.computerUseEnabled)} className="rounded" />
            Enable Desktop Computer Use
          </label>
          <p className="text-xs text-(--ui-text-tertiary) mt-1">Allows AI agents to interact with your desktop when explicitly granted permission.</p>
        </div>

        <div>
          <h3 className="text-sm font-medium mb-2">Blocked Domains</h3>
          {perms.domainBlocklist.length === 0 ? (
            <p className="text-xs text-(--ui-text-tertiary)">No domains blocked.</p>
          ) : (
            <div className="space-y-1">
              {perms.domainBlocklist.map(domain => (
                <div key={domain} className="flex items-center gap-2 text-xs">
                  <span>{domain}</span>
                  <button onClick={() => unblockDomain(domain)} className="text-red-600 hover:text-red-800">Unblock</button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function statusIcon(status: string) {
  switch (status) {
    case 'pending': return 'clock'
    case 'downloading': return 'cloud-download'
    case 'paused': return 'debug-pause'
    case 'completed': return 'check'
    case 'failed': return 'error'
    case 'cancelled': return 'close'
    default: return 'file'
  }
}

function statusColor(status: string) {
  switch (status) {
    case 'completed': return 'text-green-600'
    case 'failed': return 'text-red-600'
    case 'cancelled': return 'text-(--ui-text-tertiary)'
    case 'downloading': return 'text-blue-600'
    case 'paused': return 'text-yellow-600'
    default: return 'text-(--ui-text-tertiary)'
  }
}

function formatSize(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
}
