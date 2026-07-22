import { BrowserRouter, Route, Routes } from 'react-router-dom'

import { PageDescription, PageHeader, PageShell, PageTitle } from '@/app/page-shell'
import { EmptyState } from '@/app/projects'

function ExtensionsList() {
  return (
    <EmptyState
      icon="extensions"
      title="Extensions"
      description="Install and manage AetherOS extensions"
    />
  )
}

function MarketplaceView() {
  return (
    <EmptyState
      icon="package"
      title="Marketplace"
      description="Browse the extensions marketplace"
    />
  )
}

function McpView() {
  return (
    <EmptyState
      icon="server"
      title="MCP Servers"
      description="Manage Model Context Protocol servers"
    />
  )
}

export function ExtensionsView() {
  return (
    <PageShell
      header={
        <PageHeader className="w-full">
          <div>
            <PageTitle>Extensions</PageTitle>
            <PageDescription>Extend AetherOS with plugins and MCP servers</PageDescription>
          </div>
        </PageHeader>
      }
    >
      <ExtensionsList />
    </PageShell>
  )
}

export { MarketplaceView, McpView }
