import { memo, useState } from 'react'
import { motion } from 'motion/react'
import { Codicon } from '@/components/ui/codicon'

interface FileEntry {
  name: string
  type: 'file' | 'folder'
  icon: string
  children?: FileEntry[]
}

const FILE_TREE: FileEntry[] = [
  {
    name: 'aetheros', type: 'folder', icon: 'root-folder',
    children: [
      {
        name: 'apps', type: 'folder', icon: 'folder',
        children: [
          {
            name: 'desktop', type: 'folder', icon: 'folder',
            children: [
              { name: 'src', type: 'folder', icon: 'folder' },
              { name: 'package.json', type: 'file', icon: 'file' },
            ],
          },
        ],
      },
      {
        name: 'web', type: 'folder', icon: 'folder',
        children: [
          { name: 'src', type: 'folder', icon: 'folder' },
          { name: 'index.html', type: 'file', icon: 'file' },
        ],
      },
      { name: 'run_agent.py', type: 'file', icon: 'file' },
      { name: 'cli.py', type: 'file', icon: 'file' },
    ],
  },
]

function FileTreeNode({ entry, depth = 0 }: { entry: FileEntry; depth?: number }) {
  const [expanded, setExpanded] = useState(depth < 1)

  return (
    <div>
      <button
        onClick={() => entry.type === 'folder' && setExpanded(!expanded)}
        className="flex items-center gap-1.5 w-full px-2 py-1 rounded-md hover:bg-white/[0.04] transition-colors group"
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
      >
        {entry.type === 'folder' ? (
          <Codicon name={expanded ? 'chevron-down' : 'chevron-right'} className="size-3 text-white/20" />
        ) : (
          <span className="w-3" />
        )}
        <Codicon
          name={entry.icon}
          className={`size-4 ${entry.type === 'folder' ? 'text-[#00d4ff]' : 'text-white/30'}`}
        />
        <span className="text-[12px] text-white/60 truncate group-hover:text-white/80 transition-colors">
          {entry.name}
        </span>
      </button>
      {entry.type === 'folder' && expanded && entry.children?.map(child => (
        <FileTreeNode key={child.name} entry={child} depth={depth + 1} />
      ))}
    </div>
  )
}

function FilesViewComponent() {
  return (
    <div className="h-full flex flex-col p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-semibold text-white/90">Files</h2>
          <p className="text-[12px] text-white/30 mt-0.5">Workspace explorer</p>
        </div>
        <div className="flex items-center gap-1">
          <button className="p-1.5 rounded-lg hover:bg-white/[0.06] text-white/30 hover:text-white/60 transition-all">
            <Codicon name="new-file" className="size-4" />
          </button>
          <button className="p-1.5 rounded-lg hover:bg-white/[0.06] text-white/30 hover:text-white/60 transition-all">
            <Codicon name="new-folder" className="size-4" />
          </button>
        </div>
      </div>

      <div className="relative mb-3">
        <Codicon name="search" className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3 text-white/20" />
        <input placeholder="Search files..." className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.06] text-[12px] text-white/60 placeholder:text-white/20 outline-none focus:border-[#00d4ff]/40 transition-colors" />
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-dt space-y-0.5">
        {FILE_TREE.map(entry => (
          <FileTreeNode key={entry.name} entry={entry} />
        ))}
      </div>
    </div>
  )
}

export const FilesView = memo(FilesViewComponent)
