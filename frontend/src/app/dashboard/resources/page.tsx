'use client'

import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useClubStore } from '@/store/clubStore'
import { RESOURCE_KINDS } from '@/lib/club/types'
import { byNew, day, safeLink } from '@/lib/club/format'
import { ChipFilter, Empty, PageHeader, useHydrated } from '@/components/club/shared'

export default function ResourcesPage() {
  const hydrated = useHydrated()
  const resources = useClubStore(s => s.resources)
  const [kind, setKind] = useState('All')
  if (!hydrated) return null

  const list = byNew(resources.filter(r => kind === 'All' || r.kind === kind))

  return (
    <div className="space-y-6">
      <PageHeader title="Free resources" description="Guides, templates, prompt packs and session recordings for members." />
      <ChipFilter options={['All', ...RESOURCE_KINDS]} value={kind} onChange={setKind} />
      <div className="grid gap-4 md:grid-cols-2">
        {list.map(r => {
          const href = safeLink(r.link)
          return (
            <Card key={r.id}>
              <CardContent className="p-5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium">{r.title}</p>
                  <Badge variant="outline">{r.kind}</Badge>
                </div>
                {r.desc && <p className="text-sm text-muted-foreground">{r.desc}</p>}
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Added {day(r.created)}</span>
                  {href
                    ? <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary font-medium">Open <ExternalLink className="w-3 h-3" /></a>
                    : <span>Link coming soon</span>}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
      {list.length === 0 && <Empty>No resources here yet.</Empty>}
    </div>
  )
}
