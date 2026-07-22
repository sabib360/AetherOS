import { useEffect } from 'react'

import { KnowledgeView } from '@/app/knowledge'
import { setKnowledgeSection } from '@/store/knowledge'

export function MemoryView() {
  useEffect(() => { setKnowledgeSection('memory') }, [])
  return <KnowledgeView />
}
